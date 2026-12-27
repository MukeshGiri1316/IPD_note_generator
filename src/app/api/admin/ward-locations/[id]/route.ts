import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { WardLocationSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const parsed = WardLocationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ward location data" },
        { status: 400 }
      );
    }

    const existing = await prisma.wardLocation.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Ward location not found" }, { status: 404 });
    }

    const duplicate = await prisma.wardLocation.findFirst({
      where: {
        id: { not: id },
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Location "${parsed.data.name}" already exists` },
        { status: 409 }
      );
    }

    const location = await prisma.wardLocation.update({
      where: { id },
      data: {
        name: parsed.data.name,
        floor: parsed.data.floor || null,
        building: parsed.data.building || null,
        description: parsed.data.description || null,
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_WARD_LOCATION",
      entityType: "WardLocation",
      entityId: location.id,
      metadata: { name: location.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true, location });
  } catch (error: any) {
    console.error("PUT /api/admin/ward-locations/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to update ward location" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.wardLocation.findUnique({
      where: { id },
      include: { _count: { select: { wards: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "Ward location not found" }, { status: 404 });
    }

    if (existing._count.wards > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete location "${existing.name}": ${existing._count.wards} ward(s) are currently assigned to it.`,
        },
        { status: 409 }
      );
    }

    await prisma.wardLocation.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_WARD_LOCATION",
      entityType: "WardLocation",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/ward-locations/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete ward location" }, { status });
  }
}
