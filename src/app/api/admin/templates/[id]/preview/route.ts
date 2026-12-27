import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { renderBuilderTemplateHtml } from "@/lib/template-builder/html-renderer";
import { SAMPLE_PREVIEW_DATA } from "@/lib/template-builder/data-resolver";
import { launchBrowser } from "@/lib/pdf";
import { getActiveCustomFonts } from "@/lib/fonts/font-service";
import type { PreviewFontOverride } from "@/lib/fonts/handwriting-style";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id: templateId } = await params;

    const body = await request.json().catch(() => ({}));
    const format = body.format === "pdf" ? "pdf" : "html";
    const patientData = body.patientData || SAMPLE_PREVIEW_DATA;
    const fontOverride = body.fontOverride as PreviewFontOverride | undefined;
    const customFonts = await getActiveCustomFonts();

    let template: any = null;

    // Check if client passed the draft in body (for instant preview without saving first)
    if (body.draft && Array.isArray(body.draft.pages)) {
      template = {
        name: body.draft.name || "Draft Template",
        pages: body.draft.pages,
      };
    } else {
      // Otherwise fetch from database
      template = await prisma.template.findUnique({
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
        },
      });
    }

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const html = renderBuilderTemplateHtml(template, patientData, {
      fontOverride,
      customFonts,
    });

    if (format === "html") {
      return new NextResponse(html, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    // PDF format requested
    let browser: any = null;
    try {
      browser = await launchBrowser();
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "load", timeout: 15000 });
      const pdfBuffer = await page.pdf({
        preferCSSPageSize: true,
        printBackground: true,
        margin: { top: "0", bottom: "0", left: "0", right: "0" },
      });

      return new NextResponse(Buffer.from(pdfBuffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${template.name || "template"}-preview.pdf"`,
        },
      });
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
    }
  } catch (error: any) {
    console.error("POST /api/admin/templates/[id]/preview error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to render preview" }, { status });
  }
}
