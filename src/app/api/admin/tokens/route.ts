import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DynamicTokenCreateSchema } from "@/lib/validation/template-builder";
import {
  bindTokenToTemplate,
  createDynamicToken,
  listDynamicTokens,
  listDynamicTokensPaginated,
  unbindTokenFromTemplate,
} from "@/lib/tokens/token-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const { searchParams } = new URL(request.url);
    const templateId = searchParams.get("templateId") || undefined;
    const includeGlobal = searchParams.get("includeGlobal") !== "false";
    const sourceType = searchParams.get("sourceType") as "SYSTEM" | "AI" | null;
    const category = searchParams.get("category") || undefined;
    const search = searchParams.get("search") || undefined;
    const scope = searchParams.get("scope") as "all" | "global" | "template" | null;
    const returnAll = searchParams.get("all") === "true";

    const filterArgs = {
      templateId,
      includeGlobal,
      sourceType: sourceType === "SYSTEM" || sourceType === "AI" ? sourceType : undefined,
      category,
      search,
      scope: scope || undefined,
    };

    if (returnAll) {
      const tokens = await listDynamicTokens(filterArgs);
      return NextResponse.json({
        tokens,
        pagination: {
          total: tokens.length,
          page: 1,
          limit: tokens.length || 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });
    }

    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15));

    const result = await listDynamicTokensPaginated({
      ...filterArgs,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("GET /api/admin/tokens error:", error);
    const status = error.statusCode || (error.message?.includes("Forbidden") ? 403 : 500);
    return NextResponse.json({ error: error.message || "Failed to load dynamic tokens" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();

    // Support explicit template binding/unbinding action via action flag
    if (body.action === "bind" && body.templateId && body.tokenId) {
      const binding = await bindTokenToTemplate(body.templateId, body.tokenId, {
        isRequired: body.isRequired,
        overrideWordLimit: body.overrideWordLimit,
        customInstruction: body.customInstruction,
      });
      invalidateCacheTags(CACHE_TAGS.TOKENS, CACHE_TAGS.TEMPLATES);
      return NextResponse.json({ success: true, binding });
    }

    if (body.action === "unbind" && body.templateId && body.tokenId) {
      await unbindTokenFromTemplate(body.templateId, body.tokenId);
      invalidateCacheTags(CACHE_TAGS.TOKENS, CACHE_TAGS.TEMPLATES);
      return NextResponse.json({ success: true });
    }

    const validated = DynamicTokenCreateSchema.parse(body);
    const token = await createDynamicToken(validated, user.userId);

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_DYNAMIC_TOKEN",
      entityType: "DynamicToken",
      entityId: token.id,
      metadata: {
        key: token.key,
        sourceType: token.sourceType,
        isGlobal: token.isGlobal,
        templateId: token.templateId,
      },
    });

    invalidateCacheTags(CACHE_TAGS.TOKENS, CACHE_TAGS.TEMPLATES);

    return NextResponse.json({ success: true, token }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/tokens error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to create dynamic token" }, { status });
  }
}
