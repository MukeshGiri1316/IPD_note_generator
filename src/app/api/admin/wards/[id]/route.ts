import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { WardSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const parsed = WardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ward data" },
        { status: 400 }
      );
    }

    const existing = await prisma.ward.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Ward not found" }, { status: 404 });
    }

    const ward = await prisma.ward.update({
      where: { id },
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        wardType: parsed.data.wardType || "GENERAL",
        locationId: parsed.data.locationId,
        departmentId: parsed.data.departmentId || null,
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
      include: {
        location: { select: { id: true, name: true, floor: true, building: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_WARD",
      entityType: "Ward",
      entityId: ward.id,
      metadata: { name: ward.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS, CACHE_TAGS.BEDS);

    return NextResponse.json({ success: true, ward });
  } catch (error: any) {
    console.error("PUT /api/admin/wards/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to update ward" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.ward.findUnique({
      where: { id },
      include: { _count: { select: { beds: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ward not found" }, { status: 404 });
    }

    if (existing._count.beds > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete ward "${existing.name}": it still has ${existing._count.beds} bed(s) assigned.`,
        },
        { status: 409 }
      );
    }

    await prisma.ward.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_WARD",
      entityType: "Ward",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/wards/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete ward" }, { status });
  }
}
