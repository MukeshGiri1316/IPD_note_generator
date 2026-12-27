import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  getTemplateTokenBindings,
  syncTemplateTokenBindings,
} from "@/lib/tokens/token-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id: templateId } = await params;

    const template = await prisma.template.findUnique({
      where: { id: templateId },
      include: {
        pages: {
          orderBy: { pageNumber: "asc" },
          include: {
            components: {
              orderBy: { zIndex: "asc" },
              include: {
                asset: true,
              },
            },
          },
        },
      },
    });

    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    if (template.pages.length === 0) {
      return NextResponse.json({ error: "Cannot publish a template with 0 pages" }, { status: 400 });
    }

    // Ensure token bindings are synchronized before locking immutable version snapshot
    await syncTemplateTokenBindings(templateId, template.pages);
    const tokenBindings = await getTemplateTokenBindings(templateId);

    const nextVersionNumber = template.currentVersion + 1;

    // Build immutable snapshot JSON
    const snapshot = {
      template: {
        id: template.id,
        name: template.name,
        description: template.description,
        category: template.category,
        version: nextVersionNumber,
      },
      tokens: tokenBindings.allTokens,
      pages: template.pages.map((p) => ({
        id: p.id,
        pageNumber: p.pageNumber,
        width: p.width,
        height: p.height,
        background: p.background,
        metadata: p.metadata,
        components: p.components.map((c) => ({
          id: c.id,
          type: c.type,
          name: c.name,
          position: c.position,
          dimensions: c.dimensions,
          properties: c.properties,
          dataBinding: c.dataBinding,
          assetId: c.assetId,
          asset: c.asset ? {
            id: c.asset.id,
            name: c.asset.name,
            secureUrl: c.asset.secureUrl,
          } : null,
          zIndex: c.zIndex,
        })),
      })),
      publishedAt: new Date().toISOString(),
      publishedBy: {
        id: user.userId,
        name: user.name,
        email: user.email,
      },
    };

    const [newVersion, updatedTemplate] = await prisma.$transaction([
      prisma.templateVersion.create({
        data: {
          templateId,
          versionNumber: nextVersionNumber,
          snapshot: JSON.parse(JSON.stringify(snapshot)),
          status: "PUBLISHED",
          createdById: user.userId,
        },
      }),
      prisma.template.update({
        where: { id: templateId },
        data: {
          status: "PUBLISHED",
          currentVersion: nextVersionNumber,
          updatedAt: new Date(),
        },
      }),
    ]);

    await createAuditLog({
      userId: user.userId,
      action: "PUBLISH_TEMPLATE",
      entityType: "Template",
      entityId: templateId,
      metadata: { versionNumber: nextVersionNumber },
    });

    invalidateCacheTags(CACHE_TAGS.TEMPLATES, CACHE_TAGS.TOKENS);

    return NextResponse.json({
      success: true,
      version: newVersion,
      template: updatedTemplate,
    });
  } catch (error: any) {
    console.error("POST /api/admin/templates/[id]/publish error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to publish template" }, { status });
  }
}
