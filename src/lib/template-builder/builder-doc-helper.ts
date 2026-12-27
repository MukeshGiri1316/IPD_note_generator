import { BuilderComponent, BuilderPage } from "@/types/template-builder";
import { getTemplateTokenBindings } from "@/lib/tokens/token-service";
import { resolveSystemTokensForAdmission } from "@/lib/ai/generate-builder-note";
import { resolveConsultantSignatureForDocument } from "@/lib/hospital/admission-context";

/**
 * Extracts normalized BuilderPage[] preferring the live saved TemplatePage /
 * TemplateComponent rows (so studio edits always reflect immediately in note
 * generation and preview), falling back to the latest TemplateVersion snapshot
 * only when relational pages are empty.
 */
export function resolveBuilderTemplatePages(template: {
  pages?: Array<{
    id?: string;
    pageNumber: number;
    width?: number;
    height?: number;
    background?: string | null;
    metadata?: unknown;
    components?: Array<{
      id: string;
      pageId?: string;
      type: string;
      name?: string | null;
      position: unknown;
      dimensions: unknown;
      properties: unknown;
      dataBinding?: unknown;
      assetId?: string | null;
      asset?: { secureUrl?: string | null; id?: string; name?: string } | null;
      zIndex?: number;
    }>;
  }>;
  versions?: Array<{ snapshot: unknown }>;
}): BuilderPage[] {
  if (Array.isArray(template.pages) && template.pages.length > 0) {
    return template.pages.map((p) => ({
      id: p.id,
      pageNumber: p.pageNumber,
      width: p.width || 210,
      height: p.height || 297,
      background: p.background || "#ffffff",
      metadata: (p.metadata as Record<string, unknown>) || undefined,
      components: (p.components || []).map((c) => ({
        id: c.id,
        pageId: c.pageId,
        type: c.type as BuilderComponent["type"],
        name: c.name || undefined,
        position: (c.position as BuilderComponent["position"]) || { x: 0, y: 0 },
        dimensions: (c.dimensions as BuilderComponent["dimensions"]) || { width: 50, height: 20 },
        properties: (c.properties as BuilderComponent["properties"]) || {},
        dataBinding: (c.dataBinding as BuilderComponent["dataBinding"]) || undefined,
        assetId: c.assetId || undefined,
        asset: c.asset?.secureUrl
          ? {
              id: c.asset.id || c.assetId || "",
              secureUrl: c.asset.secureUrl,
              name: c.asset.name || "",
            }
          : undefined,
        zIndex: c.zIndex ?? 0,
      })),
    }));
  }

  const latestSnapshot = template.versions?.[0]?.snapshot as
    | { pages?: BuilderPage[] }
    | undefined;

  if (latestSnapshot && Array.isArray(latestSnapshot.pages) && latestSnapshot.pages.length > 0) {
    return latestSnapshot.pages;
  }

  return [];
}

export function isVisualBuilderTemplate(template: {
  pages?: unknown[];
  versions?: Array<{ snapshot?: unknown }>;
} | null | undefined): boolean {
  if (!template) return false;
  if (Array.isArray(template.pages) && template.pages.length > 0) return true;
  const snap = template.versions?.[0]?.snapshot as { pages?: unknown[] } | undefined;
  return Boolean(snap && Array.isArray(snap.pages) && snap.pages.length > 0);
}

/**
 * Merges deterministic SYSTEM patient/admission fields with clinician/AI-provided values.
 */
export async function buildBuilderDataDictionary(
  templateId: string,
  admission: Parameters<typeof resolveSystemTokensForAdmission>[0] & {
    consultant?: {
      id: string;
      name: string;
      qualification?: string | null;
      signatureUrl?: string | null;
    } | null;
  },
  values?: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const bindings = await getTemplateTokenBindings(templateId);
  const systemResolved = resolveSystemTokensForAdmission(admission, bindings.systemTokens);

  const merged: Record<string, unknown> = { ...systemResolved };
  if (values && typeof values === "object") {
    for (const [k, v] of Object.entries(values)) {
      if (v !== undefined) {
        merged[k] = v;
      }
    }
  }

  // Always resolve the signature matching whichever consultant doctor name appears in the document
  const docConsultantText =
    typeof merged["admission.consultant"] === "string"
      ? merged["admission.consultant"]
      : undefined;

  if (!merged["signature.consultant"] || docConsultantText) {
    const resolvedSig = await resolveConsultantSignatureForDocument({
      linkedConsultant: admission.consultant || null,
      documentConsultantName: docConsultantText,
    });
    if (resolvedSig.consultantName && !merged["admission.consultant"]) {
      merged["admission.consultant"] = resolvedSig.consultantName;
    }
    if (resolvedSig.signatureUrl && !values?.["signature.consultant"]) {
      merged["signature.consultant"] = resolvedSig.signatureUrl;
    }
  }

  return merged;
}
