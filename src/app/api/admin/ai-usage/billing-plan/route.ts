import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";

const BillingPlanSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Plan name is required").max(120),
  provider: z.string().min(1).default("gemini"),
  model: z.string().optional().nullable(),
  currency: z.string().min(1).max(10).default("USD"),
  billingMode: z
    .enum(["PER_TOKEN", "MONTHLY_SUBSCRIPTION", "HYBRID"])
    .default("PER_TOKEN"),
  inputCostPerMillion: z.coerce.number().min(0).default(0),
  outputCostPerMillion: z.coerce.number().min(0).default(0),
  costPerToken: z.coerce.number().min(0).default(0),
  monthlyBaseFee: z.coerce.number().min(0).default(0),
  includedMonthlyTokens: z.union([z.coerce.number().int().min(0), z.null()]).optional(),
  planDocumentName: z.string().optional().nullable(),
  planDocumentUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await requireRole("ADMIN");
    const plan = await prisma.aiBillingPlan.findFirst({
      where: { isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ plan });
  } catch (error: any) {
    console.error("GET /api/admin/ai-usage/billing-plan error:", error);
    const status = error?.statusCode || (error?.message === "Unauthorized" ? 401 : 500);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch AI billing plan" },
      { status }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireRole("ADMIN");
    const body = await request.json();
    const parsed = BillingPlanSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.issues.map((i) => i.message),
        },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const existing = d.id
      ? await prisma.aiBillingPlan.findUnique({ where: { id: d.id } })
      : await prisma.aiBillingPlan.findFirst({
          where: { isActive: true },
          orderBy: { updatedAt: "desc" },
        });

    const payload = {
      name: d.name.trim(),
      provider: d.provider.trim(),
      model: d.model?.trim() || null,
      currency: d.currency.trim().toUpperCase(),
      billingMode: d.billingMode,
      inputCostPerMillion: d.inputCostPerMillion,
      outputCostPerMillion: d.outputCostPerMillion,
      costPerToken: d.costPerToken,
      monthlyBaseFee: d.monthlyBaseFee,
      includedMonthlyTokens: d.includedMonthlyTokens ?? null,
      planDocumentName: d.planDocumentName?.trim() || null,
      planDocumentUrl: d.planDocumentUrl?.trim() || null,
      notes: d.notes?.trim() || null,
      isActive: true,
      updatedById: session.userId,
    };

    const plan = existing
      ? await prisma.aiBillingPlan.update({
          where: { id: existing.id },
          data: payload,
        })
      : await prisma.aiBillingPlan.create({
          data: payload,
        });

    await createAuditLog({
      userId: session.userId,
      action: "AI_BILLING_PLAN_UPDATED",
      entityType: "AiBillingPlan",
      entityId: plan.id,
      metadata: { name: plan.name, billingMode: plan.billingMode, currency: plan.currency },
    });

    invalidateCacheTags(CACHE_TAGS.AI_USAGE, CACHE_TAGS.DASHBOARD);

    return NextResponse.json({ success: true, plan });
  } catch (error: any) {
    console.error("PUT /api/admin/ai-usage/billing-plan error:", error);
    const status = error?.statusCode || (error?.message === "Unauthorized" ? 401 : 500);
    return NextResponse.json(
      { error: error?.message || "Failed to save AI billing plan" },
      { status }
    );
  }
}
