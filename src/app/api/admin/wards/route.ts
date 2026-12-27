import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { WardSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const locationId = searchParams.get("locationId") || undefined;

    const wards = await prisma.ward.findMany({
      where: {
        ...(locationId && { locationId }),
      },
      include: {
        location: { select: { id: true, name: true, floor: true, building: true } },
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { beds: true, admissions: true } },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ wards });
  } catch (error: any) {
    console.error("GET /api/admin/wards error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load wards" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();
    const parsed = WardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ward data" },
        { status: 400 }
      );
    }

    const location = await prisma.wardLocation.findUnique({
      where: { id: parsed.data.locationId },
    });
    if (!location) {
      return NextResponse.json({ error: "Selected ward location not found" }, { status: 404 });
    }

    const duplicate = await prisma.ward.findFirst({
      where: {
        locationId: parsed.data.locationId,
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Ward "${parsed.data.name}" already exists in ${location.name}` },
        { status: 409 }
      );
    }

    const ward = await prisma.ward.create({
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        wardType: parsed.data.wardType || "GENERAL",
        locationId: parsed.data.locationId,
        departmentId: parsed.data.departmentId || null,
        isActive: parsed.data.isActive ?? true,
      },
      include: {
        location: { select: { id: true, name: true, floor: true, building: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_WARD",
      entityType: "Ward",
      entityId: ward.id,
      metadata: { name: ward.name, locationId: ward.locationId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true, ward }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/wards error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to create ward" }, { status });
  }
}
