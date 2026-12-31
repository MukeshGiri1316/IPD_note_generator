import { unstable_cache, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";

export const CACHE_TAGS = {
  DASHBOARD: "dashboard-summary",
  AI_USAGE: "ai-usage-analytics",
  TEMPLATES: "templates-list",
  TOKENS: "dynamic-tokens",
  PROMPTS: "ai-prompts",
  FONTS: "custom-fonts",
  ASSETS: "template-assets",
  SAVED_COMPONENTS: "saved-components",
  PATIENTS: "patients-list",
  DOCUMENTS: "documents-list",
  MASTER_DATA: "hospital-master-data",
  DEPARTMENTS: "hospital-departments",
  DOCTORS: "hospital-doctors",
  DIAGNOSES: "hospital-diagnoses",
  WARDS: "hospital-wards",
  BEDS: "hospital-beds",
} as const;

export function invalidateCacheTags(...tags: string[]) {
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Safe fallback outside Next request lifecycle (e.g., CLI scripts)
    }
  }
}

export const getCachedDashboardData = unstable_cache(
  async () => {
    const [patientCount, activeAdmissionCount, documentCount, recentAdmissions] =
      await Promise.all([
        prisma.patient.count(),
        prisma.admission.count({ where: { status: "ACTIVE" } }),
        prisma.document.count(),
        prisma.admission.findMany({
          take: 6,
          orderBy: { createdAt: "desc" },
          include: {
            patient: true,
            documents: {
              select: { id: true, status: true },
            },
          },
        }),
      ]);

    return {
      patientCount,
      activeAdmissionCount,
      documentCount,
      recentAdmissions,
    };
  },
  ["dashboard-summary-v1"],
  {
    tags: [CACHE_TAGS.DASHBOARD, CACHE_TAGS.PATIENTS, CACHE_TAGS.DOCUMENTS],
    revalidate: 60,
  }
);
