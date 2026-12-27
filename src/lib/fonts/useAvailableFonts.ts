"use client";

import { useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  BUILT_IN_HANDWRITING_FONTS,
  BUILT_IN_SYSTEMATIC_FONTS,
  FontCatalogOption,
} from "@/lib/template-builder/rich-text";
import type { CustomFontDTO } from "@/lib/fonts/font-service";
import { QUERY_KEYS, useFontsQuery } from "@/lib/queries/useAppQueries";

function formatToCssFormat(fileFormat: string): string {
  const f = (fileFormat || "").toLowerCase();
  if (f === "ttf") return "truetype";
  if (f === "otf") return "opentype";
  if (f === "woff") return "woff";
  return "woff2";
}

function injectCustomFontStyles(customFonts: CustomFontDTO[]) {
  if (typeof document === "undefined") return;
  const styleId = "ipd-dynamic-custom-fonts";
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  const rules: string[] = [];
  for (const cf of customFonts) {
    if (!cf.isActive) continue;
    const cleanFamily = cf.fontFamily.replace(/['"]/g, "").trim();
    if (cf.fontData) {
      rules.push(
        `@font-face { font-family: '${cleanFamily}'; src: url(${cf.fontData}) format('${formatToCssFormat(
          cf.fileFormat
        )}'); font-weight: 100 900; font-style: normal; font-display: swap; }`
      );
    } else if (cf.fontUrl) {
      if (cf.fileFormat === "css-url" || cf.fontUrl.includes("fonts.googleapis.com")) {
        rules.unshift(`@import url('${cf.fontUrl}');`);
      } else {
        rules.push(
          `@font-face { font-family: '${cleanFamily}'; src: url('${cf.fontUrl}') format('${formatToCssFormat(
            cf.fileFormat
          )}'); font-weight: 100 900; font-style: normal; font-display: swap; }`
        );
      }
    }
  }
  styleEl.textContent = rules.join("\n");
}

export function useAvailableFonts() {
  const queryClient = useQueryClient();
  const { data, isFetched } = useFontsQuery();
  const customFonts: CustomFontDTO[] = useMemo(
    () => (Array.isArray(data?.customFonts) ? data.customFonts : []),
    [data?.customFonts]
  );

  useEffect(() => {
    if (customFonts.length > 0) {
      injectCustomFontStyles(customFonts);
    }
  }, [customFonts]);

  const refreshFonts = async () => {
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.fonts });
  };

  const handwritingFonts: FontCatalogOption[] = useMemo(
    () => [
      ...BUILT_IN_HANDWRITING_FONTS,
      ...customFonts
        .filter((f) => f.category === "HANDWRITING")
        .map((f) => ({
          label: `${f.name} (Custom)`,
          value: `'${f.fontFamily.replace(/['"]/g, "")}', cursive, sans-serif`,
          category: "HANDWRITING" as const,
        })),
    ],
    [customFonts]
  );

  const systematicFonts: FontCatalogOption[] = useMemo(
    () => [
      ...BUILT_IN_SYSTEMATIC_FONTS,
      ...customFonts
        .filter((f) => f.category === "SYSTEMATIC")
        .map((f) => ({
          label: `${f.name} (Custom)`,
          value: `'${f.fontFamily.replace(/['"]/g, "")}', sans-serif`,
          category: "SYSTEMATIC" as const,
        })),
    ],
    [customFonts]
  );

  const allFonts: FontCatalogOption[] = useMemo(
    () => [...systematicFonts, ...handwritingFonts],
    [systematicFonts, handwritingFonts]
  );

  return {
    loaded: isFetched,
    customFonts,
    handwritingFonts,
    systematicFonts,
    allFonts,
    refreshFonts,
  };
}
