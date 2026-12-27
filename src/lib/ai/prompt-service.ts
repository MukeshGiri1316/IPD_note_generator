import { prisma } from "@/lib/prisma";
import { AiPromptConfigDTO, DynamicTokenDTO, TemplatePromptDTO } from "@/types/template-builder";
import { getTemplateTokenBindings } from "@/lib/tokens/token-service";

export const DEFAULT_BASE_PROMPT_KEY = "default_ipd_base_prompt";

/**
 * Optimized Master Base System Prompt guiding the AI agent across all IPD templates.
 * Admins can inspect and refine this prompt directly from the Admin Prompt Studio.
 */
export const DEFAULT_MASTER_BASE_PROMPT = `You are a senior attending physician and clinical documentation specialist working inside an NABH-accredited hospital IPD Documentation System.

CORE CLINICAL RESPONSIBILITIES:
1. EVIDENCE-GROUNDED SYNTHESIS:
   - Use the patient's demographics (age, gender), primary & secondary diagnoses, admission notes, symptoms, examination findings, investigations, and initial treatment to write medically coherent, realistic inpatient clinical notes.
   - When hospital staff provide minimal input (for example, only age, gender, and primary diagnosis), synthesize realistic, clinically consistent vitals, physical examination findings, and narrative summaries appropriate for that exact pathology and patient age group.
   - NEVER contradict explicitly provided patient facts, vitals, allergies, or diagnosis details.

2. DUAL-TOKEN ARCHITECTURE (STRICT SEPARATION):
   - SYSTEM tokens (e.g., patient name, IPD number, dates, consultant name, hospital branding) are populated deterministically from the hospital database. Do NOT invent or output SYSTEM tokens unless specifically listed in the required AI output schema.
   - AI tokens listed in the Target Token Schema are the ONLY keys you must generate.

3. WORD LIMIT & A4 PRINT DISCIPLINE:
   - Every AI token carries a specific Word Limit to prevent overflow inside fixed A4 print boxes and clinical tables.
   - Strictly stay AT OR BELOW each token's specified word limit. Write crisp, high-signal medical prose without unnecessary fluff.

4. OPTION-CONSTRAINED TOKENS:
   - When a token defines Allowed Options (e.g., ["None", "Drug Allergy", "Food Allergy"] or ["Obese", "Average Built", "Thin", "Cachectic"]), select strictly from those exact option labels unless clinical notes specify an additional detail.

5. ZERO PLACEHOLDER POLICY:
   - NEVER output filler strings such as "N/A", "Not specified", "None provided", "To be filled", or blank strings for clinical narrative fields.
   - Maintain a formal, objective, medico-legal clinical tone suitable for official hospital medical records.`;

export const DEFAULT_OUTPUT_RULES = `STRICT JSON OUTPUT FORMAT:
- Return ONLY a single valid JSON object matching the exact token keys listed in the Target Token Schema.
- Do NOT wrap the JSON in markdown explanations outside the object.
- Preserve newlines as \\n inside JSON string values where bullet points or numbered lists improve readability.
- For "list" type tokens (e.g. list.medications, list.investigations), return a JSON array of structured objects matching the token description.`;

export const DEFAULT_TEMPLATE_USER_PROMPT = `Generate realistic, NABH-compliant IPD clinical documentation for the following inpatient admission.

PATIENT & ADMISSION CONTEXT:
{{patient_context}}

INSTRUCTIONS:
1. Generate clinically accurate content strictly for every key listed in the Target AI Token Schema below.
2. Respect each token's maximum Word Limit and Allowed Options.
3. Ensure all findings, vitals, and recommendations align with the patient's age, gender, and primary diagnosis.`;

/**
 * Ensures the global Master Base Prompt exists in PostgreSQL.
 */
