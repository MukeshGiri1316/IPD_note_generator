import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  generateDischargeSummary,
  generateDoctorInitialAssessment,
} from "@/lib/ai/generate-note";
import { generateNoteForBuilderTemplate } from "@/lib/ai/generate-builder-note";
import { isVisualBuilderTemplate } from "@/lib/template-builder/builder-doc-helper";
import { ADMISSION_FULL_INCLUDE } from "@/lib/hospital/admission-context";
import {
  buildClinicalCacheKey,
  buildProtocolNoteFromDiagnosis,
  getCachedClinicalGeneration,
  setCachedClinicalGeneration,
} from "@/lib/ai/diagnosis-protocol";
import { DischargeSummaryInput } from "@/lib/ai/prompts/discharge-summary";
import { DoctorInitialAssessmentInput } from "@/lib/ai/prompts/doctor-initial-assessment";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const {
      admissionId,
      templateSlug = "discharge-summary",
      templateId,
      customInstruction,
      mode = "ai",
    } = body as {
      admissionId?: string;
      templateSlug?: string;
      templateId?: string;
      customInstruction?: string;
      mode?: "ai" | "protocol";
    };

    if (!admissionId) {
      return NextResponse.json({ error: "admissionId is required" }, { status: 400 });
    }

    const admission = await prisma.admission.findUnique({
      where: { id: admissionId },
      include: ADMISSION_FULL_INCLUDE,
    });

    if (!admission) {
      return NextResponse.json({ error: "Admission not found" }, { status: 404 });
    }

    // Check if generating for a Visual Builder Template
    if (templateId) {
      const builderTemplate = await prisma.template.findUnique({
        where: { id: templateId },
        include: {
          pages: { take: 1, select: { id: true } },
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
        },
      });

      if (builderTemplate && isVisualBuilderTemplate(builderTemplate)) {
        const result = await generateNoteForBuilderTemplate({
          templateId: builderTemplate.id,
          admissionId,
          customInstruction,
          mode,
        });

        await createAuditLog({
          userId: session.userId,
          action: "AI_GENERATE_BUILDER_NOTE",
          entityType: "Admission",
          entityId: admissionId,
          metadata: {
            templateId: builderTemplate.id,
            templateName: builderTemplate.name,
            aiTokenCount: result.aiTokens.length,
            systemTokenCount: result.systemTokens.length,
            generationSource: result.generationSource || mode,
          },
        });

        return NextResponse.json({
          success: true,
          isBuilderTemplate: true,
          generationSource: result.generationSource || "ai",
          content: result.contentDictionary,
          aiContent: result.aiContent,
          systemContent: result.systemContent,
          tokens: {
            ai: result.aiTokens,
            system: result.systemTokens,
          },
        });
      }
    }

    const isDoctorAssessment = templateSlug === "doctor-initial-assessment";
    const boundCommonSymptoms = Array.isArray(admission.diagnosis?.commonSymptoms)
      ? (admission.diagnosis?.commonSymptoms as string[])
      : undefined;

    let generated: Record<string, string>;
    let generationSource: "ai" | "cache" | "protocol" = "ai";

    if (mode === "protocol") {
      generated = buildProtocolNoteFromDiagnosis({
        diagnosis: {
          name: admission.diagnosis?.name || admission.primaryDiagnosis,
          icdCode: admission.diagnosis?.icdCode,
          departmentName: admission.department?.name,
          commonSymptoms: boundCommonSymptoms || [],
          typicalFindings: admission.diagnosis?.typicalFindings,
          typicalTreatment: admission.diagnosis?.typicalTreatment,
          clinicalSummaryTemplate: admission.diagnosis?.clinicalSummaryTemplate,
          defaultSecondary: admission.diagnosis?.defaultSecondary,
        },
        admission,
        templateSlug,
      });
      generationSource = "protocol";
    } else {
      const cacheKey = buildClinicalCacheKey({
        templateKey: templateSlug,
        departmentName: admission.department?.name,
        diagnosisName: admission.primaryDiagnosis,
        symptoms: admission.symptoms,
        patientGender: admission.patient.gender,
        age: admission.patient.age,
      });
      const cached = !customInstruction ? getCachedClinicalGeneration(cacheKey) : null;

      if (cached) {
        generated = cached as Record<string, string>;
        generationSource = "cache";
      } else if (isDoctorAssessment) {
        const assessmentInput: DoctorInitialAssessmentInput = {
          patientAge: admission.patient.age,
          patientGender: admission.patient.gender,
          departmentName: admission.department?.name || undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          commonSymptoms: boundCommonSymptoms,
          symptoms: admission.symptoms || undefined,
          clinicalHistory: admission.clinicalHistory || undefined,
          examinationFindings:
            admission.examinationFindings ||
            admission.diagnosis?.typicalFindings ||
            undefined,
          investigationDetails:
            (admission.investigationDetails as Record<string, unknown>) || undefined,
          treatmentDetails:
            admission.treatmentDetails ||
            admission.diagnosis?.typicalTreatment ||
            undefined,
          admissionDate: admission.admissionDate.toISOString().split("T")[0],
        };

        const result = await generateDoctorInitialAssessment(assessmentInput);
        generated = result as Record<string, string>;
        setCachedClinicalGeneration(cacheKey, generated);
      } else {
        const aiInput: DischargeSummaryInput = {
          patientAge: admission.patient.age,
          patientGender: admission.patient.gender,
          departmentName: admission.department?.name || undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          commonSymptoms: boundCommonSymptoms,
          symptoms: admission.symptoms || undefined,
          clinicalHistory: admission.clinicalHistory || undefined,
          examinationFindings:
            admission.examinationFindings ||
            admission.diagnosis?.typicalFindings ||
            undefined,
          investigationDetails:
            (admission.investigationDetails as Record<string, unknown>) || undefined,
          treatmentDetails:
            admission.treatmentDetails ||
            admission.diagnosis?.typicalTreatment ||
            undefined,
          admissionDate: admission.admissionDate.toISOString().split("T")[0],
          dischargeDate: admission.dischargeDate
            ? admission.dischargeDate.toISOString().split("T")[0]
            : undefined,
        };

        const result = await generateDischargeSummary(aiInput);
        generated = result as Record<string, string>;
        setCachedClinicalGeneration(cacheKey, generated);
      }
    }

    await createAuditLog({
      userId: session.userId,
      action: "AI_NOTE_GENERATED",
      entityType: "Admission",
      entityId: admissionId,
      metadata: { templateKey: templateSlug, generationSource },
    });

    return NextResponse.json({
      success: true,
      generationSource,
      content: generated,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/generate-note error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate note" },
      { status: 500 }
    );
  }
}
