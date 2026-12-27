import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DepartmentSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const parsed = DepartmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid department data" },
        { status: 400 }
      );
    }

    const existing = await prisma.department.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    const duplicate = await prisma.department.findFirst({
      where: {
        id: { not: id },
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Another department named "${parsed.data.name}" already exists` },
        { status: 409 }
      );
    }

    const department = await prisma.department.update({
      where: { id },
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        description: parsed.data.description || null,
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_DEPARTMENT",
      entityType: "Department",
      entityId: department.id,
      metadata: { name: department.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DEPARTMENTS);

    return NextResponse.json({ success: true, department });
  } catch (error: any) {
    console.error("PUT /api/admin/departments/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to update department" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.department.findUnique({
      where: { id },
      include: {
        _count: {
          select: { doctors: true, diagnoses: true, admissions: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    if (existing._count.doctors > 0 || existing._count.diagnoses > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete department "${existing.name}": it has ${existing._count.doctors} doctor(s) and ${existing._count.diagnoses} diagnosis record(s) linked. Reassign or remove them first.`,
        },
        { status: 409 }
      );
    }

    await prisma.department.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_DEPARTMENT",
      entityType: "Department",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DEPARTMENTS);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/departments/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete department" }, { status });
  }
}
