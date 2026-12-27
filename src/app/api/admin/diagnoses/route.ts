import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { DiagnosisSchema } from "@/lib/validation/master-data";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get("departmentId") || undefined;
    const search = searchParams.get("search")?.trim();

    const diagnoses = await prisma.diagnosis.findMany({
      where: {
        ...(departmentId && { departmentId }),
        ...(search && {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { icdCode: { contains: search, mode: "insensitive" } },
          ],
        }),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { admissions: true } },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ diagnoses });
  } catch (error: any) {
    console.error("GET /api/admin/diagnoses error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load diagnoses" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await request.json();
    const parsed = DiagnosisSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid diagnosis data" },
        { status: 400 }
      );
    }

    const dept = await prisma.department.findUnique({
      where: { id: parsed.data.departmentId },
    });
    if (!dept) {
      return NextResponse.json({ error: "Selected department not found" }, { status: 404 });
    }

    const duplicate = await prisma.diagnosis.findFirst({
      where: {
        departmentId: parsed.data.departmentId,
        name: { equals: parsed.data.name, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `"${parsed.data.name}" already exists in ${dept.name}` },
        { status: 409 }
      );
    }

    const symptomsClean = Array.from(
      new Set((parsed.data.commonSymptoms || []).map((s) => s.trim()).filter(Boolean))
    );

    const diagnosis = await prisma.diagnosis.create({
      data: {
        name: parsed.data.name,
        icdCode: parsed.data.icdCode || null,
        departmentId: parsed.data.departmentId,
        commonSymptoms: symptomsClean.length > 0 ? (symptomsClean as Prisma.InputJsonValue) : Prisma.JsonNull,
        typicalFindings: parsed.data.typicalFindings || null,
        typicalTreatment: parsed.data.typicalTreatment || null,
        clinicalSummaryTemplate: parsed.data.clinicalSummaryTemplate || null,
        defaultSecondary: parsed.data.defaultSecondary || null,
        isActive: parsed.data.isActive ?? true,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_DIAGNOSIS",
      entityType: "Diagnosis",
      entityId: diagnosis.id,
      metadata: { name: diagnosis.name, departmentId: diagnosis.departmentId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DIAGNOSES);

    return NextResponse.json({ success: true, diagnosis }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/diagnoses error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to create diagnosis" }, { status });
  }
}
