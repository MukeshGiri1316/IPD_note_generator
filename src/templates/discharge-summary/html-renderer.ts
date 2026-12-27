import { TemplateProps } from "../registry";
import { buildEmbeddedFontsCss, CustomFontDTO } from "@/lib/fonts/font-service";
import {
  BLUE_PEN_SVG_FILTER,
  BLUE_PEN_TEXT_SHADOW,
  HANDWRITING_INK_COLOR,
  PreviewFontOverride,
  renderRoughHandwritingHtml,
} from "@/lib/fonts/handwriting-style";

export function renderDischargeSummaryHtml(
  props: TemplateProps,
  options?: { fontOverride?: PreviewFontOverride; customFonts?: CustomFontDTO[] }
): string {
  const p = props.patientData;
  const c = props.generatedContent;
  const override = options?.fontOverride || props.fontOverride;
  const isSystematic = override?.mode === "systematic";
  const activeFont = isSystematic
    ? override?.fontFamily || "Inter, Arial, sans-serif"
    : override?.fontFamily || "'Kalam', cursive, sans-serif";

  const embeddedFontsCss = buildEmbeddedFontsCss(options?.customFonts || []);
  const formatDynamic = (txt: string) =>
    isSystematic ? esc(txt) : renderRoughHandwritingHtml(txt);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Discharge Summary - ${esc(p.name)}</title>
  <style>
    ${embeddedFontsCss}

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    @page { size: A4; margin: 0; }

    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      line-height: 1.4;
      color: #000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .page {
      width: 210mm;
      min-height: 297mm;
      padding: 10mm 14mm;
      background: #fff;
      display: flex;
      flex-direction: column;
    }

    .header {
      text-align: center;
      border-bottom: 2px solid #000;
      padding-bottom: 3mm;
      margin-bottom: 3mm;
    }
    .header h1 {
      font-size: 16pt;
      font-weight: bold;
      font-family: Arial, Helvetica, sans-serif;
      margin: 0;
    }
    .header p {
      font-size: 9pt;
      font-family: Arial, Helvetica, sans-serif;
      margin: 0;
      color: #333;
    }

    .title-bar {
      text-align: center;
      margin: 2mm 0 3mm;
    }
    .title-bar h2 {
      font-size: 13pt;
      font-weight: bold;
      font-family: Arial, Helvetica, sans-serif;
      text-decoration: underline;
      margin: 0;
    }

    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4mm;
      border: 1px solid #000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9pt;
    }
    .info-table td {
      padding: 1.5mm 2mm;
      border-bottom: 1px solid #ccc;
    }
    .info-table .label { font-weight: bold; white-space: nowrap; color: #000; }
    .info-table .colon { text-align: center; padding: 1.5mm 1mm; color: #000; }

    .info-table .value {
      font-family: ${activeFont};
      color: ${isSystematic ? "#0f172a" : HANDWRITING_INK_COLOR};
      font-size: 10pt;
      font-weight: 500;
      letter-spacing: ${isSystematic ? "normal" : "0.014em"};
      ${
        isSystematic
          ? ""
          : `text-shadow: ${BLUE_PEN_TEXT_SHADOW}; filter: url(#blue-pen-rough) contrast(112%) brightness(97%); -webkit-font-smoothing: subpixel-antialiased;`
      }
    }

    .section { margin-bottom: 3mm; }
    .section-title {
      font-size: 10pt;
      font-weight: bold;
      font-family: Arial, Helvetica, sans-serif;
      border-bottom: 1px solid #000;
      padding-bottom: 1mm;
      margin-bottom: 1.5mm;
      color: #000;
    }

    .section-content {
      margin: 1mm 0 0 0;
      white-space: pre-wrap;
      font-family: ${activeFont};
      color: ${isSystematic ? "#0f172a" : HANDWRITING_INK_COLOR};
      font-size: 10.5pt;
      line-height: 1.45;
      letter-spacing: ${isSystematic ? "normal" : "0.014em"};
      ${
        isSystematic
          ? ""
          : `text-shadow: ${BLUE_PEN_TEXT_SHADOW}; filter: url(#blue-pen-rough) contrast(112%) brightness(97%); -webkit-font-smoothing: subpixel-antialiased;`
      }
    }

    .footer {
      margin-top: auto;
      display: flex;
      justify-content: space-between;
      padding-top: 8mm;
      font-family: Arial, Helvetica, sans-serif;
    }
    .sig-block { width: 35%; text-align: center; }
    .sig-line { border-bottom: 1px solid #000; margin-bottom: 2mm; height: 8mm; }
    .sig-label { font-size: 9pt; margin: 0; }

    .ai-disclaimer {
      font-size: 7pt;
      color: #666;
      text-align: center;
      margin-top: 3mm;
      font-family: Arial, Helvetica, sans-serif;
      font-style: italic;
    }
  </style>
</head>
<body>
  ${isSystematic ? "" : BLUE_PEN_SVG_FILTER}
  <div class="page">

    <!-- Hospital Header -->
    <div class="header">
      <h1>VYAS SUPERSPECIALITY HOSPITAL</h1>
      <p>123 Medical Road, City — Phone: 0123-456789</p>
    </div>

    <!-- Document Title -->
    <div class="title-bar">
      <h2>DISCHARGE SUMMARY</h2>
    </div>

    <!-- Patient Information -->
    <table class="info-table">
      <tr>
        <td class="label">Patient Name</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.name)}</td>
        <td class="label">IPD No.</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.ipdNumber)}</td>
      </tr>
      <tr>
        <td class="label">Age / Gender</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(`${p.age} yrs / ${p.gender}`)}</td>
        <td class="label">Reg. No.</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.patientNumber)}</td>
      </tr>
      <tr>
        <td class="label">Date of Admission</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.admissionDate)}</td>
        <td class="label">Date of Discharge</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.dischargeDate || "—")}</td>
      </tr>
      ${(p.department || p.ward || p.consultant) ? `
      <tr>
        <td class="label">Department / Ward</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic([p.department, p.ward ? (p.bed ? `${p.ward} (${p.bed})` : p.ward) : ""].filter(Boolean).join(" — ") || "—")}</td>
        <td class="label">Consultant</td>
        <td class="colon">:</td>
        <td class="value">${formatDynamic(p.consultant || "—")}</td>
      </tr>` : ""}
      <tr>
        <td class="label">Diagnosis</td>
        <td class="colon">:</td>
        <td colspan="4" class="value">${formatDynamic(`${p.primaryDiagnosis}${p.secondaryDiagnosis ? " / " + p.secondaryDiagnosis : ""}`)}</td>
      </tr>
    </table>

    <!-- Clinical Sections -->
    ${section("Clinical History", c.clinicalHistory, isSystematic)}
    ${section("Examination", c.examination, isSystematic)}
    ${section("Investigation Summary", c.investigationSummary, isSystematic)}
    ${section("Hospital Course", c.hospitalCourse, isSystematic)}
    ${section("Condition at Discharge", c.conditionAtDischarge, isSystematic)}
    ${section("Discharge Advice", c.dischargeAdvice, isSystematic)}

    <!-- Footer -->
    <div class="footer">
      <div class="sig-block">
        <div style="height: 14mm;"></div>
        <div class="sig-line"></div>
        <p class="sig-label">Treating Doctor</p>
      </div>
      <div class="sig-block">
        <div style="height: 14mm; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 1mm;">
          ${p.consultantSignatureUrl ? `<img src="${esc(p.consultantSignatureUrl)}" alt="Consultant Signature" style="max-height: 13mm; max-width: 45mm; object-fit: contain;" />` : ""}
        </div>
        <div class="sig-line"></div>
        <p class="sig-label">${p.consultant ? esc(p.consultant) : "Consultant"}</p>
      </div>
    </div>

    <p class="ai-disclaimer">
      ⚕ AI-assisted draft — must be reviewed and approved by an authorized clinician before finalization.
    </p>

  </div>
</body>
</html>`;
}

function section(title: string, content?: string, isSystematic = false): string {
  const rendered = isSystematic
    ? esc(content || "—")
    : renderRoughHandwritingHtml(content || "—");
  return `
    <div class="section">
      <div class="section-title">${esc(title)}</div>
      <p class="section-content">${rendered}</p>
    </div>`;
}

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
