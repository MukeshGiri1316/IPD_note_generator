import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DiagnosisSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const body = await request.json();
    const parsed = DiagnosisSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid diagnosis data" },
        { status: 400 }
      );
    }

    const existing = await prisma.diagnosis.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Diagnosis not found" }, { status: 404 });
    }

    const symptomsClean = Array.from(
      new Set((parsed.data.commonSymptoms || []).map((s) => s.trim()).filter(Boolean))
    );

    const diagnosis = await prisma.diagnosis.update({
      where: { id },
      data: {
        name: parsed.data.name,
        icdCode: parsed.data.icdCode || null,
        departmentId: parsed.data.departmentId,
        commonSymptoms: symptomsClean.length > 0 ? (symptomsClean as Prisma.InputJsonValue) : Prisma.JsonNull,
        typicalFindings: parsed.data.typicalFindings || null,
        typicalTreatment: parsed.data.typicalTreatment || null,
        clinicalSummaryTemplate: parsed.data.clinicalSummaryTemplate || null,
        defaultSecondary: parsed.data.defaultSecondary || null,
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_DIAGNOSIS",
      entityType: "Diagnosis",
      entityId: diagnosis.id,
      metadata: { name: diagnosis.name, departmentId: diagnosis.departmentId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DIAGNOSES);

    return NextResponse.json({ success: true, diagnosis });
  } catch (error: any) {
    console.error("PUT /api/admin/diagnoses/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to update diagnosis" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.diagnosis.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Diagnosis not found" }, { status: 404 });
    }

    await prisma.diagnosis.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_DIAGNOSIS",
      entityType: "Diagnosis",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DIAGNOSES);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/diagnoses/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete diagnosis" }, { status });
  }
}
