import React from "react";
import { TemplateProps } from "../registry";
import {
  BLUE_PEN_TEXT_SHADOW,
  HANDWRITING_INK_COLOR,
  getWordJitter,
} from "@/lib/fonts/handwriting-style";

function DynamicWritingText({
  text,
  isSystematic,
}: {
  text: string;
  isSystematic: boolean;
}) {
  if (isSystematic) return <>{text}</>;
  const parts = String(text || "").split(/(\s+)/);
  let wIdx = 0;
  return (
    <>
      {parts.map((tok, i) => {
        if (/^\s+$/.test(tok)) return <React.Fragment key={i}>{tok}</React.Fragment>;
        const j = getWordJitter(wIdx, tok);
        wIdx += 1;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              transform: `rotate(${j.rotateDeg}deg) translateY(${j.translateY}px)`,
              opacity: j.opacity,
            }}
          >
            {tok}
          </span>
        );
      })}
    </>
  );
}

/**
 * Discharge Summary React template — used for browser preview.
 */
export default function DischargeSummaryTemplate({
  patientData,
  generatedContent,
  fontOverride,
}: TemplateProps) {
  const p = patientData;
  const c = generatedContent;
  const isSystematic = fontOverride?.mode === "systematic";
  const activeFont = isSystematic
    ? fontOverride?.fontFamily || "Inter, Arial, sans-serif"
    : fontOverride?.fontFamily || "'Kalam', cursive, sans-serif";

  const dynamicValueStyle: React.CSSProperties = {
    ...valueCellStyle,
    fontFamily: activeFont,
    color: isSystematic ? "#0f172a" : HANDWRITING_INK_COLOR,
    letterSpacing: isSystematic ? "normal" : "0.014em",
    textShadow: isSystematic ? "none" : BLUE_PEN_TEXT_SHADOW,
    filter: isSystematic
      ? "none"
      : "url(#ds-blue-pen-rough) contrast(112%) brightness(97%)",
  };

  const dynamicSectionStyle: React.CSSProperties = {
    ...sectionContentStyle,
    fontFamily: activeFont,
    color: isSystematic ? "#0f172a" : HANDWRITING_INK_COLOR,
    letterSpacing: isSystematic ? "normal" : "0.014em",
    textShadow: isSystematic ? "none" : BLUE_PEN_TEXT_SHADOW,
    filter: isSystematic
      ? "none"
      : "url(#ds-blue-pen-rough) contrast(112%) brightness(97%)",
  };

  return (
    <div style={pageStyle}>
      {!isSystematic && (
        <svg width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }} aria-hidden="true">
          <defs>
            <filter id="ds-blue-pen-rough" x="-4%" y="-8%" width="108%" height="116%">
              <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" seed="11" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.58" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      )}
      {/* Hospital Header */}
      <div style={headerStyle}>
        <h1 style={hospitalNameStyle}>VYAS SUPERSPECIALITY HOSPITAL</h1>
        <p style={hospitalSubStyle}>
          123 Medical Road, City — Phone: 0123-456789
        </p>
      </div>

      {/* Document Title */}
      <div style={titleBarStyle}>
        <h2 style={titleStyle}>DISCHARGE SUMMARY</h2>
      </div>

      {/* Patient Information Grid */}
      <table style={infoTableStyle}>
        <tbody>
          <tr>
            <td style={labelCellStyle}>Patient Name</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}><DynamicWritingText text={p.name} isSystematic={isSystematic} /></td>
            <td style={labelCellStyle}>IPD No.</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}><DynamicWritingText text={p.ipdNumber} isSystematic={isSystematic} /></td>
          </tr>
          <tr>
            <td style={labelCellStyle}>Age / Gender</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}>
              <DynamicWritingText text={`${p.age} yrs / ${p.gender}`} isSystematic={isSystematic} />
            </td>
            <td style={labelCellStyle}>Reg. No.</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}><DynamicWritingText text={p.patientNumber} isSystematic={isSystematic} /></td>
          </tr>
          <tr>
            <td style={labelCellStyle}>Date of Admission</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}><DynamicWritingText text={p.admissionDate} isSystematic={isSystematic} /></td>
            <td style={labelCellStyle}>Date of Discharge</td>
            <td style={colonStyle}>:</td>
            <td style={dynamicValueStyle}><DynamicWritingText text={p.dischargeDate || "—"} isSystematic={isSystematic} /></td>
          </tr>
          {(p.department || p.ward || p.consultant) && (
            <tr>
              <td style={labelCellStyle}>Department / Ward</td>
              <td style={colonStyle}>:</td>
              <td style={dynamicValueStyle}>
                <DynamicWritingText
                  text={[p.department, p.ward ? (p.bed ? `${p.ward} (${p.bed})` : p.ward) : ""].filter(Boolean).join(" — ") || "—"}
                  isSystematic={isSystematic}
                />
              </td>
              <td style={labelCellStyle}>Consultant</td>
              <td style={colonStyle}>:</td>
              <td style={dynamicValueStyle}><DynamicWritingText text={p.consultant || "—"} isSystematic={isSystematic} /></td>
            </tr>
          )}
          <tr>
            <td style={labelCellStyle}>Diagnosis</td>
            <td style={colonStyle}>:</td>
            <td colSpan={4} style={dynamicValueStyle}>
              <DynamicWritingText
                text={`${p.primaryDiagnosis}${p.secondaryDiagnosis ? ` / ${p.secondaryDiagnosis}` : ""}`}
                isSystematic={isSystematic}
              />
            </td>
          </tr>
        </tbody>
      </table>

      {/* Clinical Sections */}
      <Section title="Clinical History" content={c.clinicalHistory} contentStyle={dynamicSectionStyle} isSystematic={isSystematic} />
      <Section title="Examination" content={c.examination} contentStyle={dynamicSectionStyle} isSystematic={isSystematic} />
      <Section title="Investigation Summary" content={c.investigationSummary} contentStyle={dynamicSectionStyle} isSystematic={isSystematic} />
      <Section title="Hospital Course" content={c.hospitalCourse} contentStyle={dynamicSectionStyle} isSystematic={isSystematic} />
      <Section
        title="Condition at Discharge"
        content={c.conditionAtDischarge}
        contentStyle={dynamicSectionStyle}
        isSystematic={isSystematic}
      />
      <Section title="Discharge Advice" content={c.dischargeAdvice} contentStyle={dynamicSectionStyle} isSystematic={isSystematic} />

      {/* Footer */}
      <div style={footerStyle}>
        <div style={sigBlockStyle}>
          <div style={{ height: "14mm" }} />
          <div style={sigLineStyle} />
          <p style={sigLabelStyle}>Treating Doctor</p>
        </div>
        <div style={sigBlockStyle}>
          <div
            style={{
              height: "14mm",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              paddingBottom: "1mm",
            }}
          >
            {p.consultantSignatureUrl ? (
              <img
                src={p.consultantSignatureUrl}
                alt="Consultant Signature"
                style={{ maxHeight: "13mm", maxWidth: "45mm", objectFit: "contain" }}
              />
            ) : null}
          </div>
          <div style={sigLineStyle} />
          <p style={sigLabelStyle}>{p.consultant || "Consultant"}</p>
        </div>
      </div>

      <p style={aiDisclaimerStyle}>
        ⚕ AI-assisted draft — must be reviewed and approved by an authorized
        clinician before finalization.
      </p>
    </div>
  );
}

