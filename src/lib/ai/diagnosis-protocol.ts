import crypto from "crypto";
import { DynamicTokenDTO } from "@/types/template-builder";

/**
 * In-memory TTL cache for clinical AI generations so repeat / identical clinical inputs
 * reuse generated structures cleanly instead of re-invoking the LLM API.
 */
const GENERATION_CACHE_TTL_MS = 30 * 60 * 1000;
const clinicalGenCache = new Map<
  string,
  { expiresAt: number; payload: Record<string, unknown> }
>();

export function buildClinicalCacheKey(params: {
  templateKey: string;
  departmentName?: string | null;
  diagnosisName: string;
  symptoms?: string | null;
  patientGender: string;
  age: number;
}): string {
  const ageGroup =
    params.age < 12 ? "pediatric" : params.age < 18 ? "adolescent" : params.age >= 65 ? "geriatric" : "adult";
  const raw = JSON.stringify({
    t: params.templateKey,
    d: (params.departmentName || "").trim().toLowerCase(),
    dx: params.diagnosisName.trim().toLowerCase(),
    s: (params.symptoms || "").trim().toLowerCase(),
    g: params.patientGender.toLowerCase(),
    a: ageGroup,
  });
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function getCachedClinicalGeneration(
  key: string
): Record<string, unknown> | null {
  const hit = clinicalGenCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    clinicalGenCache.delete(key);
    return null;
  }
  return { ...hit.payload };
}

export function setCachedClinicalGeneration(
  key: string,
  payload: Record<string, unknown>
) {
  if (clinicalGenCache.size > 200) {
    const firstKey = clinicalGenCache.keys().next().value;
    if (firstKey) clinicalGenCache.delete(firstKey);
  }
  clinicalGenCache.set(key, {
    expiresAt: Date.now() + GENERATION_CACHE_TTL_MS,
    payload: { ...payload },
  });
}

export interface DiagnosisRecordInput {
  name: string;
  icdCode?: string | null;
  departmentName?: string | null;
  commonSymptoms?: string[];
  typicalFindings?: string | null;
  typicalTreatment?: string | null;
  clinicalSummaryTemplate?: string | null;
  defaultSecondary?: string | null;
}

/**
 * Generates structured clinical notes deterministically from an Admin-configured Diagnosis
 * and bound common symptoms, requiring ZERO AI API calls when standard clinical templates are present.
 */
