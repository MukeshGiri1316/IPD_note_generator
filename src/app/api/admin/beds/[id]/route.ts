import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { BedSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const parsed = BedSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bed details" },
        { status: 400 }
      );
    }

    const existing = await prisma.bed.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Bed not found" }, { status: 404 });
    }

    const bed = await prisma.bed.update({
      where: { id },
      data: {
        bedNumber: parsed.data.bedNumber,
        wardId: parsed.data.wardId,
        bedType: parsed.data.bedType || "STANDARD",
        status: parsed.data.status || existing.status,
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
      include: {
        ward: {
          select: {
            id: true,
            name: true,
            locationId: true,
            location: { select: { id: true, name: true } },
          },
        },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_BED",
      entityType: "Bed",
      entityId: bed.id,
      metadata: { bedNumber: bed.bedNumber, wardId: bed.wardId, status: bed.status },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.BEDS, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true, bed });
  } catch (error: any) {
    console.error("PUT /api/admin/beds/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to update bed" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.bed.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Bed not found" }, { status: 404 });
    }

    await prisma.bed.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_BED",
      entityType: "Bed",
      entityId: id,
      metadata: { bedNumber: existing.bedNumber },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.BEDS, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/beds/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete bed" }, { status });
  }
}