/** A single titled section. */
function Section({
  title,
  content,
  contentStyle,
  isSystematic,
}: {
  title: string;
  content?: string;
  contentStyle: React.CSSProperties;
  isSystematic: boolean;
}) {
  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>{title}</h3>
      <p style={contentStyle}>
        <DynamicWritingText text={content || "—"} isSystematic={isSystematic} />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Styles (inline for PDF & preview fidelity)
// ---------------------------------------------------------------------------

const pageStyle: React.CSSProperties = {
  width: "210mm",
  minHeight: "297mm",
  padding: "10mm 14mm",
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: "10pt",
  lineHeight: "1.4",
  color: "#000",
  backgroundColor: "#fff",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
};

const headerStyle: React.CSSProperties = {
  textAlign: "center",
  borderBottom: "2px solid #000",
  paddingBottom: "3mm",
  marginBottom: "3mm",
};

const hospitalNameStyle: React.CSSProperties = {
  fontSize: "16pt",
  fontWeight: "bold",
  fontFamily: "Arial, Helvetica, sans-serif",
  margin: 0,
};

const hospitalSubStyle: React.CSSProperties = {
  fontSize: "9pt",
  fontFamily: "Arial, Helvetica, sans-serif",
  margin: 0,
  color: "#333",
};

const titleBarStyle: React.CSSProperties = {
  textAlign: "center",
  margin: "2mm 0 3mm",
};

const titleStyle: React.CSSProperties = {
  fontSize: "13pt",
  fontWeight: "bold",
  fontFamily: "Arial, Helvetica, sans-serif",
  textDecoration: "underline",
  margin: 0,
};

const infoTableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  marginBottom: "4mm",
  border: "1px solid #000",
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: "9pt",
};

