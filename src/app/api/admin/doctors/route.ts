import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { ConsultantDoctorSchema } from "@/lib/validation/master-data";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

const MAX_SIGNATURE_SIZE = 3 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

async function parseDoctorPayload(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    const signatureFile = fd.get("signatureFile") as File | null;
    let signatureUrl = (fd.get("signatureUrl") as string) || null;

    if (signatureFile && signatureFile.size > 0) {
      if (!ALLOWED_MIME_TYPES.includes(signatureFile.type)) {
        throw new Error(`Unsupported signature file type: ${signatureFile.type}. Allowed: PNG, JPG, WebP, SVG`);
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
      signatureUrl,
      isActive: fd.get("isActive") !== null ? String(fd.get("isActive")) !== "false" : true,
    };
  }

  return request.json();
}

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get("departmentId") || undefined;

    const doctors = await prisma.consultantDoctor.findMany({
      where: {
        ...(departmentId && { departmentId }),
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
        _count: { select: { admissions: true } },
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });

    return NextResponse.json({ doctors });
  } catch (error: any) {
    console.error("GET /api/admin/doctors error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 500;
    return NextResponse.json({ error: error.message || "Failed to load consultant doctors" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const raw = await parseDoctorPayload(request);
    const parsed = ConsultantDoctorSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid doctor details" },
        { status: 400 }
      );
    }

    const dept = await prisma.department.findUnique({
      where: { id: parsed.data.departmentId },
    });
    if (!dept) {
      return NextResponse.json({ error: "Selected department not found" }, { status: 404 });
    }

    const doctor = await prisma.consultantDoctor.create({
      data: {
        name: parsed.data.name,
        qualification: parsed.data.qualification || null,
        designation: parsed.data.designation || null,
        registrationNumber: parsed.data.registrationNumber || null,
        phone: parsed.data.phone || null,
        departmentId: parsed.data.departmentId,
        signatureUrl: parsed.data.signatureUrl || null,
        isActive: parsed.data.isActive ?? true,
      },
      include: {
        department: { select: { id: true, name: true, code: true } },
      },
    });

    await createAuditLog({
      userId: user.userId,
      action: "CREATE_CONSULTANT_DOCTOR",
      entityType: "ConsultantDoctor",
      entityId: doctor.id,
      metadata: { name: doctor.name, departmentId: doctor.departmentId },
    });

    invalidateCacheTags(CACHE_TAGS.MASTER_DATA, CACHE_TAGS.DOCTORS);

    return NextResponse.json({ success: true, doctor }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/doctors error:", error);
    const status = error.message === "Unauthorized" ? 401 : error.message === "Forbidden" ? 403 : 400;
    return NextResponse.json({ error: error.message || "Failed to add consultant doctor" }, { status });
  }
}
