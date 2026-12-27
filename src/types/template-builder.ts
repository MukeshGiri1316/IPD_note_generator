/**
 * Types for the Admin Visual Template Builder.
 * All positions and dimensions on the canvas are stored in millimetres (mm)
 * to guarantee 1:1 fidelity with A4 paper and Playwright PDF generation.
 */

export type ComponentType =
  | "text"
  | "image"
  | "line"
  | "rectangle"
  | "circle"
  | "table"
  | "signature"
  | "checkbox"
  | "ruled-lines"
  | "group"
  | "card";

export type PaperSizeId = "A4" | "A3" | "A5" | "B5" | "LETTER" | "LEGAL" | "CUSTOM";

export interface PaperSizePreset {
  id: Exclude<PaperSizeId, "CUSTOM">;
  label: string;
  width: number; // mm (portrait)
  height: number; // mm (portrait)
  description: string;
}

export const PAPER_SIZE_PRESETS: PaperSizePreset[] = [
  { id: "A4", label: "A4", width: 210, height: 297, description: "Standard Hospital Form" },
  { id: "A3", label: "A3", width: 297, height: 420, description: "Large Clinical Chart" },
  { id: "A5", label: "A5", width: 148, height: 210, description: "Compact Rx / Slip" },
  { id: "B5", label: "B5", width: 176, height: 250, description: "Medium Ward Sheet" },
  { id: "LETTER", label: "Letter", width: 216, height: 279, description: "US Letter (8.5×11 in)" },
  { id: "LEGAL", label: "Legal", width: 216, height: 356, description: "US Legal (8.5×14 in)" },
];

export interface PageMetadata {
  paperSize?: PaperSizeId;
  orientation?: "portrait" | "landscape";
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  showMarginGuides?: boolean;
  pageBorder?: {
    enabled?: boolean;
    color?: string;
    width?: number;
    style?: "solid" | "dashed" | "double";
    inset?: number;
  };
  [key: string]: unknown;
}

export interface ComponentPosition {
  x: number; // in mm
  y: number; // in mm
}

export interface ComponentDimensions {
  width: number; // in mm
  height: number; // in mm
}

export interface DataBindingConfig {
  isDynamic: boolean;
  field: string; // e.g. "patient.name", "admission.ipdNumber"
  fallback: string;
  condition?: string; // e.g. "hasValue", "empty"
  repeatingField?: string; // for dynamic table rows (e.g. "medications", "investigations")
  maxWords?: number; // Word limit for AI generated or dynamic content
}

export interface RichTextRun {
  text: string;
  color?: string;
  fontSize?: number; // in px (matches TextProperties.fontSize on canvas)
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through";
  fontFamily?: string;
  backgroundColor?: string;
}

export interface TextProperties {
  text?: string;
  richRuns?: RichTextRun[];
  fontFamily?: string;
  fontSize?: number; // in pt/px
  fontWeight?: "normal" | "bold" | "500" | "600" | "700";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  color?: string;
  align?: "left" | "center" | "right" | "justify";
  lineHeight?: number;
  letterSpacing?: number;
  isHandwritten?: boolean; // Kalam font style
  hasDottedLine?: boolean; // Dotted fill line (e.g. Pt Name: ..........)
  dottedLineSpacing?: number;
}

export interface RuledLinesProperties {
  title?: string;
  lineCount?: number;
  lineSpacing?: number; // in mm (e.g. 7mm standard hospital ruled lines)
  lineStyle?: "solid" | "dashed" | "dotted";
  lineColor?: string;
  lineWidth?: number; // in mm
  titleFontSize?: number;
  content?: string; // handwritten or AI generated content rendered on lines
}

export interface CheckboxProperties {
  label?: string;
  checked?: boolean;
  boxStyle?: "square" | "circle"; // square for checkbox, circle for radio
  fontSize?: number;
  color?: string;
  boxSize?: number; // in mm
}

