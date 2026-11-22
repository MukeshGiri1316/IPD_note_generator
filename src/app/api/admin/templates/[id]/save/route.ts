import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { TemplateComponentSchema } from "@/lib/validation/template-builder";

const FullDraftSaveSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  pages: z.array(
    z.object({
      id: z.string().optional(),
      pageNumber: z.number().int().positive(),
      width: z.number().positive().default(210),
      height: z.number().positive().default(297),
      background: z.string().optional().default("#ffffff"),
      metadata: z.record(z.string(), z.any()).optional(),
      components: z.array(TemplateComponentSchema).default([]),
    })
  ),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id: templateId } = await params;

    const existing = await prisma.template.findUnique({
      where: { id: templateId },
      include: { pages: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const body = await request.json();
    const validated = FullDraftSaveSchema.parse(body);

    await prisma.$transaction(async (tx) => {
      // 1. Update template basic metadata
      await tx.template.update({
        where: { id: templateId },
        data: {
          ...(validated.name && { name: validated.name }),
          ...(validated.description !== undefined && { description: validated.description }),
          ...(validated.category && { category: validated.category }),
          updatedAt: new Date(),
        },
      });

      // 2. Clear old pages & components, and replace with incoming clean pages & components
      await tx.templatePage.deleteMany({
        where: { templateId },
      });

      for (const p of validated.pages) {
        const createdPage = await tx.templatePage.create({
          data: {
            id: p.id && p.id.startsWith("cm") ? p.id : undefined,
            templateId,
            pageNumber: p.pageNumber,
            width: p.width,
            height: p.height,
            background: p.background,
            metadata: p.metadata ? JSON.parse(JSON.stringify(p.metadata)) : undefined,
          },
        });

        if (p.components && p.components.length > 0) {
          await tx.templateComponent.createMany({
            data: p.components.map((comp, idx) => ({
              pageId: createdPage.id,
              type: comp.type,
              name: comp.name || null,
              position: JSON.parse(JSON.stringify(comp.position)),
              dimensions: JSON.parse(JSON.stringify(comp.dimensions)),
              properties: JSON.parse(JSON.stringify(comp.properties)),
              dataBinding: comp.dataBinding ? JSON.parse(JSON.stringify(comp.dataBinding)) : undefined,
              assetId: comp.assetId || null,
              zIndex: comp.zIndex ?? idx,
            })),
          });
        }
      }
    });

    // Return the fresh template state
    const updated = await prisma.template.findUnique({
      where: { id: templateId },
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
      },
    });

    return NextResponse.json({ success: true, template: updated });
  } catch (error: any) {
    console.error("POST /api/admin/templates/[id]/save error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to save template draft" }, { status });
  }
}
