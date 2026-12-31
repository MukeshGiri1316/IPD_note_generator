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
import { recordAiUsage } from "@/lib/ai/usage-service";
import { ensureDefaultTemplates } from "@/lib/seed-template";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const {
      admissionId,
      documentId,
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
        const result = await regenerateTokenForBuilderTemplate({
          templateId: builderTemplate.id,
          admissionId,
          tokenKey: sectionKey,
          customInstruction,
        });

        const usageLogId = await recordAiUsage({
          userId: session.userId,
          patientId: admission.patientId,
          admissionId,
          templateId: builderTemplate.id,
          documentId: documentId || null,
          provider: result.usage.provider,
          model: result.usage.model,
          operation: "BUILDER_TOKEN_REGEN",
          promptTokens: result.usage.promptTokens,
          completionTokens: result.usage.completionTokens,
          totalTokens: result.usage.totalTokens,
        });

        await createAuditLog({
          userId: session.userId,
          action: "AI_REGENERATE_BUILDER_TOKEN",
          entityType: "Admission",
          entityId: admissionId,
          metadata: {
            templateId: builderTemplate.id,
            tokenKey: sectionKey,
            totalTokens: result.usage.totalTokens,
          },
        });

        return NextResponse.json({
          success: true,
          sectionKey,
          content: result.content,
          usageLogId,
          usage: result.usage,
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

    await ensureDefaultTemplates();
    const resolvedBuiltIn = await prisma.template.findUnique({
      where: { slug: templateSlug },
      select: { id: true },
    });

    const result = await regenerateSection(aiInput, sectionKey, sectionLabel, templateSlug);

    const usageLogId = await recordAiUsage({
      userId: session.userId,
      patientId: admission.patientId,
      admissionId,
      templateId: resolvedBuiltIn?.id || null,
      documentId: documentId || null,
      provider: result.usage.provider,
      model: result.usage.model,
      operation: "SECTION_REGEN",
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
    });

    await createAuditLog({
      userId: session.userId,
      action: "AI_SECTION_REGENERATED",
      entityType: "Admission",
      entityId: admissionId,
      metadata: {
        sectionKey,
        templateSlug,
        totalTokens: result.usage.totalTokens,
      },
    });

    return NextResponse.json({
      success: true,
      sectionKey,
      content: result.content,
      usageLogId,
      usage: result.usage,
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