export interface ImageProperties {
  url?: string;
  fit?: "contain" | "cover" | "fill";
  opacity?: number;
  borderRadius?: number; // in mm
}

export interface ShapeProperties {
  stroke?: string;
  strokeWidth?: number; // in mm
  strokeDash?: number[];
  fill?: string;
  borderRadius?: number; // in mm
}

export interface TableCell {
  id?: string;
  type?: "text" | "image";
  content?: string;
  imageUrl?: string;
  assetId?: string;
  align?: "left" | "center" | "right";
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  // 4-side padding in mm
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  // Merging controls
  colSpan?: number; // Spans across multiple columns
  rowSpan?: number; // Spans across multiple rows
  isMerged?: boolean; // True if cell is consumed by another cell's span
  // Custom flexible borders per cell
  borderTop?: string; // e.g. "none", "solid", "0.5mm solid #000"
  borderBottom?: string;
  borderLeft?: string;
  borderRight?: string;
  borderColor?: string;
  borderWidth?: number; // in mm
  borderStyle?: "solid" | "dashed" | "dotted" | "double" | "none";
}

export interface TableProperties {
  headers?: string[];
  showHeader?: boolean;
  rows?: (string | TableCell)[][];
  headerBg?: string;
  headerColor?: string;
  fontSize?: number; // default cell font size in px
  headerFontSize?: number; // header row font size in px
  fontFamily?: string;
  fontWeight?: "normal" | "bold";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  color?: string;
  backgroundColor?: string;
  // Main outer border configuration
  borderColor?: string;
  borderWidth?: number; // in mm
  borderStyle?: "solid" | "dashed" | "dotted" | "double" | "none";
  borderRadius?: number; // in mm
  borderTop?: boolean;
  borderRight?: boolean;
  borderBottom?: boolean;
  borderLeft?: boolean;
  borderTopColor?: string;
  borderRightColor?: string;
  borderBottomColor?: string;
  borderLeftColor?: string;
  // Separate inner grid line colors & styling
  gridColor?: string;
  gridHorizontalColor?: string;
  gridVerticalColor?: string;
  gridWidth?: number; // in mm
  gridStyle?: "solid" | "dashed" | "dotted" | "double" | "none";
  headerBorderColor?: string;
  colWidths?: number[]; // percentages or mm
  cellPadding?: number;
  isDynamicRows?: boolean;
  repeatingField?: string;
  cellBorderHorizontal?: boolean;
  cellBorderVertical?: boolean;
  stripedRows?: boolean;
}

export interface GroupProperties {
  children?: BuilderComponent[];
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: "solid" | "dashed" | "dotted" | "double" | "none";
  borderRadius?: number;
  showBorder?: boolean;
}

export interface CardBoxProperties {
  children?: BuilderComponent[];
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: "solid" | "dashed" | "dotted" | "double" | "none";
  borderRadius?: number;
  showBorder?: boolean;
  padding?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  headerText?: string;
  headerBg?: string;
  headerColor?: string;
  headerFontSize?: number;
  accentColor?: string;
  defaultColor?: string;
  defaultFontSize?: number;
  defaultFontFamily?: string;
}

export interface SignatureProperties {
  signerRole?: string;
  signerName?: string;
  signatureUrl?: string;
  showDate?: boolean;
  showLine?: boolean;
}

export type ComponentProperties = TextProperties &
  ImageProperties &
  ShapeProperties &
  TableProperties &
  SignatureProperties &
  RuledLinesProperties &
  CheckboxProperties &
  GroupProperties &
  CardBoxProperties & {
    content?: string;
    label?: string;
    inheritParentStyle?: boolean;
    strokeColor?: string;
    strokeStyle?: string;
    backgroundColor?: string;
    paddingTop?: number;
    paddingRight?: number;
    paddingBottom?: number;
    paddingLeft?: number;
    columns?: any[];
    [key: string]: any;
  };