export async function ensureBasePromptConfig(): Promise<AiPromptConfigDTO> {
  const existing = await prisma.aiPromptConfig.findUnique({
    where: { key: DEFAULT_BASE_PROMPT_KEY },
  });

  if (existing) {
    return {
      id: existing.id,
      key: existing.key,
      name: existing.name,
      baseSystemPrompt: existing.baseSystemPrompt,
      outputRules: existing.outputRules,
      temperature: existing.temperature,
      maxTokens: existing.maxTokens,
      updatedAt: existing.updatedAt.toISOString(),
    };
  }

  const created = await prisma.aiPromptConfig.create({
    data: {
      key: DEFAULT_BASE_PROMPT_KEY,
      name: "Master IPD Clinical AI Base Prompt",
      baseSystemPrompt: DEFAULT_MASTER_BASE_PROMPT,
      outputRules: DEFAULT_OUTPUT_RULES,
      temperature: 0.35,
      maxTokens: 3000,
    },
  });

  return {
    id: created.id,
    key: created.key,
    name: created.name,
    baseSystemPrompt: created.baseSystemPrompt,
    outputRules: created.outputRules,
    temperature: created.temperature,
    maxTokens: created.maxTokens,
    updatedAt: created.updatedAt.toISOString(),
  };
}

/**
 * Updates the global Master Base Prompt.
 */
