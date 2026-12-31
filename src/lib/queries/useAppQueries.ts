"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

export const QUERY_KEYS = {
  authMe: ["auth", "me"] as const,
  fonts: ["fonts", "catalog"] as const,
  adminFonts: ["admin", "fonts"] as const,
  adminTemplates: (paramsKey = "all") => ["admin", "templates", paramsKey] as const,
  adminTokens: (paramsKey = "all") => ["admin", "tokens", paramsKey] as const,
  savedComponents: ["admin", "saved-components"] as const,
  assets: (category = "all") => ["admin", "assets", category] as const,
  promptsConfig: ["admin", "prompts", "base"] as const,
  templatePrompt: (templateId: string) => ["admin", "prompts", "template", templateId] as const,
  documentsTemplates: ["documents", "templates"] as const,
  documentsList: (status = "ALL") => ["documents", "list", status] as const,
  documentDetail: (id: string) => ["documents", "detail", id] as const,
  patientsList: (
    q = "",
    page = 1,
    limit = 10,
    filters?: { status?: string; departmentId?: string; wardId?: string; consultantId?: string }
  ) =>
    [
      "patients",
      "list",
      q,
      page,
      limit,
      filters?.status || "",
      filters?.departmentId || "",
      filters?.wardId || "",
      filters?.consultantId || "",
    ] as const,
  patientDetail: (id: string) => ["patients", "detail", id] as const,
  admissionDetail: (id: string) => ["admissions", "detail", id] as const,
  masterData: ["hospital", "master-data"] as const,
  adminDepartments: ["admin", "departments"] as const,
  adminDoctors: (departmentId = "all") => ["admin", "doctors", departmentId] as const,
  adminDiagnoses: (departmentId = "all") => ["admin", "diagnoses", departmentId] as const,
  adminWardLocations: ["admin", "ward-locations"] as const,
  adminWards: (locationId = "all") => ["admin", "wards", locationId] as const,
  adminBeds: (wardId = "all") => ["admin", "beds", wardId] as const,
  adminAiUsage: ["admin", "ai-usage"] as const,
};

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.authMe,
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return { user: null };
      return res.json() as Promise<{
        user: { id: string; name: string; email: string; role: string } | null;
      }>;
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useFontsQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.fonts,
    queryFn: () => fetchJson<{ builtIn: any; customFonts: any[] }>("/api/fonts"),
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

