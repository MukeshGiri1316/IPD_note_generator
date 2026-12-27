import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { ConsultantDoctorSchema } from "@/lib/validation/master-data";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

const MAX_SIGNATURE_SIZE = 3 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

async function parseDoctorUpdatePayload(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    const signatureFile = fd.get("signatureFile") as File | null;
    const clearSignature = fd.get("clearSignature") === "true";
    let signatureUrl = fd.has("signatureUrl") ? (fd.get("signatureUrl") as string) || null : undefined;

    if (clearSignature) {
      signatureUrl = null;
    } else if (signatureFile && signatureFile.size > 0) {
      if (!ALLOWED_MIME_TYPES.includes(signatureFile.type)) {
        throw new Error(`Unsupported signature file type: ${signatureFile.type}`);
      }
      if (signatureFile.size > MAX_SIGNATURE_SIZE) {
        throw new Error("Signature image must be smaller than 3MB");
      }
      const buf = Buffer.from(await signatureFile.arrayBuffer());
      if (process.env.CLOUDINARY_CLOUD_NAME) {
        const up = await uploadToCloudinary(buf, {
          folder: "ipd-notes/consultants/",
          filename: `sig_${Date.now()}`,
          tags: ["ipd-notes", "doctor-signature"],
        });
        signatureUrl = up.secureUrl;
      } else {
        signatureUrl = `data:${signatureFile.type};base64,${buf.toString("base64")}`;
      }
    }

    return {
      name: String(fd.get("name") || ""),
      qualification: fd.get("qualification") ? String(fd.get("qualification")) : null,
      designation: fd.get("designation") ? String(fd.get("designation")) : null,
      registrationNumber: fd.get("registrationNumber") ? String(fd.get("registrationNumber")) : null,
      phone: fd.get("phone") ? String(fd.get("phone")) : null,
      departmentId: String(fd.get("departmentId") || ""),
      ...(signatureUrl !== undefined && { signatureUrl }),
      isActive: fd.get("isActive") !== null ? String(fd.get("isActive")) !== "false" : true,
    };
  }

  return request.json();
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;
    const raw = await parseDoctorUpdatePayload(request);
    const parsed = ConsultantDoctorSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid doctor details" },
        { status: 400 }
      );
    }

    const existing = await prisma.consultantDoctor.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Consultant doctor not found" }, { status: 404 });
    }

    const doctor = await prisma.consultantDoctor.update({
      where: { id },
      data: {
        name: parsed.data.name,
        qualification: parsed.data.qualification || null,
        designation: parsed.data.designation || null,
        registrationNumber: parsed.data.registrationNumber || null,
        phone: parsed.data.phone || null,
        departmentId: parsed.data.departmentId,
        ...(parsed.data.signatureUrl !== undefined && {
          signatureUrl: parsed.data.signatureUrl || null,
        }),
        ...(parsed.data.isActive !== undefined && { isActive: parsed.data.isActive }),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "UPDATE_CONSULTANT_DOCTOR",
      entityType: "ConsultantDoctor",
      entityId: doctor.id,
      metadata: { name: doctor.name, departmentId: doctor.departmentId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DOCTORS);

    return NextResponse.json({ success: true, doctor });
  } catch (error: any) {
    console.error("PUT /api/admin/doctors/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 400;
    return NextResponse.json({ error: error.message || "Failed to update doctor" }, { status });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole("ADMIN");
    const { id } = await params;

    const existing = await prisma.consultantDoctor.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Consultant doctor not found" }, { status: 404 });
    }

    await prisma.consultantDoctor.delete({ where: { id } });

    await createAuditLog({
      userId: user.userId,
      action: "DELETE_CONSULTANT_DOCTOR",
      entityType: "ConsultantDoctor",
      entityId: id,
      metadata: { name: existing.name },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DOCTORS);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/admin/doctors/[id] error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to delete doctor" }, { status });
  }
}
