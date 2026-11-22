import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { uploadToCloudinary, deleteFromCloudinary } from "@/lib/cloudinary";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/svg+xml"];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ assetId: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { assetId } = await params;

    const existing = await prisma.templateAsset.findUnique({
      where: { id: assetId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const name = formData.get("name") as string | null;

    if (!file && !name) {
      return NextResponse.json({ error: "No changes provided" }, { status: 400 });
    }

    let updateData: Record<string, any> = {};

    if (name) {
      updateData.name = name;
    }

    let oldPublicId = existing.cloudinaryPublicId;

    if (file) {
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

      // 1. Upload new image first
      const uploadResult = await uploadToCloudinary(buffer, {
        folder: existing.folder,
        filename: `${Date.now()}_${(name || existing.name).replace(/[^a-zA-Z0-9_-]/g, "_")}`,
      });

      updateData = {
        ...updateData,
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
      };
    }

    // 2. Update existing asset record while preserving its database ID
    const updated = await prisma.templateAsset.update({
      where: { id: assetId },
      data: updateData,
    });

    // 3. Delete old Cloudinary image only after database update succeeds
    if (file && oldPublicId && oldPublicId !== updated.cloudinaryPublicId) {
      await deleteFromCloudinary(oldPublicId).catch((err) => {
        console.warn("Failed to delete old Cloudinary image:", err);
      });
    }

    return NextResponse.json({ asset: updated });
  } catch (error: any) {
    console.error("PUT /api/admin/assets/[assetId] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to update asset" }, { status });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ assetId: string }> }
) {
  try {
    await requireRole("ADMIN");
    const { assetId } = await params;

    const existing = await prisma.templateAsset.findUnique({
      where: { id: assetId },
      include: {
        _count: {
          select: { components: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    // Check whether an image is being used by any template
    if (existing._count.components > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete asset: it is in use by ${existing._count.components} template component(s). Please remove it from templates first.`,
        },
        { status: 400 }
      );
    }

    // Delete the Cloudinary resource and database record safely
    await deleteFromCloudinary(existing.cloudinaryPublicId).catch((err) => {
      console.warn("Failed to delete from Cloudinary:", err);
    });

    await prisma.templateAsset.delete({
      where: { id: assetId },
    });

    return NextResponse.json({ message: "Asset deleted successfully" });
  } catch (error: any) {
    console.error("DELETE /api/admin/assets/[assetId] error:", error);
    const status = error.statusCode || 500;
    return NextResponse.json({ error: error.message || "Failed to delete asset" }, { status });
  }
}
