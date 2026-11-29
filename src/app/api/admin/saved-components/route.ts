import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { SavedComponentCreateSchema } from "@/lib/validation/template-builder";

// Built-in Hospital Form Blocks modeled after the Doctor Initial Assessment & standard IPD formats
const BUILT_IN_HOSPITAL_BLOCKS = [
  {
    id: "builtin-hospital-header",
    name: "Vyas Hospital Header with Dark Ribbon",
    category: "headers",
    description: "Header box with Hospital logo, title & dark banner for 'DOCTOR INITIAL ASSESSMENT'",
    isBuiltin: true,
    component: {
      type: "rectangle",
      name: "Header Ribbon Block",
      position: { x: 10, y: 10 },
      dimensions: { width: 95, height: 28 },
      properties: {
        backgroundColor: "#ffffff",
        borderColor: "#0f172a",
        borderWidth: 0.5,
        borderRadius: 0,
        content: "🏥 VYAS MEDICITY\nVyas Super Speciality Hospital\nDOCTOR INITIAL ASSESSMENT",
        fontSize: 11,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-nabh-badge",
    name: "NABH Accreditation Circular Badge",
    category: "headers",
    description: "Circular NABH accredited hospital logo badge placeholder",
    isBuiltin: true,
    component: {
      type: "circle",
      name: "NABH Accredited Badge",
      position: { x: 110, y: 10 },
      dimensions: { width: 26, height: 26 },
      properties: {
        backgroundColor: "#f8fafc",
        borderColor: "#0f172a",
        borderWidth: 1,
        content: "⭐\nNABH\nAccredited",
        fontSize: 8,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-patient-demographics",
    name: "Patient Demographics Card (2-Column Dotted)",
    category: "patient_info",
    description: "Bordered card with Pt Name, Age, Gender, Reg No, IPD No, Ward, Unit, Consultant dotted lines",
    isBuiltin: true,
    component: {
      type: "table",
      name: "Patient Demographics Card",
      position: { x: 140, y: 10 },
      dimensions: { width: 60, height: 28 },
      properties: {
        showHeader: false,
        headers: ["Field", "Value"],
        rows: [
          [
            { type: "text", content: "Pt. Name:", fontWeight: "bold", fontSize: 8 },
            { type: "text", content: "{{ patient.name }}", fontSize: 8, hasDottedLine: true },
          ],
          [
            { type: "text", content: "Age / Gender:", fontWeight: "bold", fontSize: 8 },
            { type: "text", content: "{{ patient.age }} Y / {{ patient.gender }}", fontSize: 8, hasDottedLine: true },
          ],
          [
            { type: "text", content: "Reg / IPD No:", fontWeight: "bold", fontSize: 8 },
            { type: "text", content: "{{ admission.ipdNumber }}", fontSize: 8, hasDottedLine: true },
          ],
          [
            { type: "text", content: "Ward / Unit:", fontWeight: "bold", fontSize: 8 },
            { type: "text", content: "{{ admission.ward }}", fontSize: 8, hasDottedLine: true },
          ],
          [
            { type: "text", content: "Consultant:", fontWeight: "bold", fontSize: 8 },
            { type: "text", content: "{{ admission.consultant }}", fontSize: 8, hasDottedLine: true },
          ],
        ],
        borderWidth: 0.4,
        borderColor: "#0f172a",
        borderStyle: "solid",
        borderRadius: 0,
        cellPadding: 0.8,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-vitals-box",
    name: "General Examination & Vital Signs Box",
    category: "vitals",
    description: "Vital signs examination strip: Temp, Pulse, BP, RR, Wt, Height, Pain Score, Location",
    isBuiltin: true,
    component: {
      type: "rectangle",
      name: "General Exam & Vital Signs",
      position: { x: 10, y: 42 },
      dimensions: { width: 190, height: 18 },
      properties: {
        backgroundColor: "#ffffff",
        borderColor: "#0f172a",
        borderWidth: 0.4,
        borderRadius: 0,
        content: "GENERAL EXAMINATION:    Vital Signs:\nTemp: {{ vitals.temp }} °F    Pulse: {{ vitals.pulse }} /min    BP: {{ vitals.bp }} mmHg    RR: {{ vitals.rr }} /min    Wt: {{ vitals.weight }} Kg    Height: {{ vitals.height }} cm\nPain Score: {{ vitals.painScore }}    Location: {{ vitals.location }}",
        fontSize: 8.5,
      },
      dataBinding: { isDynamic: true, field: "vitals.bp", fallback: "BP: 120/80 mmHg" },
    },
  },
  {
    id: "builtin-clinical-findings-table",
    name: "Clinical Findings Checklist (Yes / No Table)",
    category: "checklists",
    description: "Pre-configured matrix for Pallor, Clubbing, Icterus, Edema, Emaciated",
    isBuiltin: true,
    component: {
      type: "table",
      name: "Clinical Findings Yes/No Grid",
      position: { x: 10, y: 62 },
      dimensions: { width: 190, height: 14 },
      properties: {
        showHeader: false,
        headers: ["Finding 1", "Finding 2", "Finding 3"],
        rows: [
          [
            { type: "text", content: "Pallor:       Yes / No", fontSize: 8.5, align: "left" },
            { type: "text", content: "Clubbing:   Yes / No", fontSize: 8.5, align: "left" },
            { type: "text", content: "Icterus:    Yes / No", fontSize: 8.5, align: "left" },
          ],
          [
            { type: "text", content: "Edema:      Yes / No", fontSize: 8.5, align: "left" },
            { type: "text", content: "Emaciated:  Yes / No", fontSize: 8.5, align: "left" },
            { type: "text", content: "Cyanosis:   Yes / No", fontSize: 8.5, align: "left" },
          ],
        ],
        borderWidth: 0.4,
        borderColor: "#0f172a",
        borderStyle: "solid",
        borderRadius: 0,
        cellPadding: 1,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-habitus-strip",
    name: "Body Habitus Radio Selection Strip",
    category: "checklists",
    description: "Body Habitus: ( ) Obese   ( ) Average Built   ( ) Thin   ( ) Cachectic",
    isBuiltin: true,
    component: {
      type: "text",
      name: "Body Habitus Strip",
      position: { x: 10, y: 78 },
      dimensions: { width: 190, height: 7 },
      properties: {
        content: "Body Habitus:     [  ] Obese          [  ] Average Built          [  ] Thin          [  ] Cachectic",
        fontSize: 8.5,
        fontWeight: "bold",
        color: "#0f172a",
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-allergies-block",
    name: "Allergies Checkbox Checklist Block",
    category: "checklists",
    description: "ALLERGIES: [ ] Blood Transfusion [ ] Drug [ ] Food & Beverages [ ] None [ ] Other",
    isBuiltin: true,
    component: {
      type: "table",
      name: "Allergies Checkbox Block",
      position: { x: 10, y: 87 },
      dimensions: { width: 190, height: 16 },
      properties: {
        showHeader: true,
        headerBg: "#ffffff",
        headerColor: "#0f172a",
        headers: ["ALLERGIES:"],
        rows: [
          [
            { type: "text", content: "[  ] Blood Transfusion       [  ] Drug       [  ] Food & Beverages       [  ] None", fontSize: 8.5 },
          ],
          [
            { type: "text", content: "[  ] Other (Please Specify): ....................................................................................................................", fontSize: 8.5 },
          ],
        ],
        borderWidth: 0.4,
        borderColor: "#0f172a",
        borderStyle: "solid",
        borderRadius: 0,
        cellPadding: 1,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
  {
    id: "builtin-chief-complaints-ruled",
    name: "Ruled Writing Lines - Chief Complaints",
    category: "lined_sections",
    description: "Title 'Chief Complaints:' with 4 dotted horizontal writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "Chief Complaints Section",
      position: { x: 10, y: 105 },
      dimensions: { width: 190, height: 26 },
      properties: {
        title: "Chief Complaints:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.chiefComplaints }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.chiefComplaints", fallback: "No specific complaints" },
    },
  },
  {
    id: "builtin-hopi-ruled",
    name: "Ruled Writing Lines - History of Presenting Illness (HOPI)",
    category: "lined_sections",
    description: "Title 'History of Presenting Illness (HOPI):' with 5 dotted horizontal writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "HOPI Section",
      position: { x: 10, y: 133 },
      dimensions: { width: 190, height: 32 },
      properties: {
        title: "History of Presenting Illness (HOPI):",
        lineCount: 5,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.hopi }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.hopi", fallback: "Presented with acute complaints" },
    },
  },
  {
    id: "builtin-birth-history-ruled",
    name: "Ruled Writing Lines - Birth History",
    category: "lined_sections",
    description: "Title 'Birth History:' with 4 dotted writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "Birth History Section",
      position: { x: 10, y: 167 },
      dimensions: { width: 190, height: 26 },
      properties: {
        title: "Birth History:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.birthHistory }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.birthHistory", fallback: "Full term normal delivery, cry at birth" },
    },
  },
  {
    id: "builtin-growth-history-ruled",
    name: "Ruled Writing Lines - Growth & Developmental History",
    category: "lined_sections",
    description: "Title 'Growth & Developmental History:' with 4 dotted writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "Growth & Development Section",
      position: { x: 10, y: 195 },
      dimensions: { width: 190, height: 26 },
      properties: {
        title: "Growth & Developmental History:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.growthHistory }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.growthHistory", fallback: "Milestones age appropriate" },
    },
  },
  {
    id: "builtin-immunization-ruled",
    name: "Ruled Writing Lines - Immunization History",
    category: "lined_sections",
    description: "Title 'Immunization History:' with 4 dotted writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "Immunization Section",
      position: { x: 10, y: 223 },
      dimensions: { width: 190, height: 26 },
      properties: {
        title: "Immunization History:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.immunizationHistory }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.immunizationHistory", fallback: "Immunized up to age as per NIS" },
    },
  },
  {
    id: "builtin-nutritional-ruled",
    name: "Ruled Writing Lines - Nutritional Growth History",
    category: "lined_sections",
    description: "Title 'Nutritional Growth & Development History:' with 4 dotted writing lines",
    isBuiltin: true,
    component: {
      type: "ruled-lines",
      name: "Nutritional Growth Section",
      position: { x: 10, y: 251 },
      dimensions: { width: 190, height: 26 },
      properties: {
        title: "Nutritional Growth & Development History:",
        lineCount: 4,
        lineSpacing: 6,
        lineStyle: "dotted",
        lineColor: "#64748b",
        lineWidth: 0.4,
        titleFontSize: 9.5,
        content: "{{ clinical.nutritionalHistory }}",
      },
      dataBinding: { isDynamic: true, field: "clinical.nutritionalHistory", fallback: "Adequate dietary intake" },
    },
  },
  {
    id: "builtin-hospital-footer",
    name: "Form Document Footer (3-Column)",
    category: "footers",
    description: "Footer with Form Code (VSSH/DIAF/FORM/09), Page Number, and Revision Date",
    isBuiltin: true,
    component: {
      type: "line",
      name: "Footer Section",
      position: { x: 10, y: 284 },
      dimensions: { width: 190, height: 8 },
      properties: {
        strokeColor: "#94a3b8",
        strokeWidth: 0.4,
        strokeStyle: "solid",
        content: "VSSH/DIAF/FORM/09                      Page 1 of 4                      Rev. 01/ June 2026",
        fontSize: 8,
      },
      dataBinding: { isDynamic: false, field: "", fallback: "" },
    },
  },
];

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");

    const where: Record<string, unknown> = {};
    if (category && category !== "all") {
      where.category = category;
    }

    const dbSaved = await prisma.savedComponent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    const filteredBuiltins = category && category !== "all"
      ? BUILT_IN_HOSPITAL_BLOCKS.filter((b) => b.category === category)
      : BUILT_IN_HOSPITAL_BLOCKS;

    return NextResponse.json({
      builtinComponents: filteredBuiltins,
      savedComponents: dbSaved,
    });
  } catch (error: any) {
    console.error("GET /api/admin/saved-components error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to fetch saved components" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();
    const validated = SavedComponentCreateSchema.parse(body);

    const saved = await prisma.savedComponent.create({
      data: {
        name: validated.name,
        category: validated.category || "custom",
        description: validated.description || null,
        component: JSON.parse(JSON.stringify(validated.component)),
        createdById: user.userId,
      },
      include: {
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    return NextResponse.json({ savedComponent: saved }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/saved-components error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to save component" }, { status });
  }
}