export function useAdminFontsQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.adminFonts,
    queryFn: () => fetchJson<{ builtIn: any; customFonts: any[] }>("/api/admin/fonts"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useAdminTemplatesQuery(params?: { search?: string; status?: string; category?: string }) {
  const sp = new URLSearchParams();
  if (params?.search) sp.set("search", params.search);
  if (params?.status && params.status !== "ALL") sp.set("status", params.status);
  if (params?.category && params.category !== "ALL") sp.set("category", params.category);
  const qs = sp.toString();

  return useQuery({
    queryKey: QUERY_KEYS.adminTemplates(qs || "all"),
    queryFn: () => fetchJson<{ templates: any[] }>(`/api/admin/templates${qs ? `?${qs}` : ""}`),
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useAdminTokensQuery(params?: {
  page?: number;
  limit?: number;
  search?: string;
  sourceType?: string;
  scope?: string;
  templateId?: string;
}) {
  const sp = new URLSearchParams();
  sp.set("page", String(params?.page || 1));
  sp.set("limit", String(params?.limit || 12));
  if (params?.search?.trim()) sp.set("search", params.search.trim());
  if (params?.sourceType && params.sourceType !== "ALL") sp.set("sourceType", params.sourceType);
  if (params?.scope && params.scope !== "all") sp.set("scope", params.scope);
  if (params?.templateId) sp.set("templateId", params.templateId);
  const qs = sp.toString();

  return useQuery({
    queryKey: QUERY_KEYS.adminTokens(qs),
    queryFn: () => fetchJson<any>(`/api/admin/tokens?${qs}`),
    staleTime: 2 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useSavedComponentsQuery(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.savedComponents,
    queryFn: () => fetchJson<{ savedComponents: any[] }>("/api/admin/saved-components"),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useAssetsQuery(category = "all", enabled = true) {
  const url =
    category && category !== "all"
      ? `/api/admin/assets?category=${encodeURIComponent(category)}`
      : "/api/admin/assets";
  return useQuery({
    queryKey: QUERY_KEYS.assets(category),
    queryFn: () => fetchJson<{ assets: any[] }>(url),
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function usePromptConfigQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.promptsConfig,
    queryFn: () => fetchJson<any>("/api/admin/prompts"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useTemplatePromptQuery(templateId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.templatePrompt(templateId),
    queryFn: () =>
      fetchJson<any>(
        `/api/admin/prompts?templateId=${encodeURIComponent(templateId)}&preview=true`
      ),
    staleTime: 2 * 60 * 1000,
    enabled: Boolean(templateId),
  });
}

export function useDocumentsTemplatesQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.documentsTemplates,
    queryFn: () => fetchJson<{ templates: any[] }>("/api/documents/templates"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useDocumentsListQuery(statusFilter = "ALL") {
  const url =
    statusFilter && statusFilter !== "ALL"
      ? `/api/documents?status=${encodeURIComponent(statusFilter)}`
      : "/api/documents";
  return useQuery({
    queryKey: QUERY_KEYS.documentsList(statusFilter),
    queryFn: () => fetchJson<{ documents: any[] }>(url),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useDocumentDetailQuery(documentId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.documentDetail(documentId),
    queryFn: () => fetchJson<any>(`/api/documents/${documentId}`),
    staleTime: 60 * 1000,
    enabled: Boolean(documentId),
  });
}

export function usePatientsListQuery(
  q = "",
  page = 1,
  limit = 10,
  filters?: {
    status?: string;
    departmentId?: string;
    wardId?: string;
    consultantId?: string;
  }
) {
  const sp = new URLSearchParams();
  sp.set("q", q);
  sp.set("page", String(page));
  sp.set("limit", String(limit));
  if (filters?.status) sp.set("status", filters.status);
  if (filters?.departmentId) sp.set("departmentId", filters.departmentId);
  if (filters?.wardId) sp.set("wardId", filters.wardId);
  if (filters?.consultantId) sp.set("consultantId", filters.consultantId);

  return useQuery({
    queryKey: QUERY_KEYS.patientsList(q, page, limit, filters),
    queryFn: () => fetchJson<any>(`/api/patients?${sp.toString()}`),
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useAdmissionDetailQuery(admissionId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.admissionDetail(admissionId),
    queryFn: () => fetchJson<{ admission: any }>(`/api/admissions/${admissionId}`),
    staleTime: 60 * 1000,
    enabled: Boolean(admissionId),
  });
}

export function useMasterDataQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.masterData,
    queryFn: () =>
      fetchJson<{
        departments: any[];
        doctors: any[];
        diagnoses: any[];
        wardLocations: any[];
        wards: any[];
        beds: any[];
      }>("/api/master-data"),
    staleTime: 5 * 60 * 1000,
    gcTime: 20 * 60 * 1000,
  });
}

export function useAdminDepartmentsQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.adminDepartments,
    queryFn: () => fetchJson<{ departments: any[] }>("/api/admin/departments"),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminDoctorsQuery(departmentId?: string) {
  const qs = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : "";
  return useQuery({
    queryKey: QUERY_KEYS.adminDoctors(departmentId || "all"),
    queryFn: () => fetchJson<{ doctors: any[] }>(`/api/admin/doctors${qs}`),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminDiagnosesQuery(departmentId?: string) {
  const qs = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : "";
  return useQuery({
    queryKey: QUERY_KEYS.adminDiagnoses(departmentId || "all"),
    queryFn: () => fetchJson<{ diagnoses: any[] }>(`/api/admin/diagnoses${qs}`),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminWardLocationsQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.adminWardLocations,
    queryFn: () => fetchJson<{ locations: any[] }>("/api/admin/ward-locations"),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminWardsQuery(locationId?: string) {
  const qs = locationId ? `?locationId=${encodeURIComponent(locationId)}` : "";
  return useQuery({
    queryKey: QUERY_KEYS.adminWards(locationId || "all"),
    queryFn: () => fetchJson<{ wards: any[] }>(`/api/admin/wards${qs}`),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminBedsQuery(wardId?: string) {
  const qs = wardId ? `?wardId=${encodeURIComponent(wardId)}` : "";
  return useQuery({
    queryKey: QUERY_KEYS.adminBeds(wardId || "all"),
    queryFn: () => fetchJson<{ beds: any[] }>(`/api/admin/beds${qs}`),
    staleTime: 2 * 60 * 1000,
  });
}

export function useAdminAiUsageQuery() {
  return useQuery({
    queryKey: QUERY_KEYS.adminAiUsage,
    queryFn: () => fetchJson<any>("/api/admin/ai-usage"),
    staleTime: 30 * 1000,
  });
}
