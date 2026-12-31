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
import { AIUsageMetrics, getAIConfig } from "@/lib/ai/client";
import { recordAiUsage } from "@/lib/ai/usage-service";
import { ensureDefaultTemplates } from "@/lib/seed-template";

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

        const source = result.generationSource || mode;
        const usageMetrics: AIUsageMetrics = result.usage || {
          provider: "gemini",
          model: source === "protocol" ? "diagnosis-protocol" : "clinical-cache",
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
        };

        const usageLogId = await recordAiUsage({
          userId: session.userId,
          patientId: admission.patientId,
          admissionId,
          templateId: builderTemplate.id,
          provider: usageMetrics.provider,
          model: usageMetrics.model,
          operation: "BUILDER_NOTE",
          promptTokens: usageMetrics.promptTokens,
          completionTokens: usageMetrics.completionTokens,
          totalTokens: usageMetrics.totalTokens,
          isCached: source !== "ai" || usageMetrics.totalTokens === 0,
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
            generationSource: source,
            totalTokens: usageMetrics.totalTokens,
          },
        });

        return NextResponse.json({
          success: true,
          isBuilderTemplate: true,
          generationSource: source,
          usageLogId,
          usage: usageMetrics,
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

    await ensureDefaultTemplates();
    const resolvedBuiltInTemplate = await prisma.template.findUnique({
      where: { slug: templateSlug },
      select: { id: true },
    });

    const isDoctorAssessment = templateSlug === "doctor-initial-assessment";
    const boundCommonSymptoms = Array.isArray(admission.diagnosis?.commonSymptoms)
      ? (admission.diagnosis?.commonSymptoms as string[])
      : undefined;

    let generated: Record<string, string>;
    let generationSource: "ai" | "cache" | "protocol" = "ai";
    let usageMetrics: AIUsageMetrics | undefined;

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
        generated = result.content as Record<string, string>;
        usageMetrics = result.usage;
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
        generated = result.content as Record<string, string>;
        usageMetrics = result.usage;
        setCachedClinicalGeneration(cacheKey, generated);
      }
    }

    let safeProvider = "gemini";
    let safeModel = generationSource === "protocol" ? "diagnosis-protocol" : "clinical-cache";
    if (!usageMetrics && generationSource === "ai") {
      try {
        const cfg = getAIConfig();
        safeProvider = cfg.provider;
        safeModel = cfg.model;
      } catch {}
    } else if (usageMetrics) {
      safeProvider = usageMetrics.provider;
      safeModel = usageMetrics.model;
    }

    const usageLogId = await recordAiUsage({
      userId: session.userId,
      patientId: admission.patientId,
      admissionId,
      templateId: resolvedBuiltInTemplate?.id || null,
      provider: safeProvider,
      model: safeModel,
      operation: "FULL_NOTE",
      promptTokens: usageMetrics?.promptTokens || 0,
      completionTokens: usageMetrics?.completionTokens || 0,
      totalTokens: usageMetrics?.totalTokens || 0,
      isCached: generationSource !== "ai" || !usageMetrics?.totalTokens,
    });

    await createAuditLog({
      userId: session.userId,
      action: "AI_NOTE_GENERATED",
      entityType: "Admission",
      entityId: admissionId,
      metadata: {
        templateKey: templateSlug,
        generationSource,
        totalTokens: usageMetrics?.totalTokens || 0,
      },
    });

    return NextResponse.json({
      success: true,
      generationSource,
      usageLogId,
      usage: usageMetrics || null,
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
