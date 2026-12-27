import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DynamicTokenUpdateSchema } from "@/lib/validation/template-builder";
import {
  deleteDynamicToken,
  updateDynamicToken,
} from "@/lib/tokens/token-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const validated = DynamicTokenUpdateSchema.parse(body);

    const token = await updateDynamicToken(id, validated);

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_DYNAMIC_TOKEN",
      entityType: "DynamicToken",
      entityId: id,
      metadata: { key: token.key, sourceType: token.sourceType },
    });

    invalidateCacheTags(CACHE_TAGS.TOKENS, CACHE_TAGS.TEMPLATES);

    return NextResponse.json({ success: true, token });
  } catch (error: any) {
    console.error("PUT /api/admin/tokens/[id] error:", error);
    const status = error.name === "ZodError" ? 400 : error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to update dynamic token" }, { status });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const result = await deleteDynamicToken(id);

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_DYNAMIC_TOKEN",
      entityType: "DynamicToken",
      entityId: id,
      metadata: result,
    });

    invalidateCacheTags(CACHE_TAGS.TOKENS, CACHE_TAGS.TEMPLATES);

    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    console.error("DELETE /api/admin/tokens/[id] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to delete dynamic token" }, { status });
  }
}
