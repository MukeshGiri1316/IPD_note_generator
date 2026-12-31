import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id: templateId, versionId } = await params;

    const version = await prisma.templateVersion.findFirst({
      where: { id: versionId, templateId },
    });

    if (!version) {
      return NextResponse.json({ error: "Version snapshot not found" }, { status: 404 });
    }

    const snapshot = version.snapshot as any;
    if (!snapshot || !Array.isArray(snapshot.pages)) {
      return NextResponse.json({ error: "Invalid snapshot data format" }, { status: 400 });
    }

    const preparedPages = snapshot.pages.map((p: any) => ({
      pageNumber: p.pageNumber,
      width: p.width || 210,
      height: p.height || 297,
      background: p.background || "#ffffff",
      metadata: p.metadata ? JSON.parse(JSON.stringify(p.metadata)) : undefined,
      components: Array.isArray(p.components)
        ? p.components.map((comp: any, idx: number) => ({
            type: comp.type,
            name: comp.name || null,
            position: comp.position,
            dimensions: comp.dimensions,
            properties: comp.properties,
            dataBinding: comp.dataBinding,
            assetId: comp.assetId || null,
            zIndex: comp.zIndex ?? idx,
          }))
        : [],
    }));

    await prisma.$transaction(
      async (tx) => {
        // Clear current pages & components
        await tx.templatePage.deleteMany({
          where: { templateId },
        });

        // Restore pages & components from snapshot
        for (const p of preparedPages) {
          await tx.templatePage.create({
            data: {
              templateId,
              pageNumber: p.pageNumber,
              width: p.width,
              height: p.height,
              background: p.background,
              metadata: p.metadata,
              ...(p.components.length > 0
                ? {
                    components: {
                      createMany: {
                        data: p.components,
                      },
                    },
                  }
                : {}),
            },
          });
        }

        // Mark template as DRAFT (editing draft of restored version)
        await tx.template.update({
          where: { id: templateId },
          data: {
            status: "DRAFT",
            updatedAt: new Date(),
          },
        });
      },
      {
        maxWait: 15000,
        timeout: 60000,
      }
    );

    await createAuditLog({
      userId: user.userId,
      action: "RESTORE_TEMPLATE_VERSION",
      entityType: "Template",
      entityId: templateId,
      metadata: { versionNumber: version.versionNumber },
    });

    const restored = await prisma.template.findUnique({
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

    return NextResponse.json({
      success: true,
      message: `Template restored from Version ${version.versionNumber}`,
      template: restored,
    });
  } catch (error: any) {
    console.error("POST /api/admin/templates/[id]/restore/[versionId] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to restore version" }, { status });
  }
}
