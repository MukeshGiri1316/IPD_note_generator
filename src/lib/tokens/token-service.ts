import { prisma } from "@/lib/prisma";
import { Prisma, TokenSourceType } from "@prisma/client";
import {
  DynamicTokenDTO,
  SUPPORTED_DATA_FIELDS,
} from "@/types/template-builder";

/**
 * Normalizes a human title or raw key into a safe dot-separated token key.
 * Example: "Allergy Type" -> "custom.allergy_type", "clinical.allergies" -> "clinical.allergies"
 */
export function normalizeTokenKey(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_.]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return cleaned;
}

/**
 * Built-in catalog defaults mapped to SYSTEM vs AI source types,
 * including standard choices/options and realistic word budgets.
 */
const BUILT_IN_TOKEN_METADATA: Record<
  string,
  {
    sourceType: TokenSourceType;
    dataType: string;
    wordLimit?: number;
    options?: string[];
  }
> = {
  "patient.name": { sourceType: "SYSTEM", dataType: "text", wordLimit: 10 },
  "patient.patientNumber": { sourceType: "SYSTEM", dataType: "text", wordLimit: 5 },
  "patient.age": { sourceType: "SYSTEM", dataType: "number", wordLimit: 3 },
  "patient.gender": {
    sourceType: "SYSTEM",
    dataType: "choice",
    wordLimit: 2,
    options: ["Male", "Female", "Other"],
  },
  "patient.phone": { sourceType: "SYSTEM", dataType: "text", wordLimit: 3 },
  "patient.address": { sourceType: "SYSTEM", dataType: "text", wordLimit: 25 },

  "admission.ipdNumber": { sourceType: "SYSTEM", dataType: "text", wordLimit: 5 },
  "admission.admissionDate": { sourceType: "SYSTEM", dataType: "date", wordLimit: 5 },
  "admission.dischargeDate": { sourceType: "SYSTEM", dataType: "date", wordLimit: 5 },
  "admission.primaryDiagnosis": { sourceType: "SYSTEM", dataType: "text", wordLimit: 25 },
  "admission.secondaryDiagnosis": { sourceType: "SYSTEM", dataType: "text", wordLimit: 25 },
  "admission.department": { sourceType: "SYSTEM", dataType: "text", wordLimit: 8 },
  "admission.ward": { sourceType: "SYSTEM", dataType: "text", wordLimit: 8 },
  "admission.bed": { sourceType: "SYSTEM", dataType: "text", wordLimit: 5 },
  "admission.wardLocation": { sourceType: "SYSTEM", dataType: "text", wordLimit: 10 },
  "admission.unit": { sourceType: "SYSTEM", dataType: "text", wordLimit: 8 },
  "admission.consultant": { sourceType: "SYSTEM", dataType: "text", wordLimit: 12 },

  "hospital.name": { sourceType: "SYSTEM", dataType: "text", wordLimit: 10 },
  "hospital.tagline": { sourceType: "SYSTEM", dataType: "text", wordLimit: 15 },
  "hospital.address": { sourceType: "SYSTEM", dataType: "text", wordLimit: 25 },
  "hospital.logo": { sourceType: "SYSTEM", dataType: "text" },
  "signature.consultant": { sourceType: "SYSTEM", dataType: "text" },
  "signature.resident": { sourceType: "SYSTEM", dataType: "text" },

  "clinical.chiefComplaints": { sourceType: "AI", dataType: "text", wordLimit: 60 },
  "clinical.hopi": { sourceType: "AI", dataType: "text", wordLimit: 110 },
  "clinical.examination": { sourceType: "AI", dataType: "text", wordLimit: 90 },
  "clinical.hospitalCourse": { sourceType: "AI", dataType: "text", wordLimit: 140 },
  "clinical.investigationSummary": { sourceType: "AI", dataType: "text", wordLimit: 90 },
  "clinical.conditionAtDischarge": { sourceType: "AI", dataType: "text", wordLimit: 50 },
  "clinical.dischargeAdvice": { sourceType: "AI", dataType: "text", wordLimit: 120 },

  "vitals.temp": { sourceType: "AI", dataType: "text", wordLimit: 4 },
  "vitals.pulse": { sourceType: "AI", dataType: "text", wordLimit: 4 },
  "vitals.bp": { sourceType: "AI", dataType: "text", wordLimit: 4 },
  "vitals.rr": { sourceType: "AI", dataType: "text", wordLimit: 4 },
  "vitals.weight": { sourceType: "AI", dataType: "text", wordLimit: 4 },
  "vitals.height": { sourceType: "AI", dataType: "text", wordLimit: 4 },

  "list.medications": { sourceType: "AI", dataType: "list", wordLimit: 120 },
  "list.investigations": { sourceType: "AI", dataType: "list", wordLimit: 120 },
};