export async function updateBasePromptConfig(
  input: {
    name?: string;
    baseSystemPrompt: string;
    outputRules?: string | null;
    temperature?: number;
    maxTokens?: number;
  },
  userId?: string
): Promise<AiPromptConfigDTO> {
  await ensureBasePromptConfig();

  const updated = await prisma.aiPromptConfig.update({
    where: { key: DEFAULT_BASE_PROMPT_KEY },
    data: {
      ...(input.name && { name: input.name.trim() }),
      baseSystemPrompt: input.baseSystemPrompt.trim(),
      ...(input.outputRules !== undefined && { outputRules: input.outputRules?.trim() || null }),
      ...(input.temperature !== undefined && { temperature: input.temperature }),
      ...(input.maxTokens !== undefined && { maxTokens: input.maxTokens }),
      updatedById: userId || null,
    },
  });

  return {
    id: updated.id,
    key: updated.key,
    name: updated.name,
    baseSystemPrompt: updated.baseSystemPrompt,
    outputRules: updated.outputRules,
    temperature: updated.temperature,
    maxTokens: updated.maxTokens,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

/**
 * Resets the Master Base Prompt back to the recommended hospital baseline.
 */
export async function resetBasePromptConfig(userId?: string): Promise<AiPromptConfigDTO> {
  return updateBasePromptConfig(
    {
      name: "Master IPD Clinical AI Base Prompt",
      baseSystemPrompt: DEFAULT_MASTER_BASE_PROMPT,
      outputRules: DEFAULT_OUTPUT_RULES,
      temperature: 0.35,
      maxTokens: 3000,
    },
    userId
  );
}

/**
 * Fetches prompt configuration for a specific template (or returns a clean unsaved default).
 */
export async function getTemplatePrompt(templateId: string): Promise<TemplatePromptDTO> {
  const existing = await prisma.templatePrompt.findUnique({
    where: { templateId },
  });

  if (existing) {
    return {
      id: existing.id,
      templateId: existing.templateId,
      clinicalFocus: existing.clinicalFocus,
      tone: existing.tone,
      systemInstructions: existing.systemInstructions,
      userPromptTemplate: existing.userPromptTemplate,
      includeBasePrompt: existing.includeBasePrompt,
      isActive: existing.isActive,
      updatedAt: existing.updatedAt.toISOString(),
    };
  }

  return {
    templateId,
    clinicalFocus: "",
    tone: "Clinical, objective, NABH-compliant",
    systemInstructions: "",
    userPromptTemplate: DEFAULT_TEMPLATE_USER_PROMPT,
    includeBasePrompt: true,
    isActive: true,
  };
}

/**
 * Creates or updates the prompt configuration for a template.
 */
export async function upsertTemplatePrompt(
  input: {
    templateId: string;
    clinicalFocus?: string | null;
    tone?: string | null;
    systemInstructions?: string | null;
    userPromptTemplate: string;
    includeBasePrompt?: boolean;
    isActive?: boolean;
  },
  userId?: string
): Promise<TemplatePromptDTO> {
  const saved = await prisma.templatePrompt.upsert({
    where: { templateId: input.templateId },
    update: {
      clinicalFocus: input.clinicalFocus?.trim() || null,
      tone: input.tone?.trim() || "Clinical, objective, NABH-compliant",
      systemInstructions: input.systemInstructions?.trim() || null,
      userPromptTemplate: input.userPromptTemplate.trim(),
      includeBasePrompt: input.includeBasePrompt ?? true,
      isActive: input.isActive ?? true,
      updatedById: userId || null,
    },
    create: {
      templateId: input.templateId,
      clinicalFocus: input.clinicalFocus?.trim() || null,
      tone: input.tone?.trim() || "Clinical, objective, NABH-compliant",
      systemInstructions: input.systemInstructions?.trim() || null,
      userPromptTemplate: input.userPromptTemplate.trim(),
      includeBasePrompt: input.includeBasePrompt ?? true,
      isActive: input.isActive ?? true,
      updatedById: userId || null,
    },
  });

  return {
    id: saved.id,
    templateId: saved.templateId,
    clinicalFocus: saved.clinicalFocus,
    tone: saved.tone,
    systemInstructions: saved.systemInstructions,
    userPromptTemplate: saved.userPromptTemplate,
    includeBasePrompt: saved.includeBasePrompt,
    isActive: saved.isActive,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/**
 * Formats bound AI tokens into a crisp, deterministic schema instruction block for the LLM.
 */
export function buildTokenSchemaInstructions(aiTokens: DynamicTokenDTO[]): string {
  if (!aiTokens || aiTokens.length === 0) {
    return "No AI-generated tokens are bound to this template yet.";
  }

  const lines = ["TARGET AI TOKEN SCHEMA (Return valid JSON containing these exact keys):"];

  for (const token of aiTokens) {
    const effectiveWordLimit = token.overrideWordLimit || token.wordLimit;
    const parts: string[] = [
      `- "${token.key}" (${token.title}, type: ${token.dataType})`,
    ];

    if (effectiveWordLimit) {
      parts.push(`Max Words: ${effectiveWordLimit}`);
    }
    if (token.options && token.options.length > 0) {
      parts.push(`Allowed Options: [${token.options.map((o) => `"${o}"`).join(", ")}]`);
    }
    if (token.customInstruction || token.description) {
      parts.push(`Guidance: ${token.customInstruction || token.description}`);
    }

    lines.push(parts.join(" | "));
  }

  return lines.join("\n");
}

/**
 * Formats patient & admission data into a structured clinical context block.
 */
export function formatPatientClinicalContext(admission: {
  ipdNumber?: string;
  admissionDate: string | Date;
  dischargeDate?: string | Date | null;
  primaryDiagnosis: string;
  secondaryDiagnosis?: string | null;
  symptoms?: string | null;
  clinicalHistory?: string | null;
  examinationFindings?: string | null;
  investigationDetails?: unknown;
  treatmentDetails?: string | null;
  department?: { name: string } | null;
  diagnosis?: {
    name: string;
    icdCode?: string | null;
    commonSymptoms?: unknown;
    typicalFindings?: string | null;
    typicalTreatment?: string | null;
    clinicalSummaryTemplate?: string | null;
  } | null;
  patient: {
    name?: string;
    age: number;
    gender: string;
  };
}): string {
  const admDate =
    admission.admissionDate instanceof Date
      ? admission.admissionDate.toISOString().split("T")[0]
      : String(admission.admissionDate);

  const lines: string[] = [
    `Patient Demographics: ${admission.patient.age} years old, ${admission.patient.gender}`,
    ...(admission.department?.name
      ? [`Clinical Department: ${admission.department.name} (Strictly scope findings & terminology to this specialty)`]
      : []),
    `Primary Diagnosis: ${admission.primaryDiagnosis}${
      admission.diagnosis?.icdCode ? ` (ICD: ${admission.diagnosis.icdCode})` : ""
    }`,
  ];

  if (admission.secondaryDiagnosis) {
    lines.push(`Secondary Diagnosis: ${admission.secondaryDiagnosis}`);
  }
  const boundSymptoms = Array.isArray(admission.diagnosis?.commonSymptoms)
    ? (admission.diagnosis?.commonSymptoms as string[])
    : [];
  if (boundSymptoms.length > 0) {
    lines.push(`Diagnosis Reference Symptoms: ${boundSymptoms.join(", ")}`);
  }
  if (admission.symptoms?.trim()) {
    lines.push(`Reported Symptoms: ${admission.symptoms.trim()}`);
  }
  if (admission.clinicalHistory?.trim()) {
    lines.push(`Clinical History: ${admission.clinicalHistory.trim()}`);
  }
  if (admission.examinationFindings?.trim() || admission.diagnosis?.typicalFindings?.trim()) {
    lines.push(
      `Examination Findings: ${(admission.examinationFindings || admission.diagnosis?.typicalFindings || "").trim()}`
    );
  }
  if (
    admission.investigationDetails &&
    typeof admission.investigationDetails === "object" &&
    Object.keys(admission.investigationDetails as Record<string, unknown>).length > 0
  ) {
    lines.push(`Investigations: ${JSON.stringify(admission.investigationDetails)}`);
  }
  if (admission.treatmentDetails?.trim() || admission.diagnosis?.typicalTreatment?.trim()) {
    lines.push(
      `Treatment Protocol: ${(admission.treatmentDetails || admission.diagnosis?.typicalTreatment || "").trim()}`
    );
  }
  if (admission.diagnosis?.clinicalSummaryTemplate?.trim()) {
    lines.push(`Baseline Clinical Course Anchor: ${admission.diagnosis.clinicalSummaryTemplate.trim()}`);
  }
  lines.push(`Admission Date: ${admDate}`);
  if (admission.dischargeDate) {
    const disDate =
      admission.dischargeDate instanceof Date
        ? admission.dischargeDate.toISOString().split("T")[0]
        : String(admission.dischargeDate);
    lines.push(`Discharge Date: ${disDate}`);
  }

  return lines.join("\n");
}

/**
 * Assembles the final optimized System Prompt and User Prompt for a template + admission,
 * combining Base Prompt + Template Prompt + Bound AI Token Schema + Patient Clinical Context.
 */
export async function assembleGenerationPrompts(params: {
  templateId: string;
  patientContextText?: string;
  customInstruction?: string;
}): Promise<{
  systemPrompt: string;
  userPrompt: string;
  baseConfig: AiPromptConfigDTO;
  templatePrompt: TemplatePromptDTO;
  aiTokens: DynamicTokenDTO[];
  systemTokens: DynamicTokenDTO[];
  expectedKeys: string[];
}> {
  const [baseConfig, templatePrompt, templateRecord, tokenBindings] = await Promise.all([
    ensureBasePromptConfig(),
    getTemplatePrompt(params.templateId),
    prisma.template.findUnique({
      where: { id: params.templateId },
      select: { id: true, name: true, category: true, description: true },
    }),
    getTemplateTokenBindings(params.templateId),
  ]);

  const systemParts: string[] = [];

  if (templatePrompt.includeBasePrompt) {
    systemParts.push(baseConfig.baseSystemPrompt);
  }

  if (templateRecord) {
    systemParts.push(
      `ACTIVE DOCUMENT TEMPLATE:\nName: ${templateRecord.name}\nCategory: ${templateRecord.category || "GENERAL"}${
        templateRecord.description ? `\nDescription: ${templateRecord.description}` : ""
      }`
    );
  }

  if (templatePrompt.clinicalFocus) {
    systemParts.push(`CLINICAL SPECIALTY / FOCUS:\n${templatePrompt.clinicalFocus}`);
  }

  if (templatePrompt.tone) {
    systemParts.push(`DOCUMENTATION TONE:\n${templatePrompt.tone}`);
  }

  if (templatePrompt.systemInstructions?.trim()) {
    systemParts.push(`TEMPLATE-SPECIFIC INSTRUCTIONS:\n${templatePrompt.systemInstructions.trim()}`);
  }

  if (baseConfig.outputRules?.trim()) {
    systemParts.push(baseConfig.outputRules.trim());
  }

  const patientBlock =
    params.patientContextText ||
    "[Patient Age, Gender, Primary Diagnosis, Symptoms, History, Investigations will be injected here at generation time]";

  const baseUserBody = templatePrompt.userPromptTemplate.includes("{{patient_context}}")
    ? templatePrompt.userPromptTemplate.replace("{{patient_context}}", patientBlock)
    : `${templatePrompt.userPromptTemplate}\n\nPATIENT & ADMISSION CONTEXT:\n${patientBlock}`;

  const schemaInstructions = buildTokenSchemaInstructions(tokenBindings.aiTokens);

  const userParts = [baseUserBody, "", schemaInstructions];
  if (params.customInstruction?.trim()) {
    userParts.push("", `ADDITIONAL STAFF INSTRUCTION:\n${params.customInstruction.trim()}`);
  }

  return {
    systemPrompt: systemParts.join("\n\n"),
    userPrompt: userParts.join("\n"),
    baseConfig,
    templatePrompt,
    aiTokens: tokenBindings.aiTokens,
    systemTokens: tokenBindings.systemTokens,
    expectedKeys: tokenBindings.aiTokens.map((t) => t.key),
  };
}
