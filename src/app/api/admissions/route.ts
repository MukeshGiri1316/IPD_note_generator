import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AdmissionCreateSchema } from "@/lib/validation/admission";
import { requireSession } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";
import { formatConsultantDisplayName } from "@/lib/hospital/admission-context";
import { Prisma } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    const body = await request.json();
    const parsed = AdmissionCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Verify patient exists
    const patient = await prisma.patient.findUnique({
      where: { id: data.patientId },
    });
    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    // Prevent admitting a patient who already has an active admission
    const activeAdmission = await prisma.admission.findFirst({
      where: { patientId: data.patientId, status: "ACTIVE" },
      select: { id: true, ipdNumber: true },
    });
    if (activeAdmission) {
      return NextResponse.json(
        {
          error: `Patient is already admitted under active IPD ${activeAdmission.ipdNumber}. Please discharge or update the existing admission first.`,
        },
        { status: 409 }
      );
    }

    // Check duplicate IPD number
    const existing = await prisma.admission.findUnique({
      where: { ipdNumber: data.ipdNumber },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Admission with IPD number "${data.ipdNumber}" already exists` },
        { status: 409 }
      );
    }

    const [resolvedDoctor, resolvedDiagnosis, resolvedWard, resolvedBed] = await Promise.all([
      data.consultantId
        ? prisma.consultantDoctor.findUnique({ where: { id: data.consultantId } })
        : Promise.resolve(null),
      data.diagnosisId
        ? prisma.diagnosis.findUnique({ where: { id: data.diagnosisId } })
        : Promise.resolve(null),
      data.wardId
        ? prisma.ward.findUnique({ where: { id: data.wardId } })
        : Promise.resolve(null),
      data.bedId
        ? prisma.bed.findUnique({ where: { id: data.bedId } })
        : Promise.resolve(null),
    ]);

    const effectiveDepartmentId =
      data.departmentId ||
      resolvedDiagnosis?.departmentId ||
      resolvedDoctor?.departmentId ||
      null;

    const consultantName =
      data.consultantName ||
      (resolvedDoctor ? formatConsultantDisplayName(resolvedDoctor) : null);
    const wardName = data.wardName || resolvedWard?.name || null;
    const bedNumber = data.bedNumber || resolvedBed?.bedNumber || null;

    const admission = await prisma.$transaction(async (tx) => {
      const created = await tx.admission.create({
        data: {
          patientId: data.patientId,
          ipdNumber: data.ipdNumber,
          admissionDate: new Date(data.admissionDate),
          dischargeDate: data.dischargeDate ? new Date(data.dischargeDate) : null,
          primaryDiagnosis: data.primaryDiagnosis || resolvedDiagnosis?.name || "",
          secondaryDiagnosis:
            data.secondaryDiagnosis || resolvedDiagnosis?.defaultSecondary || null,
          clinicalHistory: data.clinicalHistory || null,
          symptoms: data.symptoms || null,
          examinationFindings: data.examinationFindings || null,
          investigationDetails: data.investigationDetails
            ? (data.investigationDetails as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          treatmentDetails: data.treatmentDetails || null,
          departmentId: effectiveDepartmentId,
          consultantId: resolvedDoctor?.id || null,
          diagnosisId: resolvedDiagnosis?.id || null,
          wardId: resolvedWard?.id || resolvedBed?.wardId || null,
          bedId: resolvedBed?.id || null,
          consultantName,
          wardName,
          bedNumber,
        },
      });

      if (resolvedBed?.id) {
        await tx.bed.update({
          where: { id: resolvedBed.id },
          data: { status: "OCCUPIED" },
        });
      }

      return created;
    });

    await createAuditLog({
      userId: session.userId,
      action: "ADMISSION_CREATED",
      entityType: "Admission",
      entityId: admission.id,
      metadata: { ipdNumber: admission.ipdNumber, patientId: admission.patientId },
    });

    invalidateCacheTags(
      CACHE_TAGS.DASHBOARD,
      CACHE_TAGS.PATIENTS,
      CACHE_TAGS.MASTER_DATA,
      CACHE_TAGS.BEDS
    );

    return NextResponse.json({ success: true, admission }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/admissions error:", error);
    return NextResponse.json({ error: "Failed to create admission" }, { status: 500 });
  }
}
