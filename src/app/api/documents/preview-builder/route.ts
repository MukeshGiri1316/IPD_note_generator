import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { renderBuilderTemplateHtml } from "@/lib/template-builder/html-renderer";
import {
  buildBuilderDataDictionary,
  resolveBuilderTemplatePages,
} from "@/lib/template-builder/builder-doc-helper";
import { getActiveCustomFonts } from "@/lib/fonts/font-service";
import { ADMISSION_FULL_INCLUDE } from "@/lib/hospital/admission-context";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";

/**
 * POST /api/documents/preview-builder
 * Renders live A4 HTML preview for a Visual Builder template populated with
 * patient/admission SYSTEM tokens merged with clinician-edited/AI token values.
 */
export async function POST(request: NextRequest) {
  try {
    await requireSession();
    const body = await request.json();
    const { templateId, admissionId, values, fontOverride } = body as {
      templateId?: string;
      admissionId?: string;
      values?: Record<string, unknown>;
      fontOverride?: PreviewFontOverride;
    };

    if (!templateId || !admissionId) {
      return NextResponse.json(
        { error: "templateId and admissionId are required" },
        { status: 400 }
      );
    }

    const [template, admission, customFonts] = await Promise.all([
      prisma.template.findUnique({
        where: { id: templateId },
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
      }),
      prisma.admission.findUnique({
        where: { id: admissionId },
        include: ADMISSION_FULL_INCLUDE,
      }),
      getActiveCustomFonts(),
    ]);

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }
    if (!admission) {
      return NextResponse.json({ error: "Admission not found" }, { status: 404 });
    }

    const pages = resolveBuilderTemplatePages(template);
    const dataDictionary = await buildBuilderDataDictionary(
      template.id,
      admission,
      values
    );

    const html = renderBuilderTemplateHtml(
      { name: template.name, pages },
      dataDictionary,
      { fontOverride, customFonts }
    );

    return NextResponse.json({
      html,
      dataDictionary,
      pagesMeta: pages.map((p) => ({
        width: p.width || 210,
        height: p.height || 297,
        paperSize: (p.metadata as any)?.paperSize || "A4",
      })),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/documents/preview-builder error:", error);
    return NextResponse.json(
      { error: "Failed to render builder template preview" },
      { status: 500 }
    );
  }
}
