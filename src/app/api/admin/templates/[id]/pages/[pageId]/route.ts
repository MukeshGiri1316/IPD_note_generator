import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { TemplatePageUpdateSchema } from "@/lib/validation/template-builder";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; pageId: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id: templateId, pageId } = await params;

    const page = await prisma.templatePage.findFirst({
      where: { id: pageId, templateId },
    });

    if (!page) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    const body = await request.json();
    const validated = TemplatePageUpdateSchema.parse(body);

    const updated = await prisma.templatePage.update({
      where: { id: pageId },
      data: {
        ...(validated.width !== undefined && { width: validated.width }),
        ...(validated.height !== undefined && { height: validated.height }),
        ...(validated.background !== undefined && { background: validated.background }),
        ...(validated.metadata !== undefined && {
          metadata: JSON.parse(JSON.stringify(validated.metadata)),
        }),
      },
    });

    return NextResponse.json({ page: updated });
  } catch (error: any) {
    console.error("PUT /api/admin/templates/[id]/pages/[pageId] error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to update page" }, { status });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; pageId: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id: templateId, pageId } = await params;

    const pageCount = await prisma.templatePage.count({
      where: { templateId },
    });

    if (pageCount <= 1) {
      return NextResponse.json(
        { error: "Cannot delete the only page in a template" },
        { status: 400 }
      );
    }

    const page = await prisma.templatePage.findFirst({
      where: { id: pageId, templateId },
    });

    if (!page) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }

    // Delete page (components cascade delete)
    await prisma.templatePage.delete({
      where: { id: pageId },
    });

    // Re-index remaining pages
    const remainingPages = await prisma.templatePage.findMany({
      where: { templateId },
      orderBy: { pageNumber: "asc" },
    });

    for (let i = 0; i < remainingPages.length; i++) {
      if (remainingPages[i].pageNumber !== i + 1) {
        await prisma.templatePage.update({
          where: { id: remainingPages[i].id },
          data: { pageNumber: i + 1 },
        });
      }
    }

    return NextResponse.json({ message: "Page deleted and renumbered successfully" });
  } catch (error: any) {
    console.error("DELETE /api/admin/templates/[id]/pages/[pageId] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to delete page" }, { status });
  }
}
