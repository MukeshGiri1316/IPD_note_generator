import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { FontCategory } from "@prisma/client";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();

    const data: {
      name?: string;
      category?: FontCategory;
      isActive?: boolean;
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (body.category === "HANDWRITING" || body.category === "SYSTEMATIC") {
      data.category = body.category;
    }
    if (typeof body.isActive === "boolean") {
      data.isActive = body.isActive;
    }

    const updated = await prisma.customFont.update({
      where: { id },
      data,
    });

    invalidateCacheTags(CACHE_TAGS.FONTS);

    return NextResponse.json({ success: true, font: updated });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { error: error?.message || "Failed to update font" },
      { status }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { id } = await params;
    await prisma.customFont.delete({ where: { id } });
    invalidateCacheTags(CACHE_TAGS.FONTS);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { error: error?.message || "Failed to delete font" },
      { status }
    );
  }
}
