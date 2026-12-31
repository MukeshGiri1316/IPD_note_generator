import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AdmissionUpdateSchema } from "@/lib/validation/admission";
import { requireSession } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";
import {
  ADMISSION_FULL_INCLUDE,
  formatConsultantDisplayName,
} from "@/lib/hospital/admission-context";
import { AdmissionStatus, Prisma } from "@prisma/client";

async function resolveAdmissionId(
  request: NextRequest,
  context?: { params?: Promise<{ admissionId: string }> | { admissionId: string } }
): Promise<string> {
  if (context?.params) {
    try {
      const resolved = await context.params;
      if (resolved && typeof resolved === "object" && "admissionId" in resolved) {
        if (resolved.admissionId) return resolved.admissionId;
      }
    } catch {
      // Fall through to URL extraction
    }
  }

  // Extract from URL path: /api/admissions/[admissionId]
  const segments = request.nextUrl.pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (last && last !== "admissions") {
    return last;
  }

  return "";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ admissionId: string }> }
) {
  try {
    try {
      await requireSession();
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { admissionId } = await params;

    if (!admissionId) {
      return NextResponse.json({ error: "admissionId is required" }, { status: 400 });
    }

    const admission = await prisma.admission.findUnique({
      where: { id: admissionId },
      include: {
        ...ADMISSION_FULL_INCLUDE,
        documents: {
          orderBy: { createdAt: "desc" },
          include: {
            template: {
              select: { name: true, slug: true },
            },
            createdBy: {
              select: { name: true, email: true },
            },
            approvedBy: {
              select: { name: true, email: true },
            },
          },
        },
      },
    });

    if (!admission) {
      return NextResponse.json({ error: "Admission not found" }, { status: 404 });
    }

    return NextResponse.json({ admission });
  } catch (error) {
    console.error("GET /api/admissions/[admissionId] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch admission" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ admissionId: string }> }
) {
  try {
    let session;
    try {
      session = await requireSession();
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { admissionId } = await params;
    if (!admissionId) {
      return NextResponse.json({ error: "admissionId is required" }, { status: 400 });
    }

    const body = await request.json();

    const parsed = AdmissionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const existing = await prisma.admission.findUnique({
      where: { id: admissionId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Admission not found" }, { status: 404 });
    }

    const data = parsed.data;

    if (data.ipdNumber && data.ipdNumber !== existing.ipdNumber) {
      const duplicateIpd = await prisma.admission.findUnique({
        where: { ipdNumber: data.ipdNumber },
      });
      if (duplicateIpd && duplicateIpd.id !== admissionId) {
        return NextResponse.json(
          { error: `Admission with IPD number "${data.ipdNumber}" already exists` },
          { status: 409 }
        );
      }
    }

    const resolvedDoctor = data.consultantId
      ? await prisma.consultantDoctor.findUnique({ where: { id: data.consultantId } })
      : null;
    const resolvedWard = data.wardId
      ? await prisma.ward.findUnique({ where: { id: data.wardId } })
      : null;
    const resolvedBed = data.bedId
      ? await prisma.bed.findUnique({ where: { id: data.bedId } })
      : null;

    const targetStatus = (data.status ?? existing.status) as AdmissionStatus;
    const targetBedId =
      data.bedId !== undefined ? data.bedId || null : existing.bedId;

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.admission.update({
        where: { id: admissionId },
        data: {
          ...(data.ipdNumber !== undefined && { ipdNumber: data.ipdNumber }),
          ...(data.admissionDate !== undefined && data.admissionDate && {
            admissionDate: new Date(data.admissionDate),
          }),
          ...(data.dischargeDate !== undefined && {
            dischargeDate: data.dischargeDate ? new Date(data.dischargeDate) : null,
          }),
          ...(data.primaryDiagnosis !== undefined && { primaryDiagnosis: data.primaryDiagnosis }),
          ...(data.secondaryDiagnosis !== undefined && { secondaryDiagnosis: data.secondaryDiagnosis }),
          ...(data.clinicalHistory !== undefined && { clinicalHistory: data.clinicalHistory }),
          ...(data.symptoms !== undefined && { symptoms: data.symptoms }),
          ...(data.examinationFindings !== undefined && { examinationFindings: data.examinationFindings }),
          ...(data.investigationDetails !== undefined && {
            investigationDetails: data.investigationDetails
              ? (data.investigationDetails as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          }),
          ...(data.treatmentDetails !== undefined && { treatmentDetails: data.treatmentDetails }),
          ...(data.departmentId !== undefined && { departmentId: data.departmentId || null }),
          ...(data.consultantId !== undefined && {
            consultantId: data.consultantId || null,
            consultantName:
              data.consultantName ??
              (resolvedDoctor ? formatConsultantDisplayName(resolvedDoctor) : null),
          }),
          ...(data.diagnosisId !== undefined && { diagnosisId: data.diagnosisId || null }),
          ...(data.wardId !== undefined && {
            wardId: data.wardId || null,
            wardName: data.wardName ?? resolvedWard?.name ?? null,
          }),
          ...(data.bedId !== undefined && {
            bedId: data.bedId || null,
            bedNumber: data.bedNumber ?? resolvedBed?.bedNumber ?? null,
          }),
          ...(data.status !== undefined && { status: data.status as AdmissionStatus }),
        },
      });

      // Release previous bed if bed changed or admission discharged
      if (
        existing.bedId &&
        (existing.bedId !== targetBedId || targetStatus === "DISCHARGED")
      ) {
        await tx.bed.update({
          where: { id: existing.bedId },
          data: { status: "AVAILABLE" },
        });
      }
      // Mark active bed as occupied when newly assigned or admission re-activated
      if (
        targetBedId &&
        targetStatus !== "DISCHARGED" &&
        (targetBedId !== existing.bedId || existing.status === "DISCHARGED")
      ) {
        await tx.bed.update({
          where: { id: targetBedId },
          data: { status: "OCCUPIED" },
        });
      }

      return next;
    });

    await createAuditLog({
      userId: session.userId,
      action: "ADMISSION_UPDATED",
      entityType: "Admission",
      entityId: admissionId,
      metadata: { status: updated.status, updatedFields: Object.keys(data) },
    });

    invalidateCacheTags(
      CACHE_TAGS.DASHBOARD,
      CACHE_TAGS.PATIENTS,
      CACHE_TAGS.MASTER_DATA,
      CACHE_TAGS.BEDS,
      CACHE_TAGS.DOCUMENTS
    );

    return NextResponse.json({ success: true, admission: updated });
  } catch (error) {
    console.error("PUT /api/admissions/[admissionId] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update admission" },
      { status: 500 }
    );
  }
}
