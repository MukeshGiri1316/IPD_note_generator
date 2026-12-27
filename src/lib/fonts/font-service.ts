import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache/server-cache";
import {
  BUILT_IN_HANDWRITING_FONTS,
  BUILT_IN_SYSTEMATIC_FONTS,
} from "@/lib/template-builder/rich-text";
import * as fs from "fs";
import * as path from "path";

export interface CustomFontDTO {
  id: string;
  name: string;
  fontFamily: string;
  category: "HANDWRITING" | "SYSTEMATIC";
  fileFormat: string;
  fontData?: string | null;
  fontUrl?: string | null;
  isActive: boolean;
  createdAt?: string;
}

const getCachedCustomFontsQuery = unstable_cache(
  async (): Promise<CustomFontDTO[]> => {
    const rows = await prisma.customFont.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      fontFamily: r.fontFamily,
      category: r.category,
      fileFormat: r.fileFormat,
      fontData: r.fontData,
      fontUrl: r.fontUrl,
      isActive: r.isActive,
      createdAt: r.createdAt.toISOString(),
    }));
  },
  ["active-custom-fonts-v1"],
  {
    tags: [CACHE_TAGS.FONTS],
    revalidate: 600,
  }
);

export async function getActiveCustomFonts(): Promise<CustomFontDTO[]> {
  try {
    return await getCachedCustomFontsQuery();
  } catch {
    return [];
  }
}

export function buildFontCssValue(fontFamily: string, category: "HANDWRITING" | "SYSTEMATIC"): string {
  const clean = fontFamily.replace(/['"]/g, "").trim();
  return category === "HANDWRITING"
    ? `'${clean}', cursive, sans-serif`
    : `'${clean}', sans-serif`;
}

function loadLocalFontBase64(relativePath: string): string | null {
  try {
    const absolutePath = path.join(
      process.cwd(),
      relativePath.replace(/^[\\/]/, "")
    );
    const buffer = fs.readFileSync(absolutePath);
    return buffer.toString("base64");
  } catch {
    return null;
  }
}

function formatToCssFormat(fileFormat: string): string {
  const f = fileFormat.toLowerCase();
  if (f === "ttf") return "truetype";
  if (f === "otf") return "opentype";
  if (f === "woff") return "woff";
  return "woff2";
}

/**
 * Generates @font-face rules for all built-in handwriting fonts (embedded base64
 * for offline/Puppeteer PDF reliability) plus any active Admin-uploaded CustomFonts.
 */
export function buildEmbeddedFontsCss(customFonts: CustomFontDTO[] = []): string {
  const rules: string[] = [];

  for (const bf of BUILT_IN_HANDWRITING_FONTS) {
    if (!bf.file) continue;
    const b64 = loadLocalFontBase64(bf.file);
    if (!b64) continue;
    const cleanFamily = bf.value.split(",")[0].replace(/['"]/g, "").trim();
    rules.push(`
      @font-face {
        font-family: '${cleanFamily}';
        src: url(data:font/woff2;base64,${b64}) format('woff2');
        font-weight: 400;
        font-style: normal;
      }`);
  }

  for (const cf of customFonts) {
    if (!cf.isActive) continue;
    const cleanFamily = cf.fontFamily.replace(/['"]/g, "").trim();
    if (cf.fontData) {
      const cssFmt = formatToCssFormat(cf.fileFormat);
      rules.push(`
        @font-face {
          font-family: '${cleanFamily}';
          src: url(${cf.fontData}) format('${cssFmt}');
          font-weight: 100 900;
          font-style: normal;
        }`);
    } else if (cf.fontUrl) {
      if (cf.fileFormat === "css-url" || cf.fontUrl.includes("fonts.googleapis.com")) {
        rules.unshift(`@import url('${cf.fontUrl}');`);
      } else {
        const cssFmt = formatToCssFormat(cf.fileFormat);
        rules.push(`
          @font-face {
            font-family: '${cleanFamily}';
            src: url('${cf.fontUrl}') format('${cssFmt}');
            font-weight: 100 900;
            font-style: normal;
          }`);
      }
    }
  }

  return rules.join("\n");
}

export function getBuiltInFontList() {
  return {
    handwriting: BUILT_IN_HANDWRITING_FONTS,
    systematic: BUILT_IN_SYSTEMATIC_FONTS,
  };
}
