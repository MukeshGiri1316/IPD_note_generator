export const HANDWRITING_INK_COLOR = "#0a368a";
export const HANDWRITING_INK_COLOR_LIGHT = "#10429f";

export interface PreviewFontOverride {
  mode: "default" | "handwriting" | "systematic";
  fontFamily?: string;
}

/**
 * Hidden SVG displacement filter giving subtle organic ballpoint/gel pen stroke
 * roughness over paper fibers without hurting legibility.
 */
export const BLUE_PEN_SVG_FILTER = `
  <svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;" aria-hidden="true">
    <defs>
      <filter id="blue-pen-rough" x="-4%" y="-8%" width="108%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" seed="11" result="paperNoise" />
        <feDisplacementMap in="SourceGraphic" in2="paperNoise" scale="0.58" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  </svg>
`;

export const BLUE_PEN_TEXT_SHADOW =
  "0.18px 0.22px 0.34px rgba(10, 54, 138, 0.38), -0.14px -0.05px 0.22px rgba(10, 54, 138, 0.2)";

/**
 * Deterministic micro-variation per word so handwritten text carries natural
 * slight baseline drift, tilt, and ballpoint ink density fluctuation.
 */
export function getWordJitter(wordIndex: number, seedStr = ""): {
  rotateDeg: number;
  translateY: number;
  opacity: number;
} {
  let hash = wordIndex * 37 + 13;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10007;
  }
  const r1 = ((hash % 17) - 8) / 22; // -0.36deg .. +0.36deg
  const r2 = (((hash >> 3) % 13) - 6) / 22; // -0.27px .. +0.27px
  const op = 0.91 + ((hash % 8) / 100); // 0.91 .. 0.98
  return {
    rotateDeg: Math.round(r1 * 100) / 100,
    translateY: Math.round(r2 * 100) / 100,
    opacity: op,
  };
}

function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Converts plain text into inline spans with subtle organic pen-stroke jitter
 * and ballpoint ink variations so writing looks natural instead of flat digital type.
 */
export function renderRoughHandwritingHtml(text: string): string {
  if (!text) return "";
  const tokens = String(text).split(/(\s+)/);
  let wordIdx = 0;

  return tokens
    .map((tok) => {
      if (!tok) return "";
      if (/^\s+$/.test(tok)) {
        return escapeHtmlBasic(tok);
      }
      const { rotateDeg, translateY, opacity } = getWordJitter(wordIdx, tok);
      wordIdx += 1;
      return `<span style="display:inline-block; transform: rotate(${rotateDeg}deg) translateY(${translateY}px); opacity: ${opacity};">${escapeHtmlBasic(tok)}</span>`;
    })
    .join("");
}

export function getHandwritingInlineCss(fontFamily: string, extraCss = ""): string {
  return `
    font-family: ${fontFamily};
    color: ${HANDWRITING_INK_COLOR};
    letter-spacing: 0.014em;
    text-shadow: ${BLUE_PEN_TEXT_SHADOW};
    filter: url(#blue-pen-rough) contrast(112%) brightness(97%);
    -webkit-font-smoothing: subpixel-antialiased;
    ${extraCss}
  `.replace(/\s+/g, " ").trim();
}
