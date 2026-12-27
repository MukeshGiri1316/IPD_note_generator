import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { TemplateUpdateSchema } from "@/lib/validation/template-builder";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;

    const template = await prisma.template.findUnique({
      where: { id },
      include: {
        pages: {
          orderBy: { pageNumber: "asc" },
          include: {
            components: {
              orderBy: { zIndex: "asc" },
              include: {
                asset: {
                  select: {
                    id: true,
                    name: true,
                    secureUrl: true,
                    category: true,
                  },
                },
              },
            },
          },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 10,
        },
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    return NextResponse.json({ template });
  } catch (error: any) {
    console.error("GET /api/admin/templates/[id] error:", error);
    const status = error.statusCode || (error.message?.includes("Forbidden") ? 403 : 500);
    return NextResponse.json({ error: error.message || "Failed to fetch template" }, { status });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const body = await request.json();
    const validated = TemplateUpdateSchema.parse(body);

    const existing = await prisma.template.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const updated = await prisma.template.update({
      where: { id },
      data: {
        name: validated.name,
        description: validated.description,
        category: validated.category,
        status: validated.status,
        ...(validated.placeholders !== undefined && {
          placeholders: validated.placeholders ? JSON.parse(JSON.stringify(validated.placeholders)) : null,
        }),
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_TEMPLATE",
      entityType: "Template",
      entityId: id,
      metadata: { updatedFields: validated },
    });

    invalidateCacheTags(CACHE_TAGS.TEMPLATES);

    return NextResponse.json({ template: updated });
  } catch (error: any) {
    console.error("PUT /api/admin/templates/[id] error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to update template" }, { status });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.template.findUnique({
      where: { id },
      include: {
        _count: {
          select: { documents: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    if (existing._count.documents > 0) {
      return NextResponse.json(
        { error: `Cannot delete template: it is used by ${existing._count.documents} document(s). Consider archiving it.` },
        { status: 400 }
      );
    }

    // TemplatePages and TemplateComponents cascade delete per Prisma relation
    await prisma.template.delete({
      where: { id },
    });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_TEMPLATE",
      entityType: "Template",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.TEMPLATES, CACHE_TAGS.TOKENS);

    return NextResponse.json({ message: "Template deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/admin/templates/[id] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to delete template" }, { status });
  }
}
