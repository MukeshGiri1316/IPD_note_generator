import { prisma } from "@/lib/prisma";

export const ADMISSION_FULL_INCLUDE = {
  patient: true,
  department: true,
  consultant: {
    include: {
      department: { select: { id: true, name: true, code: true } },
    },
  },
  diagnosis: true,
  ward: {
    include: {
      location: true,
      department: { select: { id: true, name: true } },
    },
  },
  bed: true,
} as const;

export function formatConsultantDisplayName(
  doctor?: { name: string; qualification?: string | null } | null,
  fallbackName?: string | null
): string {
  if (doctor?.name) {
    return doctor.qualification ? `${doctor.name}, ${doctor.qualification}` : doctor.name;
  }
  return fallbackName || "Dr. Treating Consultant";
}

/**
 * Resolves the consultant signature URL from:
 * 1) Explicit signature override if passed
 * 2) Name match against ConsultantDoctor when document's `admission.consultant` text names a doctor
 * 3) Directly linked admission.consultant.signatureUrl
 */
export async function resolveConsultantSignatureForDocument(params: {
  linkedConsultant?: { id: string; name: string; qualification?: string | null; signatureUrl?: string | null } | null;
  documentConsultantName?: string | null;
}): Promise<{ consultantName: string; signatureUrl: string }> {
  const { linkedConsultant, documentConsultantName } = params;

  const docNameRaw = (documentConsultantName || "").trim();
  const baseDocName = docNameRaw.split(",")[0].trim();

  // If document explicitly has a consultant name and either there is no linked consultant
  // or the document's name differs from the linked consultant, match against DB by name!
  if (baseDocName) {
    const linkedName = (linkedConsultant?.name || "").trim().toLowerCase();
    const docMatchesLinked =
      linkedName &&
      (baseDocName.toLowerCase() === linkedName ||
        docNameRaw.toLowerCase().includes(linkedName));

    if (docMatchesLinked && linkedConsultant?.signatureUrl) {
      return {
        consultantName: docNameRaw || formatConsultantDisplayName(linkedConsultant),
        signatureUrl: linkedConsultant.signatureUrl,
      };
    }

    const matched = await prisma.consultantDoctor.findFirst({
      where: {
        isActive: true,
        OR: [
          { name: { equals: docNameRaw, mode: "insensitive" } },
          { name: { equals: baseDocName, mode: "insensitive" } },
          { name: { contains: baseDocName, mode: "insensitive" } },
        ],
      },
      select: { name: true, qualification: true, signatureUrl: true },
    });

    if (matched) {
      return {
        consultantName: docNameRaw || formatConsultantDisplayName(matched),
        signatureUrl: matched.signatureUrl || "",
      };
    }
  }

  return {
    consultantName: formatConsultantDisplayName(linkedConsultant, docNameRaw || undefined),
    signatureUrl: linkedConsultant?.signatureUrl || "",
  };
}
