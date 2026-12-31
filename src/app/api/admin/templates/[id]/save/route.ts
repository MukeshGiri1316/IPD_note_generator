import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { z } from "zod";
import { TemplateComponentSchema } from "@/lib/validation/template-builder";
import { syncTemplateTokenBindings } from "@/lib/tokens/token-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

const FullDraftSaveSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  placeholders: z.any().optional(),
  pages: z.array(
    z.object({
      id: z.string().nullable().optional(),
      templateId: z.string().nullable().optional(),
      pageNumber: z.number().int().positive(),
      width: z.number().positive().default(210),
      height: z.number().positive().default(297),
      background: z.string().nullable().optional().default("#ffffff"),
      metadata: z.any().nullable().optional(),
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

    // Prepare sanitized JSON payloads before starting the transaction
    const preparedPlaceholders =
      validated.placeholders !== undefined
        ? validated.placeholders
          ? JSON.parse(JSON.stringify(validated.placeholders))
          : null
        : undefined;

    const preparedPages = validated.pages.map((p) => ({
      id: p.id && p.id.startsWith("cm") ? p.id : undefined,
      templateId,
      pageNumber: p.pageNumber,
      width: p.width,
      height: p.height,
      background: p.background,
      metadata: p.metadata ? JSON.parse(JSON.stringify(p.metadata)) : undefined,
      components: (p.components || []).map((comp, idx) => ({
        type: comp.type,
        name: comp.name || null,
        position: JSON.parse(JSON.stringify(comp.position)),
        dimensions: JSON.parse(JSON.stringify(comp.dimensions)),
        properties: JSON.parse(JSON.stringify(comp.properties)),
        dataBinding: comp.dataBinding
          ? JSON.parse(JSON.stringify(comp.dataBinding))
          : undefined,
        assetId: comp.assetId || null,
        zIndex: comp.zIndex ?? idx,
      })),
    }));

    await prisma.$transaction(
      async (tx) => {
        // 1. Update template basic metadata
        await tx.template.update({
          where: { id: templateId },
          data: {
            ...(validated.name && { name: validated.name }),
            ...(validated.description !== undefined && {
              description: validated.description,
            }),
            ...(validated.category && { category: validated.category }),
            ...(preparedPlaceholders !== undefined && {
              placeholders: preparedPlaceholders,
            }),
            updatedAt: new Date(),
          },
        });

        // 2. Clear old pages & components, and replace with incoming clean pages & components
        await tx.templatePage.deleteMany({
          where: { templateId },
        });

        for (const p of preparedPages) {
          await tx.templatePage.create({
            data: {
              id: p.id,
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
      },
      {
        maxWait: 15000,
        timeout: 60000,
      }
    );

    // Sync TemplateTokenBinding records with all bound/referenced tokens in pages
    await syncTemplateTokenBindings(templateId, validated.pages);

    invalidateCacheTags(CACHE_TAGS.TEMPLATES, CACHE_TAGS.TOKENS);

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
    const isZod = error instanceof z.ZodError;
    const status = isZod ? 400 : error.statusCode || 500;
    const message = isZod
      ? error.issues.map((i: any) => `${i.path.join(".")}: ${i.message}`).join(", ")
      : error.message || "Failed to save template draft";
    return NextResponse.json({ error: message }, { status });
  }
}
