import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DepartmentSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET() {
  try {
    await requireRole("ADMIN");

    const departments = await prisma.department.findMany({
      include: {
        _count: {
          select: {
            doctors: true,
            diagnoses: true,
            wards: true,
            admissions: true,
          },
        },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ departments });
  } catch (error: any) {
    console.error("GET /api/admin/departments error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load departments" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();
    const parsed = DepartmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid department data" },
        { status: 400 }
      );
    }

    const existing = await prisma.department.findFirst({
      where: { name: { equals: parsed.data.name, mode: "insensitive" } },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Department "${parsed.data.name}" already exists` },
        { status: 409 }
      );
    }

    const department = await prisma.department.create({
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        description: parsed.data.description || null,
        isActive: parsed.data.isActive ?? true,
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_DEPARTMENT",
      entityType: "Department",
      entityId: department.id,
      metadata: { name: department.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DEPARTMENTS);

    return NextResponse.json({ success: true, department }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/departments error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to create department" }, { status });
  }
}
