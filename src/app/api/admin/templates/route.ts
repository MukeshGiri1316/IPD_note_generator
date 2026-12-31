import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { TemplateCreateSchema } from "@/lib/validation/template-builder";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const category = searchParams.get("category") || "";
    const status = searchParams.get("status") || "";

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    if (category) {
      where.category = category;
    }

    if (status) {
      where.status = status;
    }

    const templates = await prisma.template.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: {
        _count: {
          select: {
            pages: true,
            versions: true,
            documents: true,
          },
        },
        createdBy: {
          select: { name: true, email: true },
        },
      },
    });

    return NextResponse.json({ templates });
  } catch (error) {
    if (error instanceof Error && (error.message === "Unauthorized" || error.message === "Forbidden")) {
      return NextResponse.json({ error: error.message }, { status: error.message === "Unauthorized" ? 401 : 403 });
    }
    console.error("GET /api/admin/templates error:", error);
    return NextResponse.json({ error: "Failed to list templates" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole("ADMIN");
    const body = await request.json();

    const parsed = TemplateCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const { name, description, category, pageCount } = parsed.data;

    // Create template with initial pages in a transaction
    const template = await prisma.$transaction(async (tx) => {
      const slugCandidate = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const uniqueSlug = `${slugCandidate}-${Date.now().toString(36)}`;

      const created = await tx.template.create({
        data: {
          name,
          slug: uniqueSlug,
          description: description || null,
          category: category || "GENERAL",
          status: "DRAFT",
          currentVersion: 1,
          createdById: session.userId,
        },
      });

      // Create initial page(s)
      for (let i = 1; i <= (pageCount || 1); i++) {
        await tx.templatePage.create({
          data: {
            templateId: created.id,
            pageNumber: i,
            width: 210,
            height: 297,
            background: "#ffffff",
          },
        });
      }

      return created;
    }, { maxWait: 10000, timeout: 30000 });

    await createAuditLog({
      userId: session.userId,
      action: "TEMPLATE_CREATED",
      entityType: "Template",
      entityId: template.id,
      metadata: { name: template.name },
    });

    invalidateCacheTags(CACHE_TAGS.TEMPLATES);

    return NextResponse.json({ success: true, template }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && (error.message === "Unauthorized" || error.message === "Forbidden")) {
      return NextResponse.json({ error: error.message }, { status: error.message === "Unauthorized" ? 401 : 403 });
    }
    console.error("POST /api/admin/templates error:", error);
    return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
  }
}