const labelCellStyle: React.CSSProperties = {
  fontWeight: "bold",
  padding: "1.5mm 2mm",
  whiteSpace: "nowrap",
  borderBottom: "1px solid #ccc",
  color: "#000",
};

const colonStyle: React.CSSProperties = {
  padding: "1.5mm 1mm",
  textAlign: "center",
  borderBottom: "1px solid #ccc",
  color: "#000",
};

// Hand-written blue pen ink style for patient details with rough authentic pen feel
const valueCellStyle: React.CSSProperties = {
  padding: "1.5mm 2mm",
  borderBottom: "1px solid #ccc",
  fontFamily: "'Kalam', 'Segoe UI', Arial, sans-serif",
  color: "#083d8d", // Medical blue pen ink
  fontSize: "10pt",
  fontWeight: "500",
  letterSpacing: "0.015em",
  textShadow: "0.2px 0.2px 0.35px rgba(8, 61, 141, 0.4), -0.15px 0 0.2px rgba(8, 61, 141, 0.25)",
  filter: "contrast(115%) brightness(97%)",
  WebkitFontSmoothing: "subpixel-antialiased",
};

const sectionStyle: React.CSSProperties = {
  marginBottom: "3mm",
};

const sectionTitleStyle: React.CSSProperties = {
  fontSize: "10pt",
  fontWeight: "bold",
  fontFamily: "Arial, Helvetica, sans-serif",
  borderBottom: "1px solid #000",
  paddingBottom: "1mm",
  marginBottom: "1.5mm",
  margin: 0,
  color: "#000",
};

// Hand-written blue pen ink style for clinical entries with rough authentic pen feel
const sectionContentStyle: React.CSSProperties = {
  margin: "1mm 0 0 0",
  whiteSpace: "pre-wrap",
  fontFamily: "'Kalam', 'Segoe UI', Arial, sans-serif",
  color: "#083d8d", // Medical blue pen ink
  fontSize: "10.5pt",
  lineHeight: "1.45",
  letterSpacing: "0.015em",
  textShadow: "0.2px 0.2px 0.35px rgba(8, 61, 141, 0.4), -0.15px 0 0.2px rgba(8, 61, 141, 0.25)",
  filter: "contrast(115%) brightness(97%)",
  WebkitFontSmoothing: "subpixel-antialiased",
};

const footerStyle: React.CSSProperties = {
  marginTop: "auto",
  display: "flex",
  justifyContent: "space-between",
  paddingTop: "8mm",
  fontFamily: "Arial, Helvetica, sans-serif",
};

const sigBlockStyle: React.CSSProperties = {
  width: "35%",
  textAlign: "center",
};

const sigLineStyle: React.CSSProperties = {
  borderBottom: "1px solid #000",
  marginBottom: "2mm",
  height: "8mm",
};

const sigLabelStyle: React.CSSProperties = {
  fontSize: "9pt",
  margin: 0,
};

const aiDisclaimerStyle: React.CSSProperties = {
  fontSize: "7pt",
  color: "#666",
  textAlign: "center",
  marginTop: "3mm",
  fontFamily: "Arial, Helvetica, sans-serif",
  fontStyle: "italic",
};