const EXTRA_BUILT_IN_TOKENS = [
  {
    key: "clinical.allergies",
    title: "Known Allergies",
    category: "Clinical",
    description: "Patient allergies (choose from allowed options or specify if Drug/Other)",
    sourceType: "AI" as TokenSourceType,
    dataType: "choice",
    wordLimit: 12,
    options: ["None", "Drug Allergy", "Food & Beverages", "Blood Transfusion", "Other"],
    fallback: "None Known",
  },
  {
    key: "vitals.bodyHabitus",
    title: "Body Habitus",
    category: "Vitals",
    description: "General physical build of patient",
    sourceType: "AI" as TokenSourceType,
    dataType: "choice",
    wordLimit: 4,
    options: ["Obese", "Average Built", "Thin", "Cachectic"],
    fallback: "Average Built",
  },
  {
    key: "vitals.painScore",
    title: "Pain Score (0-10)",
    category: "Vitals",
    description: "Pain score on VAS scale",
    sourceType: "AI" as TokenSourceType,
    dataType: "text",
    wordLimit: 4,
    options: ["0/10", "2/10", "4/10", "6/10", "8/10"],
    fallback: "0/10",
  },
];

let hasSeededBuiltIns = false;

/**
 * Ensures all standard hospital SYSTEM and AI tokens exist in DynamicToken table.
 * Safe and idempotent.
 */
export async function ensureBuiltInTokens(force = false): Promise<void> {
  if (hasSeededBuiltIns && !force) {
    const existingCount = await prisma.dynamicToken.count({ where: { isBuiltIn: true } });
    if (existingCount >= SUPPORTED_DATA_FIELDS.length) return;
  }

  const seedRows: Prisma.DynamicTokenCreateManyInput[] = SUPPORTED_DATA_FIELDS.map((field) => {
    const meta = BUILT_IN_TOKEN_METADATA[field.key] || {
      sourceType: "AI" as TokenSourceType,
      dataType: "text",
      wordLimit: 50,
    };

    return {
      key: field.key,
      title: field.label,
      description: field.description,
      category: field.category,
      sourceType: meta.sourceType,
      dataType: meta.dataType,
      wordLimit: meta.wordLimit ?? null,
      options: meta.options ? (meta.options as Prisma.InputJsonValue) : Prisma.JsonNull,
      fallback: typeof field.sampleValue === "string" ? field.sampleValue : null,
      isGlobal: true,
      templateId: null,
      isBuiltIn: true,
      isActive: true,
    };
  });

  for (const extra of EXTRA_BUILT_IN_TOKENS) {
    seedRows.push({
      key: extra.key,
      title: extra.title,
      description: extra.description,
      category: extra.category,
      sourceType: extra.sourceType,
      dataType: extra.dataType,
      wordLimit: extra.wordLimit,
      options: extra.options as Prisma.InputJsonValue,
      fallback: extra.fallback,
      isGlobal: true,
      templateId: null,
      isBuiltIn: true,
      isActive: true,
    });
  }

  await prisma.dynamicToken.createMany({
    data: seedRows,
    skipDuplicates: true,
  });

  hasSeededBuiltIns = true;
}

function mapTokenRow(row: any): DynamicTokenDTO {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    description: row.description,
    category: row.category,
    sourceType: row.sourceType,
    dataType: row.dataType,
    wordLimit: row.wordLimit,
    options: Array.isArray(row.options) ? row.options : null,
    fallback: row.fallback,
    isGlobal: row.isGlobal,
    templateId: row.templateId,
    template: row.template ? { id: row.template.id, name: row.template.name } : null,
    isBuiltIn: row.isBuiltIn,
    isActive: row.isActive,
    createdAt: row.createdAt?.toISOString?.(),
    updatedAt: row.updatedAt?.toISOString?.(),
  };
}

