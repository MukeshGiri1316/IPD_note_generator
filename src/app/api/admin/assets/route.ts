import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { uploadToCloudinary } from "@/lib/cloudinary";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

export async function GET(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const folder = searchParams.get("folder");
    const search = searchParams.get("search");

    const where: Record<string, unknown> = {};
    if (category) where.category = category;
    if (folder) where.folder = folder;
    if (search) {
      where.name = { contains: search, mode: "insensitive" };
    }

    const assets = await prisma.templateAsset.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { components: true },
        },
      },
    });

    return NextResponse.json({ assets });
  } catch (error: any) {
    console.error("GET /api/admin/assets error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to fetch assets" }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole("ADMIN");

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const name = (formData.get("name") as string) || file?.name || "Uploaded Image";
    const category = (formData.get("category") as string) || "common";
    const folder = (formData.get("folder") as string) || `ipd-notes/${category}/`;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: `Unsupported file type: ${file.type}. Allowed: JPEG, PNG, WebP, SVG` },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File size exceeds 5MB limit (${(file.size / 1024 / 1024).toFixed(1)}MB)` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    const uploadResult = await uploadToCloudinary(buffer, {
      folder,
      filename: `${Date.now()}_${name.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    });

    const asset = await prisma.templateAsset.create({
      data: {
        name,
        category,
        folder,
        cloudinaryPublicId: uploadResult.publicId,
        secureUrl: uploadResult.secureUrl,
        resourceType: uploadResult.resourceType,
        format: uploadResult.format,
        fileSize: uploadResult.fileSize || file.size,
        metadata: {
          width: uploadResult.width,
          height: uploadResult.height,
          originalFilename: file.name,
        },
      },
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/assets error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to upload asset" }, { status });
  }
}
