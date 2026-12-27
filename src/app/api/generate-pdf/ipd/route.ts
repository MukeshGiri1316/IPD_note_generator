import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { launchBrowser } from "@/lib/pdf";
import { renderDischargeSummaryHtml } from "@/templates/discharge-summary/html-renderer";
import { renderDoctorInitialAssessmentHtml } from "@/templates/doctor-initial-assessment/html-renderer";
import { renderBuilderTemplateHtml } from "@/lib/template-builder/html-renderer";
import {
  buildBuilderDataDictionary,
  isVisualBuilderTemplate,
  resolveBuilderTemplatePages,
} from "@/lib/template-builder/builder-doc-helper";
import { TemplateProps } from "@/templates/registry";
import { getActiveCustomFonts } from "@/lib/fonts/font-service";
import {
  ADMISSION_FULL_INCLUDE,
  resolveConsultantSignatureForDocument,
} from "@/lib/hospital/admission-context";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  let browser = null;
  try {
    await requireSession();
    const body = await request.json();
    const { documentId, fontOverride } = body as {
      documentId?: string;
      fontOverride?: PreviewFontOverride;
    };

    if (!documentId) {
      return NextResponse.json({ error: "documentId is required" }, { status: 400 });
    }

    const [doc, customFonts] = await Promise.all([
      prisma.document.findUnique({
        where: { id: documentId },
        include: {
          admission: {
            include: ADMISSION_FULL_INCLUDE,
          },
          template: {
            include: {
              pages: {
                orderBy: { pageNumber: "asc" },
                include: {
                  components: {
                    orderBy: { zIndex: "asc" },
                    include: { asset: true },
                  },
                },
              },
              versions: {
                orderBy: { versionNumber: "desc" },
                take: 1,
              },
            },
          },
        },
      }),
      getActiveCustomFonts(),
    ]);

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const { admission } = doc;
    const { patient } = admission;

    let html: string;

    if (doc.template && isVisualBuilderTemplate(doc.template)) {
      const pages = resolveBuilderTemplatePages(doc.template);
      const dataDictionary = await buildBuilderDataDictionary(
        doc.template.id,
        admission,
        (doc.finalContent as Record<string, unknown>) || {}
      );
      html = renderBuilderTemplateHtml(
        { name: doc.template.name, pages },
        dataDictionary,
        { fontOverride, customFonts }
      );
    } else {
      const finalObj = (doc.finalContent as Record<string, string>) || {};
      const resolvedSig = await resolveConsultantSignatureForDocument({
        linkedConsultant: admission.consultant,
        documentConsultantName: finalObj["admission.consultant"] || admission.consultantName,
      });

      const templateProps: TemplateProps = {
        patientData: {
          name: patient.name,
          age: patient.age,
          gender: patient.gender,
          patientNumber: patient.patientNumber,
          ipdNumber: admission.ipdNumber,
          admissionDate: admission.admissionDate.toISOString().split("T")[0],
          dischargeDate: admission.dischargeDate
            ? admission.dischargeDate.toISOString().split("T")[0]
            : undefined,
          primaryDiagnosis: admission.primaryDiagnosis,
          secondaryDiagnosis: admission.secondaryDiagnosis || undefined,
          department: admission.department?.name || undefined,
          ward: admission.ward?.name || admission.wardName || undefined,
          bed: admission.bed?.bedNumber || admission.bedNumber || undefined,
          wardLocation: admission.ward?.location?.name || undefined,
          unit: admission.department?.name || undefined,
          consultant: resolvedSig.consultantName,
          consultantSignatureUrl: resolvedSig.signatureUrl || undefined,
        },
        generatedContent: finalObj,
        fontOverride,
      };

      const isDoctorAssessment =
        doc.template?.slug === "doctor-initial-assessment" ||
        doc.noteType === "DOCTOR_INITIAL_ASSESSMENT";

      html = isDoctorAssessment
        ? renderDoctorInitialAssessmentHtml(templateProps, { fontOverride, customFonts })
        : renderDischargeSummaryHtml(templateProps, { fontOverride, customFonts });
    }

    browser = await launchBrowser();
    const page = await browser.newPage();

    await page.setContent(html, {
      waitUntil: "load",
    });

    // Wait briefly for font rendering
    await page.evaluateHandle("document.fonts.ready");

    const pdfBuffer = await page.pdf({
      preferCSSPageSize: true,
      printBackground: true,
      margin: {
        top: "0",
        bottom: "0",
        left: "0",
        right: "0",
      },
    });

    await page.close();

    const safePatientName = patient.name.replace(/[^a-zA-Z0-9]/g, "_");
    const isDoctorAssessment =
      doc.template?.slug === "doctor-initial-assessment" ||
      doc.noteType === "DOCTOR_INITIAL_ASSESSMENT";
    const prefix =
      doc.template && isVisualBuilderTemplate(doc.template)
        ? doc.template.name.replace(/[^a-zA-Z0-9]+/g, "_")
        : isDoctorAssessment
        ? "Doctor_Initial_Assessment"
        : "Discharge_Summary";
    const filename = `${prefix}_${admission.ipdNumber}_${safePatientName}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/generate-pdf/ipd error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate PDF" },
      { status: 500 }
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