export interface DynamicTokenFilterOptions {
  templateId?: string;
  includeGlobal?: boolean;
  sourceType?: "SYSTEM" | "AI";
  category?: string;
  search?: string;
  scope?: "all" | "global" | "template";
  onlyActive?: boolean;
}

export interface PaginatedTokensResult {
  tokens: DynamicTokenDTO[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  stats: {
    total: number;
    aiCount: number;
    systemCount: number;
    templateScopedCount: number;
  };
}

function buildDynamicTokenWhere(
  filters?: DynamicTokenFilterOptions
): Prisma.DynamicTokenWhereInput {
  const where: Prisma.DynamicTokenWhereInput = {};
  if (filters?.onlyActive !== false) {
    where.isActive = true;
  }

  if (filters?.sourceType) {
    where.sourceType = filters.sourceType;
  }

  if (filters?.category && filters.category !== "all") {
    where.category = filters.category;
  }

  if (filters?.scope === "global") {
    where.isGlobal = true;
  } else if (filters?.scope === "template") {
    where.isGlobal = false;
    if (filters.templateId) {
      where.templateId = filters.templateId;
    }
  } else if (filters?.templateId) {
    // Tokens meant for this template + optional globals
    if (filters.includeGlobal !== false) {
      where.OR = [
        { isGlobal: true },
        { templateId: filters.templateId },
        { bindings: { some: { templateId: filters.templateId } } },
      ];
    } else {
      where.OR = [
        { templateId: filters.templateId },
        { bindings: { some: { templateId: filters.templateId } } },
      ];
    }
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { key: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  return where;
}

const DEFAULT_TOKEN_ORDER: Prisma.DynamicTokenOrderByWithRelationInput[] = [
  { isGlobal: "asc" }, // Template-specific tokens shown first
  { isBuiltIn: "asc" }, // Custom tokens prioritized before built-ins
  { category: "asc" },
  { title: "asc" },
];

/**
 * Lists all matching dynamic tokens without pagination (used by Template Studio & Prompt assembly).
 */
export async function listDynamicTokens(
  filters?: DynamicTokenFilterOptions
): Promise<DynamicTokenDTO[]> {
  await ensureBuiltInTokens();

  const where = buildDynamicTokenWhere(filters);

  const rows = await prisma.dynamicToken.findMany({
    where,
    include: {
      template: { select: { id: true, name: true } },
    },
    orderBy: DEFAULT_TOKEN_ORDER,
  });

  return rows.map(mapTokenRow);
}

/**
 * Lists dynamic tokens with database-level pagination and accurate summary counts.
 */
export async function listDynamicTokensPaginated(
  filters?: DynamicTokenFilterOptions & { page?: number; limit?: number }
): Promise<PaginatedTokensResult> {
  await ensureBuiltInTokens();

  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 15));
  const skip = (page - 1) * limit;
  const where = buildDynamicTokenWhere(filters);

  const [rows, total, aiCount, systemCount, templateScopedCount] = await Promise.all([
    prisma.dynamicToken.findMany({
      where,
      include: {
        template: { select: { id: true, name: true } },
      },
      orderBy: DEFAULT_TOKEN_ORDER,
      skip,
      take: limit,
    }),
    prisma.dynamicToken.count({ where }),
    prisma.dynamicToken.count({ where: { ...where, sourceType: "AI" } }),
    prisma.dynamicToken.count({ where: { ...where, sourceType: "SYSTEM" } }),
    prisma.dynamicToken.count({ where: { ...where, isGlobal: false } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    tokens: rows.map(mapTokenRow),
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
    stats: {
      total,
      aiCount,
      systemCount,
      templateScopedCount,
    },
  };
}

/**
 * Returns all tokens available in Studio for a specific template
 * (tokens bound/scoped to this template + all global tokens).
 */
export async function getAvailableTokensForTemplate(
  templateId: string,
  search?: string
): Promise<DynamicTokenDTO[]> {
  return listDynamicTokens({
    templateId,
    includeGlobal: true,
    search,
    onlyActive: true,
  });
}

/**
 * Creates a new dynamic token and optionally scopes/binds it to a specific template.
 */
export async function createDynamicToken(
  input: {
    key: string;
    title: string;
    description?: string | null;
    category?: string;
    sourceType?: "SYSTEM" | "AI";
    dataType?: string;
    wordLimit?: number | null;
    options?: string[] | null;
    fallback?: string | null;
    isGlobal?: boolean;
    templateId?: string | null;
  },
  userId?: string
): Promise<DynamicTokenDTO> {
  await ensureBuiltInTokens();

  const normalizedKey = normalizeTokenKey(input.key);
  if (!normalizedKey) {
    throw new Error("Invalid token key");
  }

  const existing = await prisma.dynamicToken.findUnique({ where: { key: normalizedKey } });
  if (existing) {
    throw new Error(`A dynamic token with key "${normalizedKey}" already exists.`);
  }

  const isGlobal = input.isGlobal ?? !input.templateId;
  const scopedTemplateId = isGlobal ? null : input.templateId || null;

  const created = await prisma.$transaction(async (tx) => {
    const token = await tx.dynamicToken.create({
      data: {
        key: normalizedKey,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category?.trim() || "Custom",
        sourceType: (input.sourceType as TokenSourceType) || "AI",
        dataType: input.dataType || "text",
        wordLimit: input.wordLimit ?? null,
        options:
          input.options && input.options.length > 0
            ? (input.options.map((o) => o.trim()).filter(Boolean) as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        fallback: input.fallback?.trim() || null,
        isGlobal,
        templateId: scopedTemplateId,
        isBuiltIn: false,
        isActive: true,
        createdById: userId || null,
      },
      include: {
        template: { select: { id: true, name: true } },
      },
    });

    if (scopedTemplateId) {
      await tx.templateTokenBinding.upsert({
        where: {
          templateId_tokenId: {
            templateId: scopedTemplateId,
            tokenId: token.id,
          },
        },
        update: {},
        create: {
          templateId: scopedTemplateId,
          tokenId: token.id,
        },
      });
    }

    return token;
  });

  return mapTokenRow(created);
}

/**
 * Updates an existing dynamic token.
 */
export async function updateDynamicToken(
  id: string,
  input: {
    key?: string;
    title?: string;
    description?: string | null;
    category?: string;
    sourceType?: "SYSTEM" | "AI";
    dataType?: string;
    wordLimit?: number | null;
    options?: string[] | null;
    fallback?: string | null;
    isGlobal?: boolean;
    templateId?: string | null;
    isActive?: boolean;
  }
): Promise<DynamicTokenDTO> {
  const existing = await prisma.dynamicToken.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Dynamic token not found");
  }

  const nextIsGlobal = input.isGlobal !== undefined ? input.isGlobal : existing.isGlobal;
  const nextTemplateId = nextIsGlobal
    ? null
    : input.templateId !== undefined
    ? input.templateId
    : existing.templateId;

  const updated = await prisma.$transaction(async (tx) => {
    const token = await tx.dynamicToken.update({
      where: { id },
      data: {
        ...(input.key && { key: normalizeTokenKey(input.key) }),
        ...(input.title && { title: input.title.trim() }),
        ...(input.description !== undefined && { description: input.description?.trim() || null }),
        ...(input.category && { category: input.category.trim() }),
        ...(input.sourceType && { sourceType: input.sourceType as TokenSourceType }),
        ...(input.dataType && { dataType: input.dataType }),
        ...(input.wordLimit !== undefined && { wordLimit: input.wordLimit }),
        ...(input.options !== undefined && {
          options:
            input.options && input.options.length > 0
              ? (input.options.map((o) => o.trim()).filter(Boolean) as Prisma.InputJsonValue)
              : Prisma.JsonNull,
        }),
        ...(input.fallback !== undefined && { fallback: input.fallback?.trim() || null }),
        isGlobal: nextIsGlobal,
        templateId: nextTemplateId,
        ...(input.isActive !== undefined && { isActive: input.isActive }),
      },
      include: {
        template: { select: { id: true, name: true } },
      },
    });

    if (nextTemplateId) {
      await tx.templateTokenBinding.upsert({
        where: {
          templateId_tokenId: {
            templateId: nextTemplateId,
            tokenId: token.id,
          },
        },
        update: {},
        create: {
          templateId: nextTemplateId,
          tokenId: token.id,
        },
      });
    }

    return token;
  });

  return mapTokenRow(updated);
}

/**
 * Deletes a dynamic token (or deactivates built-in system token cleanly).
 */
export async function deleteDynamicToken(id: string): Promise<{ deleted: boolean; archived?: boolean }> {
  const existing = await prisma.dynamicToken.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("Dynamic token not found");
  }

  if (existing.isBuiltIn) {
    await prisma.dynamicToken.update({
      where: { id },
      data: { isActive: false },
    });
    return { deleted: false, archived: true };
  }

  await prisma.dynamicToken.delete({ where: { id } });
  return { deleted: true };
}

/**
 * Recursively extracts all referenced token keys (and optional maxWords overrides)
 * from a template's pages, components, groups, rich text runs, and table cells.
 */
export function extractTokenKeysFromPages(
  pages: any[]
): Map<string, { maxWords?: number | null }> {
  const found = new Map<string, { maxWords?: number | null }>();
  const tokenRegex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

  const recordKey = (key: string, maxWords?: number | null) => {
    const clean = key.trim();
    if (!clean) return;
    const prev = found.get(clean);
    if (!prev || (maxWords && !prev.maxWords)) {
      found.set(clean, { maxWords: maxWords ?? prev?.maxWords ?? null });
    }
  };

  const scanString = (str: unknown, maxWords?: number | null) => {
    if (typeof str !== "string" || !str.includes("{{")) return;
    let m: RegExpExecArray | null;
    tokenRegex.lastIndex = 0;
    while ((m = tokenRegex.exec(str)) !== null) {
      recordKey(m[1], maxWords);
    }
  };

  const scanComponent = (comp: any) => {
    if (!comp || typeof comp !== "object") return;
    const maxWords = comp.dataBinding?.maxWords ?? null;

    if (comp.dataBinding?.isDynamic && comp.dataBinding.field) {
      recordKey(comp.dataBinding.field, maxWords);
    }
    if (comp.dataBinding?.isDynamic && comp.dataBinding.repeatingField) {
      recordKey(comp.dataBinding.repeatingField, maxWords);
    }

    const p = comp.properties || {};
    scanString(p.content, maxWords);
    scanString(p.text, maxWords);
    scanString(p.title, maxWords);
    scanString(p.label, maxWords);

    if (Array.isArray(p.richRuns)) {
      for (const run of p.richRuns) {
        scanString(run?.text, maxWords);
      }
    }

    if (Array.isArray(p.rows)) {
      for (const row of p.rows) {
        const cells = Array.isArray(row) ? row : Object.values(row || {});
        for (const cell of cells) {
          if (typeof cell === "string") scanString(cell, maxWords);
          else if (cell && typeof cell === "object") scanString(cell.content, maxWords);
        }
      }
    }

    if ((comp.type === "group" || comp.type === "card") && Array.isArray(p.children)) {
      for (const child of p.children) {
        scanComponent(child);
      }
    }
  };

  for (const page of pages || []) {
    for (const comp of page.components || []) {
      scanComponent(comp);
    }
  }

  return found;
}

/**
 * Syncs TemplateTokenBinding rows in PostgreSQL whenever a template's layout is saved.
 * Preserves any tokens specifically scoped to this templateId (DynamicToken.templateId === templateId)
 * as well as tokens actively placed on the canvas.
 */
export async function syncTemplateTokenBindings(
  templateId: string,
  pages: any[]
): Promise<void> {
  await ensureBuiltInTokens();

  const extracted = extractTokenKeysFromPages(pages);
  const extractedKeys = Array.from(extracted.keys());

  const [matchedTokens, scopedTokens, existingBindings] = await Promise.all([
    extractedKeys.length > 0
      ? prisma.dynamicToken.findMany({
          where: { key: { in: extractedKeys }, isActive: true },
        })
      : Promise.resolve([]),
    prisma.dynamicToken.findMany({
      where: { templateId, isActive: true },
    }),
    prisma.templateTokenBinding.findMany({
      where: { templateId },
    }),
  ]);

  const existingByTokenId = new Map(existingBindings.map((b) => [b.tokenId, b]));
  const desiredMap = new Map<string, { overrideWordLimit?: number | null }>();

  for (const t of matchedTokens) {
    const info = extracted.get(t.key);
    desiredMap.set(t.id, { overrideWordLimit: info?.maxWords ?? null });
  }
  for (const t of scopedTokens) {
    if (!desiredMap.has(t.id)) {
      desiredMap.set(t.id, { overrideWordLimit: null });
    }
  }

  const toRemoveIds: string[] = [];
  for (const eb of existingBindings) {
    if (!desiredMap.has(eb.tokenId) && !eb.customInstruction && !eb.isRequired) {
      toRemoveIds.push(eb.id);
    }
  }

  const toCreate: Prisma.TemplateTokenBindingCreateManyInput[] = [];
  const toUpdate: Array<{ id: string; overrideWordLimit: number | null }> = [];

  for (const [tokenId, meta] of desiredMap.entries()) {
    const existing = existingByTokenId.get(tokenId);
    if (existing) {
      if (meta.overrideWordLimit !== undefined && meta.overrideWordLimit !== existing.overrideWordLimit) {
        toUpdate.push({ id: existing.id, overrideWordLimit: meta.overrideWordLimit ?? null });
      }
    } else {
      toCreate.push({
        templateId,
        tokenId,
        overrideWordLimit: meta.overrideWordLimit ?? null,
      });
    }
  }

  if (toRemoveIds.length === 0 && toCreate.length === 0 && toUpdate.length === 0) {
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      if (toRemoveIds.length > 0) {
        await tx.templateTokenBinding.deleteMany({
          where: { id: { in: toRemoveIds } },
        });
      }

      if (toCreate.length > 0) {
        await tx.templateTokenBinding.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
      }

      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((item) =>
            tx.templateTokenBinding.update({
              where: { id: item.id },
              data: { overrideWordLimit: item.overrideWordLimit },
            })
          )
        );
      }
    },
    {
      maxWait: 15000,
      timeout: 45000,
    }
  );
}

