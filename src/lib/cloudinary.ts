import { v2 as cloudinary } from "cloudinary";

/**
 * Configure Cloudinary with environment variables.
 */
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

const isConfigured = Boolean(cloudName && apiKey && apiSecret);

if (isConfigured) {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export interface CloudinaryUploadResult {
  publicId: string;
  secureUrl: string;
  format: string;
  fileSize: number;
  width?: number;
  height?: number;
  resourceType: string;
}

/**
 * Upload an image buffer or base64 string to Cloudinary.
 * If Cloudinary credentials are not set, falls back to a safe data URL for local dev.
 */
export async function uploadToCloudinary(
  fileBuffer: Buffer,
  options: {
    folder?: string;
    filename?: string;
    tags?: string[];
  } = {}
): Promise<CloudinaryUploadResult> {
  const folder = options.folder || "ipd-notes/common/";

  if (!isConfigured) {
    console.warn(
      "Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) not set. Using local base64 fallback."
    );
    const mimeType = "image/png";
    const base64 = fileBuffer.toString("base64");
    const safeId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    return {
      publicId: `${folder}${safeId}`,
      secureUrl: `data:${mimeType};base64,${base64}`,
      format: "png",
      fileSize: fileBuffer.length,
      resourceType: "image",
    };
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: options.filename,
        resource_type: "image",
        tags: options.tags || ["ipd-notes", "template-builder"],
      },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload failed"));
        }
        resolve({
          publicId: result.public_id,
          secureUrl: result.secure_url,
          format: result.format,
          fileSize: result.bytes,
          width: result.width,
          height: result.height,
          resourceType: result.resource_type,
        });
      }
    );

    uploadStream.end(fileBuffer);
  });
}

/**
 * Delete an image from Cloudinary by its public ID.
 */
export async function deleteFromCloudinary(publicId: string): Promise<boolean> {
  if (!isConfigured || publicId.startsWith("local_") || publicId.includes("local_")) {
    return true;
  }

  try {
    const res = await cloudinary.uploader.destroy(publicId, {
      invalidate: true,
    });
    return res.result === "ok";
  } catch (err) {
    console.error("Cloudinary delete error:", err);
    return false;
  }
}
