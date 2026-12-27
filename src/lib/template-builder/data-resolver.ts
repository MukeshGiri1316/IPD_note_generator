import { SUPPORTED_DATA_FIELDS } from "@/types/template-builder";

/**
 * Realistic sample data dictionary for previewing templates in the Admin Studio.
 */
export const SAMPLE_PREVIEW_DATA: Record<string, unknown> = {
  // Patient
  "patient.name": "Ramesh Chandra Sharma",
  "patient.patientNumber": "REG-202611001",
  "patient.age": "45",
  "patient.gender": "Male",
  "patient.phone": "9876543210",
  "patient.address": "Flat 302, Shanti Vihar, Civil Lines, City",

  // Admission
  "admission.ipdNumber": "IPD-2026-889",
  "admission.admissionDate": "15-Nov-2026",
  "admission.dischargeDate": "20-Nov-2026",
  "admission.primaryDiagnosis": "Acute Appendicitis with Localized Peritonitis",
  "admission.secondaryDiagnosis": "Essential Hypertension (Grade I)",
  "admission.department": "General Surgery",
  "admission.ward": "Surgical Ward - 3rd Floor",
  "admission.bed": "B-304",
  "admission.wardLocation": "3rd Floor, Main Block",
  "admission.unit": "General Surgery Unit-II",
  "admission.consultant": "Dr. A. K. Verma, MS, MCh (Surgical Onco)",

  // Clinical Details
  "clinical.chiefComplaints":
    "1. Acute severe pain in right lower abdomen x 2 days\n2. Nausea and vomiting (3-4 episodes) x 1 day\n3. Low-grade fever with malaise x 2 days",
  "clinical.hopi":
    "Patient presented with acute onset periumbilical pain that shifted to right iliac fossa over 12 hours. Pain was persistent, throbbing, aggravated by walking or coughing, and associated with anorexia.",
  "clinical.examination":
    "Conscious, oriented, febrile (99.4°F). Tenderness & guarding localized to McBurney's point. Rovsing's sign positive. Systemic: Chest clear, CVS S1S2 normal, SpO2 98% on room air.",
  "clinical.hospitalCourse":
    "Patient was admitted emergently and taken up for Laparoscopic Appendectomy under General Anesthesia on 15-Nov-2026. Intraoperatively, acutely inflamed gangrenous appendix noted and excised safely. Post-operative period was smooth. Started on oral liquids on POD 1 and soft diet on POD 2.",
  "clinical.investigationSummary":
    "CBC: Hb 13.8 g/dL, TLC 14,200/uL (Polymorphs 82%), Platelets 2.8 lakhs. USG Abdomen: Blind-ended tubular non-compressible structure in RIF measuring 8.4mm diameter. RFT/LFT: Normal.",
  "clinical.conditionAtDischarge":
    "Hemodynamically stable, afebrile, ambulating comfortably, tolerating regular oral diet. Port sites clean and healthy. Bowel and bladder habits normal.",
  "clinical.dischargeAdvice":
    "1. Tab Cefixime 200mg PO 1-0-1 x 5 days\n2. Tab Pantoprazole 40mg PO 1-0-0 (before food) x 7 days\n3. Tab Paracetamol 650mg PO SOS for pain\n4. Keep surgical dressings dry. Review in OPD on Day 7 for suture inspection.",

  // Vitals
  "vitals.temp": "98.6 °F",
  "vitals.pulse": "78 /min",
  "vitals.bp": "120/80 mmHg",
  "vitals.rr": "18 /min",
  "vitals.weight": "68 kg",
  "vitals.height": "172 cm",

  // Hospital
  "hospital.name": "VYAS SUPER SPECIALITY HOSPITAL",
  "hospital.tagline": "Super Speciality Care with Feelings",
  "hospital.address": "123 Medical Road, City — Phone: 0123-456789",
  "hospital.logo": "",

  // Signatures
  "signature.consultant": "",
  "signature.resident": "",

  // Repeating Lists
  "list.medications": [
    { medicine: "Tab Cefixime", dose: "200 mg", route: "Oral", frequency: "1-0-1", duration: "5 days" },
    { medicine: "Tab Pantoprazole", dose: "40 mg", route: "Oral", frequency: "1-0-0 (B/F)", duration: "7 days" },
    { medicine: "Tab Paracetamol", dose: "650 mg", route: "Oral", frequency: "SOS", duration: "3 days" },
    { medicine: "Syp Lactulose", dose: "15 ml", route: "Oral", frequency: "0-0-1", duration: "3 days" },
  ],
  "list.investigations": [
    { test: "Hemoglobin", result: "13.8 g/dL", normal: "13.0 - 17.0" },
    { test: "Total Leukocyte Count (TLC)", result: "14,200 /uL", normal: "4,000 - 11,000" },
    { test: "Serum Creatinine", result: "0.9 mg/dL", normal: "0.7 - 1.2" },
    { test: "Blood Urea", result: "24 mg/dL", normal: "15 - 40" },
    { test: "Serum Sodium", result: "139 mEq/L", normal: "135 - 145" },
    { test: "Serum Potassium", result: "4.1 mEq/L", normal: "3.5 - 5.0" },
  ],
};

/**
 * Builds data dictionary from actual patient, admission, and clinical records.
 */