/**
 * Explicitly binds a token (global or template-scoped) to a template.
 */
export async function bindTokenToTemplate(
  templateId: string,
  tokenId: string,
  options?: { isRequired?: boolean; overrideWordLimit?: number | null; customInstruction?: string | null }
) {
  return prisma.templateTokenBinding.upsert({
    where: { templateId_tokenId: { templateId, tokenId } },
    update: {
      ...(options?.isRequired !== undefined && { isRequired: options.isRequired }),
      ...(options?.overrideWordLimit !== undefined && { overrideWordLimit: options.overrideWordLimit }),
      ...(options?.customInstruction !== undefined && { customInstruction: options.customInstruction }),
    },
    create: {
      templateId,
      tokenId,
      isRequired: options?.isRequired ?? false,
      overrideWordLimit: options?.overrideWordLimit ?? null,
      customInstruction: options?.customInstruction ?? null,
    },
  });
}

/**
 * Unbinds a token from a template.
 */
export async function unbindTokenFromTemplate(templateId: string, tokenId: string) {
  await prisma.templateTokenBinding.deleteMany({
    where: { templateId, tokenId },
  });
}

/**
 * Fetches all tokens bound to a template (via TemplateTokenBinding OR DynamicToken.templateId),
 * grouped cleanly into systemTokens and aiTokens for Prompt Assembly and Note Generation.
 */
