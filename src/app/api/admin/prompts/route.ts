import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import {
  BasePromptUpdateSchema,
  TemplatePromptUpsertSchema,
} from "@/lib/validation/template-builder";
import {
  assembleGenerationPrompts,
  ensureBasePromptConfig,
  getTemplatePrompt,
  resetBasePromptConfig,
  updateBasePromptConfig,
  upsertTemplatePrompt,
} from "@/lib/ai/prompt-service";
import { getTemplateTokenBindings } from "@/lib/tokens/token-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const templateId = searchParams.get("templateId");
    const preview = searchParams.get("preview") === "true";

    const baseConfig = await ensureBasePromptConfig();

    if (!templateId) {
      return NextResponse.json({ baseConfig });
    }

    const [templatePrompt, bindings] = await Promise.all([
      getTemplatePrompt(templateId),
      getTemplateTokenBindings(templateId),
    ]);

    let assembledPreview: { systemPrompt: string; userPrompt: string } | null = null;
    if (preview) {
      const assembled = await assembleGenerationPrompts({ templateId });
      assembledPreview = {
        systemPrompt: assembled.systemPrompt,
        userPrompt: assembled.userPrompt,
      };
    }

    return NextResponse.json({
      baseConfig,
      templatePrompt,
      boundTokens: bindings,
      assembledPreview,
    });
  } catch (error: any) {
    console.error("GET /api/admin/prompts error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to load prompt config" }, { status });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();

    if (body.target === "base") {
      if (body.reset === true) {
        const baseConfig = await resetBasePromptConfig(user.userId);
        invalidateCacheTags(CACHE_TAGS.PROMPTS);
        return NextResponse.json({ success: true, baseConfig });
      }
      const validated = BasePromptUpdateSchema.parse(body);
      const baseConfig = await updateBasePromptConfig(validated, user.userId);

      await createAuditLog({
        userId: user.userId,
        action: "UPDATE_BASE_AI_PROMPT",
        entityType: "AiPromptConfig",
        entityId: baseConfig.id,
      });

      invalidateCacheTags(CACHE_TAGS.PROMPTS);

      return NextResponse.json({ success: true, baseConfig });
    }

    if (body.target === "template") {
      const validated = TemplatePromptUpsertSchema.parse(body);
      const templatePrompt = await upsertTemplatePrompt(validated, user.userId);

      await createAuditLog({
        userId: user.userId,
        action: "UPSERT_TEMPLATE_AI_PROMPT",
        entityType: "TemplatePrompt",
        entityId: validated.templateId,
      });

      invalidateCacheTags(CACHE_TAGS.PROMPTS);

      return NextResponse.json({ success: true, templatePrompt });
    }

    return NextResponse.json({ error: "Invalid prompt update target" }, { status: 400 });
  } catch (error: any) {
    console.error("PUT /api/admin/prompts error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to save prompt configuration" }, { status });
  }
}