export function buildDataDictionaryFromPatientRecord(data: {
  patient: {
    name: string;
    patientNumber: string;
    age: number;
    gender: string;
    phone?: string | null;
    address?: string | null;
  };
  admission: {
    ipdNumber: string;
    admissionDate: string | Date;
    dischargeDate?: string | Date | null;
    primaryDiagnosis: string;
    secondaryDiagnosis?: string | null;
    department?: { name: string } | null;
    consultant?: { name: string; qualification?: string | null; signatureUrl?: string | null } | null;
    consultantName?: string | null;
    ward?: { name: string; location?: { name: string } | null } | string | null;
    wardName?: string | null;
    bed?: { bedNumber: string } | null;
    bedNumber?: string | null;
    unit?: string | null;
    treatmentDetails?: string | null;
    clinicalHistory?: string | null;
    symptoms?: string | null;
    examinationFindings?: string | null;
  };
  clinicalContent?: Record<string, string>;
  hospitalInfo?: {
    name?: string;
    tagline?: string;
    address?: string;
    logoUrl?: string;
  };
}): Record<string, unknown> {
  const p = data.patient;
  const a = data.admission;
  const c = data.clinicalContent || {};
  const h = data.hospitalInfo || {};

  const formatDate = (d: string | Date | undefined | null) => {
    if (!d) return "—";
    const date = typeof d === "string" ? new Date(d) : d;
    return isNaN(date.getTime()) ? String(d) : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const wardObj = typeof a.ward === "object" && a.ward !== null ? a.ward : null;
  const wardLabel =
    wardObj?.name ||
    (typeof a.ward === "string" ? a.ward : "") ||
    a.wardName ||
    "IPD General Ward";
  const bedLabel = a.bed?.bedNumber || a.bedNumber || "";
  const wardLocLabel = wardObj?.location?.name || "";
  const deptLabel = a.department?.name || a.unit || "General Medicine";
  const consultantLabel = a.consultant?.name
    ? a.consultant.qualification
      ? `${a.consultant.name}, ${a.consultant.qualification}`
      : a.consultant.name
    : a.consultantName || "Dr. Treating Consultant";
  const consultantSigUrl = a.consultant?.signatureUrl || "";

  return {
    "patient.name": p.name || "",
    "patient.patientNumber": p.patientNumber || "",
    "patient.age": String(p.age || ""),
    "patient.gender": p.gender || "",
    "patient.phone": p.phone || "",
    "patient.address": p.address || "",

    "admission.ipdNumber": a.ipdNumber || "",
    "admission.admissionDate": formatDate(a.admissionDate),
    "admission.dischargeDate": formatDate(a.dischargeDate),
    "admission.primaryDiagnosis": a.primaryDiagnosis || "",
    "admission.secondaryDiagnosis": a.secondaryDiagnosis || "",
    "admission.department": deptLabel,
    "admission.ward": bedLabel ? `${wardLabel} / Bed ${bedLabel}` : wardLabel,
    "admission.bed": bedLabel,
    "admission.wardLocation": wardLocLabel,
    "admission.unit": deptLabel,
    "admission.consultant": consultantLabel,

    "clinical.chiefComplaints": c.chiefComplaints || a.symptoms || "",
    "clinical.hopi": c.hopi || c.clinicalHistory || a.clinicalHistory || "",
    "clinical.examination": c.examination || a.examinationFindings || "",
    "clinical.hospitalCourse": c.hospitalCourse || a.treatmentDetails || "",
    "clinical.investigationSummary": c.investigationSummary || "",
    "clinical.conditionAtDischarge": c.conditionAtDischarge || "",
    "clinical.dischargeAdvice": c.dischargeAdvice || "",

    "vitals.temp": c.temp || "98.4 °F",
    "vitals.pulse": c.pulse || "78 /min",
    "vitals.bp": c.bp || "120/80 mmHg",
    "vitals.rr": c.rr || "18 /min",
    "vitals.weight": c.wt || "65 kg",
    "vitals.height": c.height || "168 cm",
    "patient.wt": c.wt || "65 kg",
    "patient.ht": c.height || "168 cm",

    "hospital.name": h.name || "VYAS SUPER SPECIALITY HOSPITAL",
    "hospital.tagline": h.tagline || "Super Speciality Care with Feelings",
    "hospital.address": h.address || "123 Medical Road, City — Phone: 0123-456789",
    "hospital.logo": h.logoUrl || "",

    "signature.consultant": consultantSigUrl,
    "signature.resident": "",

    "list.medications": SAMPLE_PREVIEW_DATA["list.medications"],
    "list.investigations": SAMPLE_PREVIEW_DATA["list.investigations"],
  };
}

/**
 * Resolves a dynamic field value from the provided dictionary.
 * Supports fallback values and conditional visibility.
 */
export function resolveFieldValue(
  fieldKey: string,
  dataDictionary: Record<string, unknown>,
  fallback: string = ""
): string {
  if (!fieldKey) return fallback;

  const val = dataDictionary[fieldKey];

  if (val === undefined || val === null || val === "") {
    return fallback;
  }

  if (typeof val === "object") {
    return JSON.stringify(val);
  }

  return String(val);
}

/**
 * Checks whether a component should be rendered based on its conditional visibility.
 */
export function checkComponentCondition(
  condition: string | undefined,
  fieldKey: string,
  dataDictionary: Record<string, unknown>
): boolean {
  if (!condition || condition === "always" || !fieldKey) {
    return true;
  }

  const value = dataDictionary[fieldKey];
  const hasValue = value !== undefined && value !== null && String(value).trim().length > 0;

  if (condition === "hasValue") {
    return hasValue;
  }

  if (condition === "isEmpty") {
    return !hasValue;
  }

  if (condition.startsWith("equals:")) {
    const target = condition.replace("equals:", "").trim().toLowerCase();
    return String(value || "").trim().toLowerCase() === target;
  }

  return true;
}