export async function getTemplateTokenBindings(templateId: string): Promise<{
  allTokens: DynamicTokenDTO[];
  aiTokens: DynamicTokenDTO[];
  systemTokens: DynamicTokenDTO[];
}> {
  await ensureBuiltInTokens();

  const [bindings, scopedTokens] = await Promise.all([
    prisma.templateTokenBinding.findMany({
      where: { templateId },
      include: {
        token: {
          include: { template: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.dynamicToken.findMany({
      where: { templateId, isActive: true },
      include: { template: { select: { id: true, name: true } } },
    }),
  ]);

  const byId = new Map<string, DynamicTokenDTO>();

  for (const b of bindings) {
    if (!b.token || !b.token.isActive) continue;
    byId.set(b.token.id, {
      ...mapTokenRow(b.token),
      overrideWordLimit: b.overrideWordLimit,
      customInstruction: b.customInstruction,
      isRequired: b.isRequired,
    });
  }

  for (const t of scopedTokens) {
    if (!byId.has(t.id)) {
      byId.set(t.id, mapTokenRow(t));
    }
  }

  const allTokens = Array.from(byId.values());
  return {
    allTokens,
    aiTokens: allTokens.filter((t) => t.sourceType === "AI"),
    systemTokens: allTokens.filter((t) => t.sourceType === "SYSTEM"),
  };
}