export function buildProtocolNoteFromDiagnosis(params: {
  diagnosis: DiagnosisRecordInput;
  admission: {
    primaryDiagnosis: string;
    secondaryDiagnosis?: string | null;
    symptoms?: string | null;
    clinicalHistory?: string | null;
    examinationFindings?: string | null;
    treatmentDetails?: string | null;
    patient: { age: number; gender: string };
  };
  templateSlug: string;
  aiTokens?: DynamicTokenDTO[];
}): Record<string, string> {
  const { diagnosis, admission, templateSlug, aiTokens } = params;
  const symptomsList =
    admission.symptoms?.trim() ||
    (diagnosis.commonSymptoms && diagnosis.commonSymptoms.length > 0
      ? diagnosis.commonSymptoms.map((s, idx) => `${idx + 1}. ${s}`).join("\n")
      : `Presenting symptoms consistent with ${diagnosis.name}`);

  const findingsText =
    admission.examinationFindings?.trim() ||
    diagnosis.typicalFindings?.trim() ||
    `Conscious, oriented, hemodynamically stable. Vitals within stable clinical range; systemic examination consistent with ${diagnosis.name}.`;

  const treatmentText =
    admission.treatmentDetails?.trim() ||
    diagnosis.typicalTreatment?.trim() ||
    `Admitted under ${diagnosis.departmentName || "clinical care"} and managed with standard inpatient pharmacotherapy, supportive IV fluids, and continuous monitoring for ${diagnosis.name}.`;

  const courseText =
    diagnosis.clinicalSummaryTemplate?.trim() ||
    `${treatmentText} Patient showed progressive clinical improvement with resolution of acute symptoms.`;

  const chiefComplaintsText = symptomsList;
  const hopiText =
    admission.clinicalHistory?.trim() ||
    `Patient (${admission.patient.age}y / ${admission.patient.gender}) admitted under ${
      diagnosis.departmentName || "specialty"
    } with confirmed diagnosis of ${diagnosis.name}${
      diagnosis.icdCode ? ` (${diagnosis.icdCode})` : ""
    }. Symptoms noted on admission: ${
      diagnosis.commonSymptoms?.join(", ") || admission.symptoms || diagnosis.name
    }.`;

  const investigationText = `Baseline hematological, biochemical, and targeted diagnostic imaging relevant to ${diagnosis.name}${
    diagnosis.departmentName ? ` (${diagnosis.departmentName})` : ""
  } reviewed and monitored.`;

  const conditionText =
    "Patient is hemodynamically stable, afebrile, tolerating oral diet well, and symptomatically improved at discharge.";

  const adviceText = diagnosis.typicalTreatment?.trim()
    ? `1. Continue prescribed regimen: ${diagnosis.typicalTreatment.trim()}\n2. Adequate hydration and balanced diet.\n3. Report immediately in case of fever, worsening pain, or acute distress.\n4. Review in ${diagnosis.departmentName || "Consultant"} OPD after 5-7 days.`
    : `1. Continue prescribed discharge medications as advised.\n2. Adequate hydration and rest.\n3. Follow up in ${diagnosis.departmentName || "Consultant"} OPD after 5-7 days.`;

  // Builder templates mapped dynamically by token keys
  if (aiTokens && aiTokens.length > 0) {
    const map: Record<string, string> = {};
    for (const tok of aiTokens) {
      const k = tok.key.toLowerCase();
      if (k.includes("chiefcomplaint") || k.includes("complaint") || k.includes("symptom")) {
        map[tok.key] = chiefComplaintsText;
      } else if (k.includes("hopi") || k.includes("history")) {
        map[tok.key] = hopiText;
      } else if (k.includes("exam") || k.includes("finding")) {
        map[tok.key] = findingsText;
      } else if (k.includes("course") || k.includes("treatment")) {
        map[tok.key] = courseText;
      } else if (k.includes("investigation")) {
        map[tok.key] = investigationText;
      } else if (k.includes("condition")) {
        map[tok.key] = conditionText;
      } else if (k.includes("advice") || k.includes("discharge")) {
        map[tok.key] = adviceText;
      } else if (k === "vitals.temp") {
        map[tok.key] = "98.6 °F";
      } else if (k === "vitals.pulse") {
        map[tok.key] = "78 /min";
      } else if (k === "vitals.bp") {
        map[tok.key] = "120/80 mmHg";
      } else if (k === "vitals.rr") {
        map[tok.key] = "18 /min";
      } else if (tok.fallback) {
        map[tok.key] = tok.fallback;
      } else if (tok.options && tok.options.length > 0) {
        map[tok.key] = tok.options[0];
      } else {
        map[tok.key] = "";
      }
    }
    return map;
  }

  if (templateSlug === "doctor-initial-assessment") {
    return {
      temp: "98.6 °F",
      pulse: "78 /min",
      bp: "120/80 mmHg",
      rr: "18 /min",
      wt: "65 kg",
      height: "168 cm",
      painScore: "2/10",
      painLocation: diagnosis.departmentName || "As per primary diagnosis",
      pallor: "No",
      clubbing: "No",
      icterus: "No",
      edema: "No",
      emaciated: "No",
      bodyHabitus: "Average Built",
      allergies: "None",
      chiefComplaints: chiefComplaintsText,
      hopi: hopiText,
      birthHistory:
        admission.patient.age < 18
          ? "Full term normal delivery, birth weight normal, uneventful neonatal period."
          : "Full term normal delivery, uneventful perinatal period.",
      growthDevelopment: "Age-appropriate milestones achieved.",
      immunizationHistory: "Immunized up to date as per schedule.",
      nutritionalHistory: "Balanced diet, normal appetite.",
    };
  }

  return {
    clinicalHistory: hopiText,
    examination: findingsText,
    investigationSummary: investigationText,
    hospitalCourse: courseText,
    conditionAtDischarge: conditionText,
    dischargeAdvice: adviceText,
  };
}
