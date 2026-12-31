import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { TemplateComponentSchema } from "@/lib/validation/template-builder";

const BatchComponentsSchema = z.object({
  components: z.array(TemplateComponentSchema),
});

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
    const { components } = BatchComponentsSchema.parse(body);

    const preparedComponents = components.map((comp, idx) => ({
      id: comp.id && comp.id.length > 10 ? comp.id : undefined,
      pageId,
      type: comp.type,
      name: comp.name || null,
      position: JSON.parse(JSON.stringify(comp.position)),
      dimensions: JSON.parse(JSON.stringify(comp.dimensions)),
      properties: JSON.parse(JSON.stringify(comp.properties)),
      dataBinding: comp.dataBinding ? JSON.parse(JSON.stringify(comp.dataBinding)) : undefined,
      assetId: comp.assetId || null,
      zIndex: comp.zIndex ?? idx,
    }));

    // Save in transaction: clean up removed components and upsert/create current
    await prisma.$transaction(
      async (tx) => {
        // Delete existing components for this page
        await tx.templateComponent.deleteMany({
          where: { pageId },
        });

        // Insert fresh batch
        if (preparedComponents.length > 0) {
          await tx.templateComponent.createMany({
            data: preparedComponents,
          });
        }

        await tx.template.update({
          where: { id: templateId },
          data: { updatedAt: new Date() },
        });
      },
      {
        maxWait: 15000,
        timeout: 45000,
      }
    );

    const savedComponents = await prisma.templateComponent.findMany({
      where: { pageId },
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
    });

    return NextResponse.json({ components: savedComponents });
  } catch (error: any) {
    console.error("PUT /api/admin/templates/[id]/pages/[pageId]/components error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to batch save components" }, { status });
  }
}
