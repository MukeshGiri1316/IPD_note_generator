import { z } from "zod";

export const ComponentPositionSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
});

export const ComponentDimensionsSchema = z.object({
  width: z.number().default(10),
  height: z.number().default(10),
});

export const DataBindingSchema = z
  .object({
    isDynamic: z.boolean().default(false),
    field: z.string().default(""),
    fallback: z.string().default(""),
    condition: z.string().nullable().optional(),
    repeatingField: z.string().nullable().optional(),
    maxWords: z.number().int().positive().nullable().optional(),
  })
  .nullable()
  .optional();

export const ComponentPropertiesSchema = z.record(z.string(), z.any()).nullable().optional();

export const TemplateComponentSchema = z.object({
  id: z.string().nullable().optional(),
  pageId: z.string().nullable().optional(),
  type: z.enum([
    "text",
    "image",
    "line",
    "rectangle",
    "circle",
    "table",
    "signature",
    "checkbox",
    "ruled-lines",
    "group",
  ]),
  name: z.string().nullable().optional(),
  position: ComponentPositionSchema,
  dimensions: ComponentDimensionsSchema,
  properties: ComponentPropertiesSchema.default({}),
  dataBinding: DataBindingSchema,
  assetId: z.string().nullable().optional(),
  zIndex: z.number().int().default(0),
});

export const TemplatePageSchema = z.object({
  id: z.string().nullable().optional(),
  templateId: z.string().nullable().optional(),
  pageNumber: z.number().int().positive(),
  width: z.number().default(210),
  height: z.number().default(297),
  background: z.string().nullable().optional().default("#ffffff"),
  metadata: z.any().nullable().optional(),
  components: z.array(TemplateComponentSchema).optional().default([]),
});

export const TemplatePageCreateSchema = z.object({
  templateId: z.string().nullable().optional(),
  pageNumber: z.number().int().positive(),
  width: z.number().default(210),
  height: z.number().default(297),
  background: z.string().nullable().optional().default("#ffffff"),
  metadata: z.any().nullable().optional(),
});

export const TemplatePageUpdateSchema = z.object({
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  background: z.string().nullable().optional(),
  metadata: z.any().nullable().optional(),
});

export const TemplateCreateSchema = z.object({
  name: z.string().min(2, "Template name must be at least 2 characters").max(120),
  description: z.string().max(500).optional(),
  category: z.string().default("GENERAL"),
  pageCount: z.number().int().min(1).max(20).default(1),
  placeholders: z.any().optional(),
});

export const TemplateUpdateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  description: z.string().max(500).nullable().optional(),
  category: z.string().nullable().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  isActive: z.boolean().optional(),
  placeholders: z.any().optional(),
});

export const BatchComponentsSchema = z.object({
  components: z.array(TemplateComponentSchema),
});

export const SaveDraftSnapshotSchema = z.object({
  pages: z.array(TemplatePageSchema),
  templateMetadata: TemplateUpdateSchema.optional(),
});

export const AssetUploadSchema = z.object({
  name: z.string().min(1).max(100),
  category: z.enum(["common", "consultants", "templates"]).default("common"),
  folder: z.string().default("ipd-notes/common/"),
});

export const SavedComponentCreateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  category: z.string().default("custom"),
  description: z.string().max(300).optional(),
  component: z.any(),
});
