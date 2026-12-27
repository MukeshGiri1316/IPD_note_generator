import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { regenerateSection } from "@/lib/ai/generate-note";
import { regenerateTokenForBuilderTemplate } from "@/lib/ai/generate-builder-note";
import { isVisualBuilderTemplate } from "@/lib/template-builder/builder-doc-helper";
import { ADMISSION_FULL_INCLUDE } from "@/lib/hospital/admission-context";
import { DischargeSummaryInput } from "@/lib/ai/prompts/discharge-summary";
import { DoctorInitialAssessmentInput } from "@/lib/ai/prompts/doctor-initial-assessment";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const {
      admissionId,
      sectionKey,
      sectionLabel,
      templateSlug = "discharge-summary",
      templateId,
      customInstruction,
    } = body;

    if (!admissionId || !sectionKey) {
      return NextResponse.json(
        { error: "admissionId and sectionKey are required" },
        { status: 400 }
      );
    }

    const admission = await prisma.admission.findUnique({
      where: { id: admissionId },
      include: ADMISSION_FULL_INCLUDE,
    });

    if (!admission) {
      return NextResponse.json({ error: "Admission not found" }, { status: 404 });
    }

    // Visual Builder Template token regeneration
    if (templateId) {
      const builderTemplate = await prisma.template.findUnique({
        where: { id: templateId },
        include: {
          pages: { take: 1, select: { id: true } },
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
        },
      });

      if (builderTemplate && isVisualBuilderTemplate(builderTemplate)) {
        const content = await regenerateTokenForBuilderTemplate({
          templateId: builderTemplate.id,
          admissionId,
          tokenKey: sectionKey,
          customInstruction,
        });

        await createAuditLog({
          userId: session.userId,
          action: "AI_REGENERATE_BUILDER_TOKEN",
          entityType: "Admission",
          entityId: admissionId,
          metadata: { templateId: builderTemplate.id, tokenKey: sectionKey },
        });

        return NextResponse.json({
          success: true,
          sectionKey,
          content,
        });
      }
    }

    if (!sectionLabel) {
      return NextResponse.json(
        { error: "sectionLabel is required for built-in templates" },
        { status: 400 }
      );
    }

    const isDoctorAssessment = templateSlug === "doctor-initial-assessment";
    const boundSymptoms = Array.isArray(admission.diagnosis?.commonSymptoms)
      ? (admission.diagnosis?.commonSymptoms as string[])
      : undefined;

    const aiInput: DischargeSummaryInput | DoctorInitialAssessmentInput = isDoctorAssessment
      ? {
          patientAge: admission.patient.age,
          patientGender: admission.patient.gender,
          departmentName: admission.department?.name || undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          commonSymptoms: boundSymptoms,
          symptoms: admission.symptoms || undefined,
          clinicalHistory: admission.clinicalHistory || undefined,
          examinationFindings: admission.examinationFindings || admission.diagnosis?.typicalFindings || undefined,
          investigationDetails: (admission.investigationDetails as Record<string, unknown>) || undefined,
          treatmentDetails: admission.treatmentDetails || admission.diagnosis?.typicalTreatment || undefined,
          admissionDate: admission.admissionDate.toISOString().split("T")[0],
        }
      : {
          patientAge: admission.patient.age,
          patientGender: admission.patient.gender,
          departmentName: admission.department?.name || undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          commonSymptoms: boundSymptoms,
          symptoms: admission.symptoms || undefined,
          clinicalHistory: admission.clinicalHistory || undefined,
          examinationFindings: admission.examinationFindings || admission.diagnosis?.typicalFindings || undefined,
          investigationDetails: (admission.investigationDetails as Record<string, unknown>) || undefined,
          treatmentDetails: admission.treatmentDetails || admission.diagnosis?.typicalTreatment || undefined,
          admissionDate: admission.admissionDate.toISOString().split("T")[0],
          dischargeDate: admission.dischargeDate ? admission.dischargeDate.toISOString().split("T")[0] : undefined,
        };

    const content = await regenerateSection(aiInput, sectionKey, sectionLabel, templateSlug);

    await createAuditLog({
      userId: session.userId,
      action: "AI_SECTION_REGENERATED",
      entityType: "Admission",
      entityId: admissionId,
      metadata: { sectionKey, templateSlug },
    });

    return NextResponse.json({
      success: true,
      sectionKey,
      content,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/generate-note/section error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to regenerate section" },
      { status: 500 }
    );
  }
}
