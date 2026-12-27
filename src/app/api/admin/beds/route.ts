import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { BedSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const wardId = searchParams.get("wardId") || undefined;

    const beds = await prisma.bed.findMany({
      where: {
        ...(wardId && { wardId }),
      },
      include: {
        ward: {
          select: {
            id: true,
            name: true,
            wardType: true,
            locationId: true,
            location: { select: { id: true, name: true } },
          },
        },
        _count: { select: { admissions: true } },
      },
      orderBy: [{ wardId: "asc" }, { bedNumber: "asc" }],
    });

    return NextResponse.json({ beds });
  } catch (error: any) {
    console.error("GET /api/admin/beds error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load beds" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();

    // Support optional batch creation: { wardId, bedNumbers: string[], bedType } or comma-separated bedNumber
    const wardId = String(body.wardId || "");
    if (!wardId) {
      return NextResponse.json({ error: "Ward is required" }, { status: 400 });
    }

    const ward = await prisma.ward.findUnique({ where: { id: wardId } });
    if (!ward) {
      return NextResponse.json({ error: "Selected ward not found" }, { status: 404 });
    }

    if (Array.isArray(body.bedNumbers) && body.bedNumbers.length > 0) {
      const cleaned: string[] = Array.from(
        new Set<string>(body.bedNumbers.map((b: unknown) => String(b || "").trim()).filter(Boolean))
      );
      if (cleaned.length === 0) {
        return NextResponse.json({ error: "At least one bed number is required" }, { status: 400 });
      }
      const bedType = body.bedType || "STANDARD";
      const result = await prisma.bed.createMany({
        data: cleaned.map((bedNumber) => ({
          bedNumber,
          wardId,
          bedType,
          status: "AVAILABLE",
          isActive: true,
        })),
        skipDuplicates: true,
      });

      await createAuditLog({
        userId: user.userId,
        action: "CREATE_BEDS_BATCH",
        entityType: "Bed",
        entityId: wardId,
        metadata: { wardId, count: result.count, bedNumbers: cleaned },
      });

      invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.BEDS, CACHE_TAGS.WARDS);

      return NextResponse.json({ success: true, count: result.count }, { status: 201 });
    }

    const parsed = BedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bed details" },
        { status: 400 }
      );
    }

    const duplicate = await prisma.bed.findFirst({
      where: {
        wardId: parsed.data.wardId,
        bedNumber: { equals: parsed.data.bedNumber, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Bed "${parsed.data.bedNumber}" already exists in ${ward.name}` },
        { status: 409 }
      );
    }

    const bed = await prisma.bed.create({
      data: {
        bedNumber: parsed.data.bedNumber,
        wardId: parsed.data.wardId,
        bedType: parsed.data.bedType || "STANDARD",
        status: parsed.data.status || "AVAILABLE",
        isActive: parsed.data.isActive ?? true,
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
      action: "CREATE_BED",
      entityType: "Bed",
      entityId: bed.id,
      metadata: { bedNumber: bed.bedNumber, wardId: bed.wardId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.BEDS, CACHE_TAGS.WARDS);

    return NextResponse.json({ success: true, bed }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/beds error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to create bed" }, { status });
  }
}
