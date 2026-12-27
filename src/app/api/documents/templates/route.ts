import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { ensureDefaultTemplates } from "@/lib/seed-template";
import { ensureBuiltInTokens, getTemplateTokenBindings } from "@/lib/tokens/token-service";
import { CACHE_TAGS } from "@/lib/cache/server-cache";

const getCachedSelectableTemplates = unstable_cache(
  async () => {
    await ensureDefaultTemplates();
    await ensureBuiltInTokens();

    const rawTemplates = await prisma.template.findMany({
      where: {
        OR: [
          { status: "PUBLISHED" },
          { slug: { in: ["discharge-summary", "doctor-initial-assessment"] } },
        ],
      },
      include: {
        pages: {
          select: { id: true },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
          select: { versionNumber: true },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    return Promise.all(
      rawTemplates.map(async (tpl) => {
        const isBuilderTemplate =
          tpl.pages.length > 0 || tpl.versions.length > 0;
        const bindings = isBuilderTemplate
          ? await getTemplateTokenBindings(tpl.id)
          : null;

        return {
          id: tpl.id,
          slug: tpl.slug,
          name: tpl.name,
          description: tpl.description,
          category: tpl.category,
          noteType: tpl.noteType,
          status: tpl.status,
          currentVersion: tpl.currentVersion || tpl.version,
          isBuilderTemplate,
          pageCount: tpl.pages.length,
          tokens: bindings
            ? {
                all: bindings.allTokens,
                ai: bindings.aiTokens,
                system: bindings.systemTokens,
              }
            : null,
        };
      })
    );
  },
  ["documents-selectable-templates-v1"],
  {
    tags: [CACHE_TAGS.TEMPLATES, CACHE_TAGS.TOKENS],
    revalidate: 120,
  }
);

/**
 * GET /api/documents/templates
 * Returns all selectable templates for IPD Note generation (both built-in legacy
 * templates and Admin-published Visual Builder templates along with bound tokens).
 */
export async function GET() {
  try {
    await requireSession();
    const templates = await getCachedSelectableTemplates();
    return NextResponse.json({ templates });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/documents/templates error:", error);
    return NextResponse.json(
      { error: "Failed to load available templates" },
      { status: 500 }
    );
  }
}
