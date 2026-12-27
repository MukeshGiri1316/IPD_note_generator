import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { WardLocationSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET() {
  try {
    await requireRole("ADMIN");

    const locations = await prisma.wardLocation.findMany({
      include: {
        _count: {
          select: { wards: true },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ locations });
  } catch (error: any) {
    console.error("GET /api/admin/ward-locations error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load ward locations" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();
    const parsed = WardLocationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid ward location data" },
        { status: 400 }
      );
    }

    const existing = await prisma.wardLocation.findFirst({
      where: { name: { equals: parsed.data.name, mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Location "${parsed.data.name}" already exists` },
        { status: 409 }
      );
    }

    const location = await prisma.wardLocation.create({
      data: {
        name: parsed.data.name,
        floor: parsed.data.floor || null,
        building: parsed.data.building || null,
        description: parsed.data.description || null,
        isActive: parsed.data.isActive ?? true,
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_WARD_LOCATION",
      entityType: "WardLocation",
      entityId: location.id,
      metadata: { name: location.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true, location }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/ward-locations error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to create ward location" }, { status });
  }
}
