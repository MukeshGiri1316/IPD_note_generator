import { prisma } from "@/lib/prisma";
import { AIUsageMetrics, completeChatWithUsage } from "./client";
import {
  assembleGenerationPrompts,
  formatPatientClinicalContext,
} from "./prompt-service";
import { buildDataDictionaryFromPatientRecord } from "@/lib/template-builder/data-resolver";
import { ADMISSION_FULL_INCLUDE } from "@/lib/hospital/admission-context";
import {
  buildClinicalCacheKey,
  buildProtocolNoteFromDiagnosis,
  getCachedClinicalGeneration,
  setCachedClinicalGeneration,
} from "./diagnosis-protocol";
import { DynamicTokenDTO } from "@/types/template-builder";

function cleanJsonString(str: string): string {
  let inString = false;
  let escaped = false;
  let result = "";

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === '"' && !escaped) {
      inString = !inString;
      result += char;
    } else if (inString) {
      if (char === "\n") result += "\\n";
      else if (char === "\r") result += "\\r";
      else if (char === "\t") result += "\\t";
      else result += char;
      escaped = char === "\\" && !escaped;
    } else {
      result += char;
      escaped = false;
    }
  }

  return result.replace(/,\s*([\}\]])/g, "$1");
}

function parseJsonObjectLenient(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const candidates: string[] = [trimmed];

  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenceMatch && fenceMatch[1]) {
    candidates.push(fenceMatch[1].trim());
  }

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    const sub = trimmed.slice(start, end + 1);
    candidates.push(sub);
    candidates.push(cleanJsonString(sub));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next strategy
    }
  }

  return {};
}

function enforceWordLimit(val: string, limit?: number | null): string {
  if (!limit || limit <= 0) return val;
  const words = val.trim().split(/\s+/);
  if (words.length <= limit) return val;
  return words.slice(0, limit).join(" ");
}

/**
 * Resolves SYSTEM tokens deterministically from the Admission & Patient database record
 * and standard hospital data dictionary.
 */
export function resolveSystemTokensForAdmission(
  admission: {
    ipdNumber: string;
    admissionDate: Date | string;
    dischargeDate?: Date | string | null;
    primaryDiagnosis: string;
    secondaryDiagnosis?: string | null;
    treatmentDetails?: string | null;
    clinicalHistory?: string | null;
    symptoms?: string | null;
    examinationFindings?: string | null;
    patient: {
      name: string;
      patientNumber: string;
      age: number;
      gender: string;
      phone?: string | null;
      address?: string | null;
    };
  },
  systemTokens: DynamicTokenDTO[]
): Record<string, unknown> {
  const baseDict = buildDataDictionaryFromPatientRecord({
    patient: admission.patient,
    admission,
  });

  const resolved: Record<string, unknown> = { ...baseDict };

  for (const token of systemTokens) {
    const existing = resolved[token.key];
    if (existing !== undefined && existing !== null && existing !== "") {
      continue;
    }

    // Fallback to admin-defined token default/fallback or first option if available
    if (token.fallback) {
      resolved[token.key] = token.fallback;
    } else if (token.options && token.options.length > 0) {
      resolved[token.key] = token.options[0];
    } else {
      resolved[token.key] = "";
    }
  }

  return resolved;
}

/**
 * Generates clinical note values for all AI tokens bound to a builder template
 * and merges them cleanly with deterministically resolved SYSTEM tokens.
 */