export interface TemplatePlaceholder {
  key: string; // e.g. "patient.name", "admission.ipdNumber", "vitals.painScore", "clinical.chiefComplaints"
  label: string;
  fallback?: string;
  category?: string; // "Patient", "Admission", "Vitals", "Clinical", "Custom"
  type?: "text" | "number" | "date" | "choice" | "list";
  options?: string[]; // for choice types
  description?: string;
  wordLimit?: number;
  sourceType?: "SYSTEM" | "AI";
}

export type TokenSourceType = "SYSTEM" | "AI";

export interface DynamicTokenDTO {
  id: string;
  key: string;
  title: string;
  description?: string | null;
  category: string;
  sourceType: TokenSourceType;
  dataType: "text" | "number" | "date" | "choice" | "list" | string;
  wordLimit?: number | null;
  options?: string[] | null;
  fallback?: string | null;
  isGlobal: boolean;
  templateId?: string | null;
  template?: { id: string; name: string } | null;
  isBuiltIn: boolean;
  isActive: boolean;
  overrideWordLimit?: number | null;
  customInstruction?: string | null;
  isRequired?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiPromptConfigDTO {
  id: string;
  key: string;
  name: string;
  baseSystemPrompt: string;
  outputRules?: string | null;
  temperature: number;
  maxTokens: number;
  updatedAt?: string;
}

export interface TemplatePromptDTO {
  id?: string;
  templateId: string;
  clinicalFocus?: string | null;
  tone?: string | null;
  systemInstructions?: string | null;
  userPromptTemplate: string;
  includeBasePrompt: boolean;
  isActive: boolean;
  updatedAt?: string;
}

export interface SavedComponentData {
  id: string;
  name: string;
  category: string; // "headers", "patient_info", "vitals", "checklists", "lined_sections", "tables", "custom"
  description?: string | null;
  component: Partial<BuilderComponent> | Partial<BuilderComponent>[];
  isGlobal?: boolean;
  createdById?: string | null;
  createdAt?: string;
}

export interface BuilderComponent {
  id: string;
  pageId?: string;
  type: ComponentType;
  name?: string;
  position: ComponentPosition;
  dimensions: ComponentDimensions;
  properties: ComponentProperties;
  dataBinding?: DataBindingConfig;
  assetId?: string | null;
  asset?: {
    id: string;
    name: string;
    secureUrl: string;
    category?: string | null;
  } | null;
  zIndex: number;
}

export type TemplateComponentData = BuilderComponent;
export type TemplatePageData = BuilderPage;
export type TemplateData = BuilderTemplate;

export interface BuilderPage {
  id?: string;
  templateId?: string;
  pageNumber: number;
  width: number; // default 210 mm
  height: number; // default 297 mm
  background?: string;
  metadata?: Record<string, unknown>;
  components: BuilderComponent[];
}

export interface BuilderTemplate {
  id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  category?: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  currentVersion: number;
  noteType?: string | null;
  componentKey?: string | null;
  version: number;
  isActive: boolean;
  placeholders?: TemplatePlaceholder[] | Record<string, any> | null;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
  pages: BuilderPage[];
  versions?: BuilderTemplateVersion[];
}

export interface BuilderTemplateVersion {
  id: string;
  templateId: string;
  versionNumber: number;
  snapshot: {
    template: Partial<BuilderTemplate>;
    pages: BuilderPage[];
  };
  status: string;
  createdAt: string;
  createdById?: string | null;
  createdBy?: { name: string; email: string };
}

export interface BuilderAsset {
  id: string;
  name: string;
  category?: string | null;
  cloudinaryPublicId: string;
  secureUrl: string;
  resourceType: string;
  format?: string | null;
  fileSize?: number | null;
  folder: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Standard data-binding fields catalog
 */
export interface DataBindingField {
  key: string;
  label: string;
  category: "Patient" | "Admission" | "Clinical" | "Hospital" | "Signatures" | "Repeating Lists";
  description: string;
  sampleValue: string | Record<string, unknown>[];
}

export const SUPPORTED_DATA_FIELDS: DataBindingField[] = [
  // Patient
  { key: "patient.name", label: "Patient Name", category: "Patient", description: "Full name of patient", sampleValue: "Ramesh Sharma" },
  { key: "patient.patientNumber", label: "Patient / Reg. No.", category: "Patient", description: "Unique registration number", sampleValue: "REG-202611001" },
  { key: "patient.age", label: "Age", category: "Patient", description: "Patient age in years", sampleValue: "45" },
  { key: "patient.gender", label: "Gender", category: "Patient", description: "Gender", sampleValue: "Male" },
  { key: "patient.phone", label: "Phone", category: "Patient", description: "Contact telephone", sampleValue: "9876543210" },
  { key: "patient.address", label: "Address", category: "Patient", description: "Residential address", sampleValue: "123 Medical Enclave, City" },

  // Admission
  { key: "admission.ipdNumber", label: "IPD Number", category: "Admission", description: "Inpatient admission ID", sampleValue: "IPD-2026-889" },
  { key: "admission.admissionDate", label: "Admission Date", category: "Admission", description: "Date of admission", sampleValue: "15-Nov-2026" },
  { key: "admission.dischargeDate", label: "Discharge Date", category: "Admission", description: "Date of discharge", sampleValue: "20-Nov-2026" },
  { key: "admission.primaryDiagnosis", label: "Primary Diagnosis", category: "Admission", description: "Main clinical diagnosis", sampleValue: "Acute Appendicitis with Localized Peritonitis" },
  { key: "admission.secondaryDiagnosis", label: "Secondary Diagnosis", category: "Admission", description: "Secondary comorbidities", sampleValue: "Hypertension (Grade I)" },
  { key: "admission.department", label: "Department", category: "Admission", description: "Assigned clinical department", sampleValue: "General Surgery" },
  { key: "admission.ward", label: "Ward", category: "Admission", description: "Assigned hospital ward", sampleValue: "Surgical Ward - 3rd Floor" },
  { key: "admission.bed", label: "Bed Number", category: "Admission", description: "Assigned bed number", sampleValue: "B-304" },
  { key: "admission.wardLocation", label: "Ward Location", category: "Admission", description: "Floor / wing of assigned ward", sampleValue: "3rd Floor - Wing A" },
  { key: "admission.unit", label: "Unit", category: "Admission", description: "Clinical specialty unit", sampleValue: "General Surgery Unit-II" },
  { key: "admission.consultant", label: "Consultant In-Charge", category: "Admission", description: "Senior treating clinician", sampleValue: "Dr. A. K. Verma, MS, MCh" },

  // Clinical Details
  { key: "clinical.chiefComplaints", label: "Chief Complaints", category: "Clinical", description: "Presenting complaints with duration", sampleValue: "1. Right lower quadrant pain x 2 days\n2. Nausea and vomiting x 1 day\n3. Low-grade fever x 2 days" },
  { key: "clinical.hopi", label: "History of Presenting Illness (HOPI)", category: "Clinical", description: "Narrative history of presentation", sampleValue: "Patient presented with acute onset periumbilical pain shifting to right iliac fossa, exacerbated by movement, associated with anorexia." },
  { key: "clinical.examination", label: "Examination Findings", category: "Clinical", description: "Physical & systemic examination findings", sampleValue: "Tenderness and guarding over McBurney's point. Rebound tenderness present. Vitals: BP 124/82 mmHg, Pulse 86/min, Temp 99.4°F." },
  { key: "clinical.hospitalCourse", label: "Hospital Course", category: "Clinical", description: "Summary of inpatient stay and management", sampleValue: "Admitted and taken up for Emergency Laparoscopic Appendectomy. Post-operative period was uneventful. Tolerated oral diet on POD 1." },
  { key: "clinical.investigationSummary", label: "Investigations Summary", category: "Clinical", description: "Summary of laboratory & imaging reports", sampleValue: "CBC: TLC 14,200/uL, Hb 13.8 g/dL. USG Abdomen: Inflamed, non-compressible appendix (diameter 8.2mm)." },
  { key: "clinical.conditionAtDischarge", label: "Condition at Discharge", category: "Clinical", description: "Patient status on discharge", sampleValue: "Hemodynamically stable, afebrile, wound clean and dry, bowel sounds active, walking comfortably." },
  { key: "clinical.dischargeAdvice", label: "Discharge Advice", category: "Clinical", description: "Medications, precautions & follow-up instructions", sampleValue: "1. Tab Cefixime 200mg BD x 5 days\n2. Tab Paracetamol 650mg SOS\n3. Suture removal in OPD on Day 8\n4. Review after 5 days" },

  // Vitals
  { key: "vitals.temp", label: "Temperature", category: "Clinical", description: "Body temperature", sampleValue: "98.6 °F" },
  { key: "vitals.pulse", label: "Pulse", category: "Clinical", description: "Pulse rate", sampleValue: "78 /min" },
  { key: "vitals.bp", label: "Blood Pressure", category: "Clinical", description: "Blood pressure", sampleValue: "120/80 mmHg" },
  { key: "vitals.rr", label: "Respiratory Rate", category: "Clinical", description: "Respiratory rate", sampleValue: "18 /min" },
  { key: "vitals.weight", label: "Weight", category: "Clinical", description: "Weight in kg", sampleValue: "68 kg" },
  { key: "vitals.height", label: "Height", category: "Clinical", description: "Height in cm", sampleValue: "172 cm" },

  // Hospital Info
  { key: "hospital.name", label: "Hospital Name", category: "Hospital", description: "Hospital title", sampleValue: "VYAS SUPER SPECIALITY HOSPITAL" },
  { key: "hospital.tagline", label: "Hospital Tagline", category: "Hospital", description: "Hospital motto or tagline", sampleValue: "Super Speciality Care with Feelings" },
  { key: "hospital.address", label: "Hospital Address", category: "Hospital", description: "Address & phone", sampleValue: "123 Medical Road, City — Phone: 0123-456789" },
  { key: "hospital.logo", label: "Hospital Logo URL", category: "Hospital", description: "Logo image URL", sampleValue: "" },

  // Signatures
  { key: "signature.consultant", label: "Consultant Signature Image", category: "Signatures", description: "Consultant verified signature image URL", sampleValue: "" },
  { key: "signature.resident", label: "Resident Doctor Signature", category: "Signatures", description: "Resident doctor signature image URL", sampleValue: "" },

  // Repeating Lists (for dynamic tables)
  {
    key: "list.medications",
    label: "Medication List (Repeating)",
    category: "Repeating Lists",
    description: "Dynamic list of medicines: Name, Dose, Route, Frequency, Duration",
    sampleValue: [
      { medicine: "Tab Cefixime", dose: "200 mg", route: "Oral", frequency: "1-0-1", duration: "5 days" },
      { medicine: "Tab Pantoprazole", dose: "40 mg", route: "Oral", frequency: "1-0-0 (B/F)", duration: "7 days" },
      { medicine: "Tab Paracetamol", dose: "650 mg", route: "Oral", frequency: "SOS", duration: "3 days" },
    ],
  },
  {
    key: "list.investigations",
    label: "Investigations List (Repeating)",
    category: "Repeating Lists",
    description: "Dynamic list of tests: Test Name, Result, Normal Range",
    sampleValue: [
      { test: "Hemoglobin", result: "13.6 g/dL", normal: "13.0 - 17.0" },
      { test: "Total Leukocyte Count (TLC)", result: "12,400 /uL", normal: "4,000 - 11,000" },
      { test: "Serum Creatinine", result: "0.9 mg/dL", normal: "0.7 - 1.2" },
      { test: "Random Blood Sugar", result: "110 mg/dL", normal: "70 - 140" },
    ],
  },
];
