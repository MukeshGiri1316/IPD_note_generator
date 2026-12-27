import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { getBuiltInFontList } from "@/lib/fonts/font-service";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";
import { FontCategory } from "@prisma/client";

const ALLOWED_FONT_EXTENSIONS = ["woff2", "woff", "ttf", "otf"];
const MAX_FONT_BYTES = 4 * 1024 * 1024; // 4 MB

function sanitizeFamilyName(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 60);
}

function getMimeTypeForExt(ext: string): string {
  if (ext === "ttf") return "font/ttf";
  if (ext === "otf") return "font/otf";
  if (ext === "woff") return "font/woff";
  return "font/woff2";
}

export async function GET() {
  try {
    await requireRole("ADMIN");
    const fonts = await prisma.customFont.findMany({
      orderBy: [{ createdAt: "desc" }],
    });

    return NextResponse.json({
      builtIn: getBuiltInFontList(),
      customFonts: fonts.map((f) => ({
        id: f.id,
        name: f.name,
        fontFamily: f.fontFamily,
        category: f.category,
        fileFormat: f.fileFormat,
        fontData: f.fontData,
        fontUrl: f.fontUrl,
        isActive: f.isActive,
        createdAt: f.createdAt.toISOString(),
      })),
    });
  } catch (error: any) {
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { error: error?.message || "Failed to list fonts" },
      { status }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole("ADMIN");
    const contentType = request.headers.get("content-type") || "";

    let name = "";
    let fontFamily = "";
    let category: FontCategory = "HANDWRITING";
    let fileFormat = "woff2";
    let fontData: string | null = null;
    let fontUrl: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      name = String(formData.get("name") || "").trim();
      const rawFamily = String(formData.get("fontFamily") || name).trim();
      fontFamily = sanitizeFamilyName(rawFamily);
      const rawCategory = String(formData.get("category") || "HANDWRITING").toUpperCase();
      category = rawCategory === "SYSTEMATIC" ? "SYSTEMATIC" : "HANDWRITING";

      const file = formData.get("file") as File | null;
      const urlInput = String(formData.get("fontUrl") || "").trim();

      if (file && file.size > 0) {
        if (file.size > MAX_FONT_BYTES) {
          return NextResponse.json(
            { error: "Font file must be under 4 MB" },
            { status: 400 }
          );
        }
        const ext = (file.name.split(".").pop() || "").toLowerCase();
        if (!ALLOWED_FONT_EXTENSIONS.includes(ext)) {
          return NextResponse.json(
            { error: "Unsupported font file. Upload .woff2, .woff, .ttf, or .otf" },
            { status: 400 }
          );
        }
        fileFormat = ext;
        const arrayBuf = await file.arrayBuffer();
        const b64 = Buffer.from(arrayBuf).toString("base64");
        fontData = `data:${getMimeTypeForExt(ext)};base64,${b64}`;
      } else if (urlInput) {
        fontUrl = urlInput;
        const lowerUrl = urlInput.toLowerCase();
        if (lowerUrl.endsWith(".ttf")) fileFormat = "ttf";
        else if (lowerUrl.endsWith(".otf")) fileFormat = "otf";
        else if (lowerUrl.endsWith(".woff")) fileFormat = "woff";
        else if (lowerUrl.endsWith(".woff2")) fileFormat = "woff2";
        else fileFormat = "css-url";
      } else {
        return NextResponse.json(
          { error: "Please upload a font file (.woff2/.ttf/.woff/.otf) or provide a font URL" },
          { status: 400 }
        );
      }
    } else {
      const body = await request.json();
      name = String(body.name || "").trim();
      fontFamily = sanitizeFamilyName(String(body.fontFamily || name));
      category =
        String(body.category || "").toUpperCase() === "SYSTEMATIC"
          ? "SYSTEMATIC"
          : "HANDWRITING";
      fontUrl = body.fontUrl ? String(body.fontUrl).trim() : null;
      fontData = body.fontData ? String(body.fontData).trim() : null;
      fileFormat = body.fileFormat ? String(body.fileFormat).trim() : "css-url";

      if (!fontUrl && !fontData) {
        return NextResponse.json(
          { error: "Either fontUrl or fontData is required" },
          { status: 400 }
        );
      }
    }

    if (!name || !fontFamily) {
      return NextResponse.json(
        { error: "Font name and font family are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.customFont.findUnique({
      where: { fontFamily },
    });
    if (existing) {
      return NextResponse.json(
        { error: `A font with CSS family "${fontFamily}" already exists` },
        { status: 409 }
      );
    }

    const created = await prisma.customFont.create({
      data: {
        name,
        fontFamily,
        category,
        fileFormat,
        fontData,
        fontUrl,
        isActive: true,
        createdById: session.userId,
      },
    });

    invalidateCacheTags(CACHE_TAGS.FONTS);

    return NextResponse.json({
      success: true,
      font: {
        id: created.id,
        name: created.name,
        fontFamily: created.fontFamily,
        category: created.category,
        fileFormat: created.fileFormat,
        fontData: created.fontData,
        fontUrl: created.fontUrl,
        isActive: created.isActive,
        createdAt: created.createdAt.toISOString(),
      },
    });
  } catch (error: any) {
    console.error("POST /api/admin/fonts error:", error);
    const status = error?.statusCode || 500;
    return NextResponse.json(
      { error: error?.message || "Failed to add custom font" },
      { status }
    );
  }
}