export async function generateNoteForBuilderTemplate(params: {
  templateId: string;
  admissionId: string;
  customInstruction?: string;
  mode?: "ai" | "protocol";
}): Promise<{
  contentDictionary: Record<string, unknown>;
  aiContent: Record<string, unknown>;
  systemContent: Record<string, unknown>;
  aiTokens: DynamicTokenDTO[];
  systemTokens: DynamicTokenDTO[];
  generationSource?: "ai" | "cache" | "protocol";
  usage?: AIUsageMetrics;
}> {
  const admission = await prisma.admission.findUnique({
    where: { id: params.admissionId },
    include: ADMISSION_FULL_INCLUDE,
  });

  if (!admission) {
    throw new Error("Admission not found");
  }

  const patientContextText = formatPatientClinicalContext(admission);
  const assembled = await assembleGenerationPrompts({
    templateId: params.templateId,
    patientContextText,
    customInstruction: params.customInstruction,
  });

  const systemContent = resolveSystemTokensForAdmission(admission, assembled.systemTokens);
  const aiContent: Record<string, unknown> = {};
  let generationSource: "ai" | "cache" | "protocol" = "ai";
  let usage: AIUsageMetrics | undefined;

  if (params.mode === "protocol" && assembled.aiTokens.length > 0) {
    const proto = buildProtocolNoteFromDiagnosis({
      diagnosis: {
        name: admission.diagnosis?.name || admission.primaryDiagnosis,
        icdCode: admission.diagnosis?.icdCode,
        departmentName: admission.department?.name,
        commonSymptoms: Array.isArray(admission.diagnosis?.commonSymptoms)
          ? (admission.diagnosis?.commonSymptoms as string[])
          : [],
        typicalFindings: admission.diagnosis?.typicalFindings,
        typicalTreatment: admission.diagnosis?.typicalTreatment,
        clinicalSummaryTemplate: admission.diagnosis?.clinicalSummaryTemplate,
        defaultSecondary: admission.diagnosis?.defaultSecondary,
      },
      admission,
      templateSlug: params.templateId,
      aiTokens: assembled.aiTokens,
    });
    Object.assign(aiContent, proto);
    generationSource = "protocol";
  } else if (assembled.aiTokens.length > 0) {
    const cacheKey = buildClinicalCacheKey({
      templateKey: `builder:${params.templateId}`,
      departmentName: admission.department?.name,
      diagnosisName: admission.primaryDiagnosis,
      symptoms: admission.symptoms,
      patientGender: admission.patient.gender,
      age: admission.patient.age,
    });

    const cached = !params.customInstruction ? getCachedClinicalGeneration(cacheKey) : null;

    let parsed: Record<string, unknown>;
    if (cached) {
      parsed = cached;
      generationSource = "cache";
    } else {
      const completion = await completeChatWithUsage({
        systemPrompt: assembled.systemPrompt,
        userPrompt: assembled.userPrompt,
        jsonMode: true,
        temperature: assembled.baseConfig.temperature ?? 0.35,
        maxTokens: assembled.baseConfig.maxTokens ?? 3000,
      });

      usage = completion.usage;
      parsed = parseJsonObjectLenient(completion.content);
      if (!params.customInstruction && Object.keys(parsed).length > 0) {
        setCachedClinicalGeneration(cacheKey, parsed);
      }
    }

    for (const token of assembled.aiTokens) {
      let value = parsed[token.key];

      if (value === undefined && token.key.includes(".")) {
        const shortKey = token.key.split(".").pop() || "";
        if (parsed[shortKey] !== undefined) {
          value = parsed[shortKey];
        }
      }

      if (value === undefined || value === null || value === "") {
        value =
          token.fallback ||
          (token.options && token.options.length > 0 ? token.options[0] : "");
      }

      if (typeof value === "string") {
        const limit = token.overrideWordLimit || token.wordLimit;
        value = enforceWordLimit(value, limit);
      }

      aiContent[token.key] = value;
    }
  }

  const contentDictionary: Record<string, unknown> = {
    ...systemContent,
    ...aiContent,
  };

  return {
    contentDictionary,
    aiContent,
    systemContent,
    aiTokens: assembled.aiTokens,
    systemTokens: assembled.systemTokens,
    generationSource,
    usage,
  };
}

/**
 * Regenerates a single AI token value for a template + admission using the
 * template's prompt context and the token's wordLimit/options rules.
 */
export async function regenerateTokenForBuilderTemplate(params: {
  templateId: string;
  admissionId: string;
  tokenKey: string;
  customInstruction?: string;
}): Promise<{ content: string; usage: AIUsageMetrics }> {
  const admission = await prisma.admission.findUnique({
    where: { id: params.admissionId },
    include: ADMISSION_FULL_INCLUDE,
  });

  if (!admission) {
    throw new Error("Admission not found");
  }

  const patientContextText = formatPatientClinicalContext(admission);
  const assembled = await assembleGenerationPrompts({
    templateId: params.templateId,
    patientContextText,
    customInstruction: params.customInstruction,
  });

  const targetToken =
    assembled.aiTokens.find((t) => t.key === params.tokenKey) ||
    assembled.systemTokens.find((t) => t.key === params.tokenKey);

  const effectiveLimit = targetToken?.overrideWordLimit || targetToken?.wordLimit;
  const optionsRule =
    targetToken?.options && targetToken.options.length > 0
      ? `Allowed Options: [${targetToken.options.join(", ")}]`
      : "";

  const userPrompt = `${patientContextText}

TASK: Generate a fresh, clinically accurate value ONLY for the token "${params.tokenKey}" (${
    targetToken?.title || params.tokenKey
  }).
${effectiveLimit ? `Word Limit: Strictly at most ${effectiveLimit} words.` : ""}
${optionsRule}
${targetToken?.description ? `Guidance: ${targetToken.description}` : ""}
Return valid JSON: { "${params.tokenKey}": "<generated text>" }`;

  const completion = await completeChatWithUsage({
    systemPrompt: assembled.systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.45,
    maxTokens: 900,
  });

  const parsed = parseJsonObjectLenient(completion.content);
  let val = parsed[params.tokenKey];

  if (val === undefined) {
    const firstVal = Object.values(parsed)[0];
    if (typeof firstVal === "string") val = firstVal;
  }

  let resolvedText = targetToken?.fallback || "Clinical assessment updated.";
  if (typeof val === "string") {
    resolvedText = enforceWordLimit(val.trim(), effectiveLimit);
  } else if (val !== undefined && val !== null) {
    resolvedText = JSON.stringify(val);
  }

  return { content: resolvedText, usage: completion.usage };
}
