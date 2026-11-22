import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { TemplatePageCreateSchema } from "@/lib/validation/template-builder";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id: templateId } = await params;

    const template = await prisma.template.findUnique({
      where: { id: templateId },
      include: {
        pages: {
          select: { pageNumber: true },
          orderBy: { pageNumber: "desc" },
          take: 1,
        },
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const validated = TemplatePageCreateSchema.parse({
      templateId,
      pageNumber: (template.pages[0]?.pageNumber || 0) + 1,
      ...body,
    });

    const page = await prisma.templatePage.create({
      data: {
        templateId,
        pageNumber: validated.pageNumber,
        width: validated.width,
        height: validated.height,
        background: validated.background,
        metadata: validated.metadata ? JSON.parse(JSON.stringify(validated.metadata)) : undefined,
      },
      include: {
        components: true,
      },
    });

    return NextResponse.json({ page }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/templates/[id]/pages error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to create page" }, { status });
  }
}
