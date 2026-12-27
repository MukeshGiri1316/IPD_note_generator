import { z } from "zod";

export const DepartmentSchema = z.object({
  name: z.string().trim().min(2, "Department name is required").max(100),
  code: z.string().trim().max(20).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const ConsultantDoctorSchema = z.object({
  name: z.string().trim().min(2, "Doctor name is required").max(120),
  qualification: z.string().trim().max(120).optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  registrationNumber: z.string().trim().max(60).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  departmentId: z.string().min(1, "Department is required"),
  signatureUrl: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const DiagnosisSchema = z.object({
  name: z.string().trim().min(2, "Diagnosis name is required").max(160),
  icdCode: z.string().trim().max(30).optional().nullable(),
  departmentId: z.string().min(1, "Department is required"),
  commonSymptoms: z.array(z.string().trim().min(1)).optional().default([]),
  typicalFindings: z.string().trim().max(2000).optional().nullable(),
  typicalTreatment: z.string().trim().max(2000).optional().nullable(),
  clinicalSummaryTemplate: z.string().trim().max(3000).optional().nullable(),
  defaultSecondary: z.string().trim().max(250).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const WardLocationSchema = z.object({
  name: z.string().trim().min(2, "Location name is required").max(120),
  floor: z.string().trim().max(50).optional().nullable(),
  building: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const WardSchema = z.object({
  name: z.string().trim().min(2, "Ward name is required").max(120),
  code: z.string().trim().max(30).optional().nullable(),
  wardType: z
    .enum(["GENERAL", "ICU", "NICU", "PICU", "PRIVATE", "SEMI_PRIVATE", "EMERGENCY", "OT_RECOVERY"])
    .optional()
    .default("GENERAL"),
  locationId: z.string().min(1, "Ward location is required"),
  departmentId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const BedSchema = z.object({
  bedNumber: z.string().trim().min(1, "Bed number is required").max(40),
  wardId: z.string().min(1, "Ward is required"),
  bedType: z
    .enum(["STANDARD", "ICU", "VENTILATOR", "ISOLATION", "DELUXE"])
    .optional()
    .default("STANDARD"),
  status: z
    .enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE"])
    .optional()
    .default("AVAILABLE"),
  isActive: z.boolean().optional(),
});
