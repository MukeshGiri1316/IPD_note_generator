import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { CACHE_TAGS, invalidateCacheTags } from "@/lib/cache/server-cache";
import type { AIProvider } from "./client";

export interface RecordAiUsageInput {
  userId: string;
  patientId?: string | null;
  admissionId?: string | null;
  templateId?: string | null;
  documentId?: string | null;
  provider: AIProvider | string;
  model: string;
  operation:
    | "FULL_NOTE"
    | "SECTION_REGEN"
    | "BUILDER_NOTE"
    | "BUILDER_TOKEN_REGEN"
    | string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  isCached?: boolean;
}

export interface BillingPlanConfig {
  id: string;
  name: string;
  provider: string;
  model: string | null;
  currency: string;
  billingMode: string;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
  costPerToken: number;
  monthlyBaseFee: number;
  includedMonthlyTokens: number | null;
  planDocumentName: string | null;
  planDocumentUrl: string | null;
  notes: string | null;
  isActive: boolean;
  updatedAt: Date | string;
}

export interface EstimatedMonthlyCost {
  hasPlan: boolean;
  planName: string;
  provider: string;
  currency: string;
  billingMode: string;
  currentMonthTokens: number;
  projectedMonthEndTokens: number;
  includedMonthlyTokens: number | null;
  billableTokens: number;
  monthlyBaseFee: number;
  estimatedCurrentCost: number;
  estimatedProjectedMonthlyCost: number;
}

export function calculateEstimatedMonthlyCost(params: {
  monthPromptTokens: number;
  monthCompletionTokens: number;
  monthTotalTokens: number;
  plan: BillingPlanConfig | null;
  referenceDate?: Date;
}): EstimatedMonthlyCost {
  const { monthPromptTokens, monthCompletionTokens, monthTotalTokens, plan } = params;
  const now = params.referenceDate ?? new Date();
  const daysElapsed = Math.max(1, now.getUTCDate());
  const daysInMonth = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)
  ).getUTCDate();

  const projectedMonthEndTokens = Math.round(
    (monthTotalTokens / daysElapsed) * daysInMonth
  );

  if (!plan) {
    return {
      hasPlan: false,
      planName: "No AI Billing Plan Configured",
      provider: "gemini",
      currency: "USD",
      billingMode: "PER_TOKEN",
      currentMonthTokens: monthTotalTokens,
      projectedMonthEndTokens,
      includedMonthlyTokens: null,
      billableTokens: monthTotalTokens,
      monthlyBaseFee: 0,
      estimatedCurrentCost: 0,
      estimatedProjectedMonthlyCost: 0,
    };
  }

  const included = plan.includedMonthlyTokens ?? 0;
  const baseFee = plan.monthlyBaseFee || 0;

  const computeUsageCost = (
    promptTk: number,
    completionTk: number,
    totalTk: number
  ): { usageCost: number; billableTokens: number } => {
    const billableTokens = included > 0 ? Math.max(0, totalTk - included) : totalTk;
    if (plan.billingMode === "MONTHLY_SUBSCRIPTION" && billableTokens === 0) {
      return { usageCost: 0, billableTokens: 0 };
    }
    if (
      plan.billingMode === "MONTHLY_SUBSCRIPTION" &&
      plan.inputCostPerMillion <= 0 &&
      plan.outputCostPerMillion <= 0 &&
      plan.costPerToken <= 0
    ) {
      return { usageCost: 0, billableTokens };
    }

    const overageFactor =
      totalTk > 0 && included > 0 ? billableTokens / totalTk : totalTk > 0 ? 1 : 0;

    if (plan.inputCostPerMillion > 0 || plan.outputCostPerMillion > 0) {
      const inputCost =
        ((promptTk * overageFactor) / 1_000_000) * plan.inputCostPerMillion;
      const outputCost =
        ((completionTk * overageFactor) / 1_000_000) * plan.outputCostPerMillion;
      return { usageCost: inputCost + outputCost, billableTokens };
    }

    return {
      usageCost: billableTokens * (plan.costPerToken || 0),
      billableTokens,
    };
  };

  const currentCalc = computeUsageCost(
    monthPromptTokens,
    monthCompletionTokens,
    monthTotalTokens
  );

  const projScale = monthTotalTokens > 0 ? projectedMonthEndTokens / monthTotalTokens : 0;
  const projectedCalc = computeUsageCost(
    Math.round(monthPromptTokens * projScale),
    Math.round(monthCompletionTokens * projScale),
    projectedMonthEndTokens
  );

  return {
    hasPlan: true,
    planName: plan.name,
    provider: plan.provider,
    currency: plan.currency,
    billingMode: plan.billingMode,
    currentMonthTokens: monthTotalTokens,
    projectedMonthEndTokens,
    includedMonthlyTokens: plan.includedMonthlyTokens,
    billableTokens: currentCalc.billableTokens,
    monthlyBaseFee: baseFee,
    estimatedCurrentCost: Number((baseFee + currentCalc.usageCost).toFixed(4)),
    estimatedProjectedMonthlyCost: Number(
      (baseFee + projectedCalc.usageCost).toFixed(4)
    ),
  };
}

/**
 * Persists an AI token usage record and keeps linked Document token counters synced.
 */
export async function recordAiUsage(input: RecordAiUsageInput): Promise<string> {
  const promptTokens = Math.max(0, Math.round(input.promptTokens || 0));
  const completionTokens = Math.max(0, Math.round(input.completionTokens || 0));
  const totalTokens = Math.max(
    0,
    Math.round(input.totalTokens || promptTokens + completionTokens)
  );
  const isCached = Boolean(input.isCached || totalTokens === 0);

  const created = await prisma.aiUsageLog.create({
    data: {
      userId: input.userId,
      patientId: input.patientId || null,
      admissionId: input.admissionId || null,
      templateId: input.templateId || null,
      documentId: input.documentId || null,
      provider: input.provider || "gemini",
      model: input.model || "unknown",
      operation: input.operation,
      promptTokens,
      completionTokens,
      totalTokens,
      isCached,
    },
    select: { id: true },
  });

  if (input.documentId && !isCached && totalTokens > 0) {
    await prisma.document
      .update({
        where: { id: input.documentId },
        data: {
          aiPromptTokens: { increment: promptTokens },
          aiCompletionTokens: { increment: completionTokens },
          aiTotalTokens: { increment: totalTokens },
        },
      })
      .catch(() => {});
  }

  invalidateCacheTags(
    CACHE_TAGS.AI_USAGE,
    CACHE_TAGS.DASHBOARD,
    ...(input.documentId ? [CACHE_TAGS.DOCUMENTS] : [])
  );

  return created.id;
}

/**
 * Associates pending session AI usage logs with a newly saved Document record
 * and updates its cached token totals.
 */
export async function linkUsageLogsToDocument(params: {
  usageLogIds?: string[];
  documentId: string;
  userId: string;
}): Promise<void> {
  const cleanIds = Array.from(
    new Set((params.usageLogIds || []).filter((id) => typeof id === "string" && id.trim()))
  );
  if (cleanIds.length === 0) return;

  const logs = await prisma.aiUsageLog.findMany({
    where: {
      id: { in: cleanIds },
      userId: params.userId,
      documentId: null,
    },
    select: {
      id: true,
      promptTokens: true,
      completionTokens: true,
      totalTokens: true,
      isCached: true,
    },
  });

  if (logs.length === 0) return;

  let promptSum = 0;
  let completionSum = 0;
  let totalSum = 0;
  for (const log of logs) {
    if (!log.isCached) {
      promptSum += log.promptTokens;
      completionSum += log.completionTokens;
      totalSum += log.totalTokens;
    }
  }

  await prisma.$transaction([
    prisma.aiUsageLog.updateMany({
      where: { id: { in: logs.map((l) => l.id) } },
      data: { documentId: params.documentId },
    }),
    ...(totalSum > 0
      ? [
          prisma.document.update({
            where: { id: params.documentId },
            data: {
              aiPromptTokens: { increment: promptSum },
              aiCompletionTokens: { increment: completionSum },
              aiTotalTokens: { increment: totalSum },
            },
          }),
        ]
      : []),
  ]);

  invalidateCacheTags(CACHE_TAGS.AI_USAGE, CACHE_TAGS.DASHBOARD, CACHE_TAGS.DOCUMENTS);
}

/**
 * Lightweight cached AI usage snapshot for the Dashboard.
 */
export const getDashboardAiUsageSummary = unstable_cache(
  async () => {
    const [periodRows, topDocument, topTemplateRows, activePlan] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          today_tokens: bigint;
          week_tokens: bigint;
          month_tokens: bigint;
          month_prompt_tokens: bigint;
          month_completion_tokens: bigint;
          all_time_tokens: bigint;
          month_calls: number;
          saved_zero_ai_calls: number;
        }>
      >`
        SELECT
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('day', NOW())), 0)::bigint AS today_tokens,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('week', NOW())), 0)::bigint AS week_tokens,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_tokens,
          COALESCE(SUM("promptTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_prompt_tokens,
          COALESCE(SUM("completionTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_completion_tokens,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false), 0)::bigint AS all_time_tokens,
          COUNT(*) FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW()))::int AS month_calls,
          COUNT(*) FILTER (WHERE "isCached" = true AND "createdAt" >= DATE_TRUNC('month', NOW()))::int AS saved_zero_ai_calls
        FROM "AiUsageLog"
      `,
      prisma.document.findFirst({
        where: { aiTotalTokens: { gt: 0 } },
        orderBy: { aiTotalTokens: "desc" },
        select: {
          id: true,
          aiTotalTokens: true,
          template: { select: { name: true } },
          createdBy: { select: { name: true } },
          admission: {
            select: {
              ipdNumber: true,
              patient: { select: { id: true, name: true, patientNumber: true } },
            },
          },
        },
      }),
      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          avg_tokens: number;
          run_count: number;
        }>
      >`
        SELECT
          t.id,
          t.name,
          ROUND(
            SUM(l."totalTokens")::numeric / GREATEST(COUNT(DISTINCT COALESCE(l."documentId", l.id)), 1),
            1
          )::float8 AS avg_tokens,
          COUNT(DISTINCT COALESCE(l."documentId", l.id))::int AS run_count
        FROM "AiUsageLog" l
        INNER JOIN "Template" t ON t.id = l."templateId"
        WHERE l."isCached" = false AND l."totalTokens" > 0
        GROUP BY t.id, t.name
        ORDER BY avg_tokens DESC
        LIMIT 1
      `,
      prisma.aiBillingPlan.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const stats = periodRows[0];
    const todayTokens = Number(stats?.today_tokens ?? 0);
    const weekTokens = Number(stats?.week_tokens ?? 0);
    const monthTokens = Number(stats?.month_tokens ?? 0);
    const monthPromptTokens = Number(stats?.month_prompt_tokens ?? 0);
    const monthCompletionTokens = Number(stats?.month_completion_tokens ?? 0);
    const allTimeTokens = Number(stats?.all_time_tokens ?? 0);

    const costEstimate = calculateEstimatedMonthlyCost({
      monthPromptTokens,
      monthCompletionTokens,
      monthTotalTokens: monthTokens,
      plan: activePlan,
    });

    return {
      todayTokens,
      weekTokens,
      monthTokens,
      allTimeTokens,
      monthCalls: stats?.month_calls ?? 0,
      savedZeroAiCalls: stats?.saved_zero_ai_calls ?? 0,
      topDocument: topDocument
        ? {
            id: topDocument.id,
            totalTokens: topDocument.aiTotalTokens,
            templateName: topDocument.template.name,
            createdByName: topDocument.createdBy.name,
            ipdNumber: topDocument.admission.ipdNumber,
            patientId: topDocument.admission.patient.id,
            patientName: topDocument.admission.patient.name,
          }
        : null,
      highestAvgTemplate: topTemplateRows[0]
        ? {
            id: topTemplateRows[0].id,
            name: topTemplateRows[0].name,
            avgTokens: topTemplateRows[0].avg_tokens,
            runCount: topTemplateRows[0].run_count,
          }
        : null,
      costEstimate,
    };
  },
  ["dashboard-ai-usage-v1"],
  {
    tags: [CACHE_TAGS.AI_USAGE, CACHE_TAGS.DASHBOARD, CACHE_TAGS.DOCUMENTS],
    revalidate: 60,
  }
);

/**
 * Full AI usage analytics for the dedicated Admin AI Usage console.
 * All aggregations execute directly in PostgreSQL using composite indexes.
 */
export const getAiUsageAnalytics = unstable_cache(
  async () => {
    const [
      periodRows,
      peakDayRows,
      peakWeekRows,
      peakMonthRows,
      topPatientRows,
      topDocuments,
      templateComparisonRows,
      dailyTrendRows,
      monthlyTrendRows,
      recentLogs,
      activePlan,
    ] = await Promise.all([
      prisma.$queryRaw<
        Array<{
          today_tokens: bigint;
          today_calls: number;
          week_tokens: bigint;
          week_calls: number;
          month_tokens: bigint;
          month_prompt_tokens: bigint;
          month_completion_tokens: bigint;
          month_calls: number;
          all_time_tokens: bigint;
          all_time_prompt_tokens: bigint;
          all_time_completion_tokens: bigint;
          all_time_calls: number;
          cached_calls: number;
        }>
      >`
        SELECT
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('day', NOW())), 0)::bigint AS today_tokens,
          COUNT(*) FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('day', NOW()))::int AS today_calls,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('week', NOW())), 0)::bigint AS week_tokens,
          COUNT(*) FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('week', NOW()))::int AS week_calls,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_tokens,
          COALESCE(SUM("promptTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_prompt_tokens,
          COALESCE(SUM("completionTokens") FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW())), 0)::bigint AS month_completion_tokens,
          COUNT(*) FILTER (WHERE "isCached" = false AND "createdAt" >= DATE_TRUNC('month', NOW()))::int AS month_calls,
          COALESCE(SUM("totalTokens") FILTER (WHERE "isCached" = false), 0)::bigint AS all_time_tokens,
          COALESCE(SUM("promptTokens") FILTER (WHERE "isCached" = false), 0)::bigint AS all_time_prompt_tokens,
          COALESCE(SUM("completionTokens") FILTER (WHERE "isCached" = false), 0)::bigint AS all_time_completion_tokens,
          COUNT(*) FILTER (WHERE "isCached" = false)::int AS all_time_calls,
          COUNT(*) FILTER (WHERE "isCached" = true)::int AS cached_calls
        FROM "AiUsageLog"
      `,

      prisma.$queryRaw<Array<{ period_date: Date; tokens: bigint; calls: number }>>`
        SELECT
          DATE_TRUNC('day', "createdAt") AS period_date,
          SUM("totalTokens")::bigint AS tokens,
          COUNT(*)::int AS calls
        FROM "AiUsageLog"
        WHERE "isCached" = false AND "totalTokens" > 0
        GROUP BY 1
        ORDER BY tokens DESC
        LIMIT 1
      `,

      prisma.$queryRaw<Array<{ period_date: Date; tokens: bigint; calls: number }>>`
        SELECT
          DATE_TRUNC('week', "createdAt") AS period_date,
          SUM("totalTokens")::bigint AS tokens,
          COUNT(*)::int AS calls
        FROM "AiUsageLog"
        WHERE "isCached" = false AND "totalTokens" > 0
        GROUP BY 1
        ORDER BY tokens DESC
        LIMIT 1
      `,

      prisma.$queryRaw<Array<{ period_date: Date; tokens: bigint; calls: number }>>`
        SELECT
          DATE_TRUNC('month', "createdAt") AS period_date,
          SUM("totalTokens")::bigint AS tokens,
          COUNT(*)::int AS calls
        FROM "AiUsageLog"
        WHERE "isCached" = false AND "totalTokens" > 0
        GROUP BY 1
        ORDER BY tokens DESC
        LIMIT 1
      `,

      prisma.$queryRaw<
        Array<{
          id: string;
          patient_number: string;
          name: string;
          tokens: bigint;
          calls: number;
          doc_count: number;
        }>
      >`
        SELECT
          p.id,
          p."patientNumber" AS patient_number,
          p.name,
          SUM(l."totalTokens")::bigint AS tokens,
          COUNT(l.id)::int AS calls,
          COUNT(DISTINCT COALESCE(l."documentId", l.id))::int AS doc_count
        FROM "AiUsageLog" l
        INNER JOIN "Patient" p ON p.id = l."patientId"
        WHERE l."isCached" = false AND l."totalTokens" > 0
        GROUP BY p.id, p."patientNumber", p.name
        ORDER BY tokens DESC
        LIMIT 10
      `,

      prisma.document.findMany({
        where: { aiTotalTokens: { gt: 0 } },
        orderBy: { aiTotalTokens: "desc" },
        take: 10,
        select: {
          id: true,
          noteType: true,
          status: true,
          aiPromptTokens: true,
          aiCompletionTokens: true,
          aiTotalTokens: true,
          createdAt: true,
          template: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          admission: {
            select: {
              id: true,
              ipdNumber: true,
              patient: {
                select: { id: true, name: true, patientNumber: true },
              },
            },
          },
        },
      }),

      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          category: string | null;
          total_tokens: bigint;
          prompt_tokens: bigint;
          completion_tokens: bigint;
          ai_calls: number;
          run_count: number;
          avg_tokens_per_run: number;
        }>
      >`
        SELECT
          t.id,
          t.name,
          t.category,
          SUM(l."totalTokens")::bigint AS total_tokens,
          SUM(l."promptTokens")::bigint AS prompt_tokens,
          SUM(l."completionTokens")::bigint AS completion_tokens,
          COUNT(l.id)::int AS ai_calls,
          COUNT(DISTINCT COALESCE(l."documentId", l.id))::int AS run_count,
          ROUND(
            SUM(l."totalTokens")::numeric / GREATEST(COUNT(DISTINCT COALESCE(l."documentId", l.id)), 1),
            1
          )::float8 AS avg_tokens_per_run
        FROM "AiUsageLog" l
        INNER JOIN "Template" t ON t.id = l."templateId"
        WHERE l."isCached" = false AND l."totalTokens" > 0
        GROUP BY t.id, t.name, t.category
        ORDER BY avg_tokens_per_run DESC
      `,

      prisma.$queryRaw<Array<{ bucket: Date; tokens: bigint; calls: number }>>`
        SELECT
          DATE_TRUNC('day', "createdAt") AS bucket,
          SUM("totalTokens")::bigint AS tokens,
          COUNT(*)::int AS calls
        FROM "AiUsageLog"
        WHERE "isCached" = false AND "createdAt" >= NOW() - INTERVAL '14 days'
        GROUP BY 1
        ORDER BY bucket ASC
      `,

      prisma.$queryRaw<Array<{ bucket: Date; tokens: bigint; calls: number }>>`
        SELECT
          DATE_TRUNC('month', "createdAt") AS bucket,
          SUM("totalTokens")::bigint AS tokens,
          COUNT(*)::int AS calls
        FROM "AiUsageLog"
        WHERE "isCached" = false AND "createdAt" >= NOW() - INTERVAL '6 months'
        GROUP BY 1
        ORDER BY bucket ASC
      `,

      prisma.aiUsageLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          provider: true,
          model: true,
          operation: true,
          promptTokens: true,
          completionTokens: true,
          totalTokens: true,
          isCached: true,
          createdAt: true,
          user: { select: { name: true, role: true } },
          patient: { select: { id: true, name: true, patientNumber: true } },
          template: { select: { name: true } },
          document: { select: { id: true } },
        },
      }),

      prisma.aiBillingPlan.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const s = periodRows[0];
    const summary = {
      todayTokens: Number(s?.today_tokens ?? 0),
      todayCalls: s?.today_calls ?? 0,
      weekTokens: Number(s?.week_tokens ?? 0),
      weekCalls: s?.week_calls ?? 0,
      monthTokens: Number(s?.month_tokens ?? 0),
      monthPromptTokens: Number(s?.month_prompt_tokens ?? 0),
      monthCompletionTokens: Number(s?.month_completion_tokens ?? 0),
      monthCalls: s?.month_calls ?? 0,
      allTimeTokens: Number(s?.all_time_tokens ?? 0),
      allTimePromptTokens: Number(s?.all_time_prompt_tokens ?? 0),
      allTimeCompletionTokens: Number(s?.all_time_completion_tokens ?? 0),
      allTimeCalls: s?.all_time_calls ?? 0,
      cachedCalls: s?.cached_calls ?? 0,
    };

    const templateComparison = templateComparisonRows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category || "GENERAL",
      totalTokens: Number(row.total_tokens),
      promptTokens: Number(row.prompt_tokens),
      completionTokens: Number(row.completion_tokens),
      aiCalls: row.ai_calls,
      runCount: row.run_count,
      avgTokensPerRun: row.avg_tokens_per_run,
    }));

    const overallTemplateAvg =
      templateComparison.length > 0
        ? Number(
            (
              templateComparison.reduce((acc, item) => acc + item.avgTokensPerRun, 0) /
              templateComparison.length
            ).toFixed(1)
          )
        : 0;

    const topPatients = topPatientRows.map((row) => ({
      id: row.id,
      patientNumber: row.patient_number,
      name: row.name,
      tokens: Number(row.tokens),
      calls: row.calls,
      docCount: row.doc_count,
    }));

    const formattedTopDocs = topDocuments.map((doc) => ({
      id: doc.id,
      noteType: doc.noteType,
      status: doc.status,
      promptTokens: doc.aiPromptTokens,
      completionTokens: doc.aiCompletionTokens,
      totalTokens: doc.aiTotalTokens,
      createdAt: doc.createdAt.toISOString(),
      templateName: doc.template.name,
      createdBy: doc.createdBy,
      ipdNumber: doc.admission.ipdNumber,
      patient: doc.admission.patient,
    }));

    const costEstimate = calculateEstimatedMonthlyCost({
      monthPromptTokens: summary.monthPromptTokens,
      monthCompletionTokens: summary.monthCompletionTokens,
      monthTotalTokens: summary.monthTokens,
      plan: activePlan,
    });

    return {
      summary,
      peaks: {
        day: peakDayRows[0]
          ? {
              date: new Date(peakDayRows[0].period_date).toISOString(),
              tokens: Number(peakDayRows[0].tokens),
              calls: peakDayRows[0].calls,
            }
          : null,
        week: peakWeekRows[0]
          ? {
              date: new Date(peakWeekRows[0].period_date).toISOString(),
              tokens: Number(peakWeekRows[0].tokens),
              calls: peakWeekRows[0].calls,
            }
          : null,
        month: peakMonthRows[0]
          ? {
              date: new Date(peakMonthRows[0].period_date).toISOString(),
              tokens: Number(peakMonthRows[0].tokens),
              calls: peakMonthRows[0].calls,
            }
          : null,
      },
      highestPatient: topPatients[0] || null,
      topPatients,
      highestDocument: formattedTopDocs[0] || null,
      topDocuments: formattedTopDocs,
      highestAvgTemplate: templateComparison[0] || null,
      overallTemplateAvg,
      templateComparison,
      dailyTrend: dailyTrendRows.map((d) => ({
        date: new Date(d.bucket).toISOString(),
        tokens: Number(d.tokens),
        calls: d.calls,
      })),
      monthlyTrend: monthlyTrendRows.map((m) => ({
        date: new Date(m.bucket).toISOString(),
        tokens: Number(m.tokens),
        calls: m.calls,
      })),
      recentLogs: recentLogs.map((log) => ({
        ...log,
        createdAt: log.createdAt.toISOString(),
      })),
      activePlan: activePlan
        ? {
            ...activePlan,
            updatedAt: activePlan.updatedAt.toISOString(),
          }
        : null,
      costEstimate,
    };
  },
  ["admin-ai-usage-analytics-v1"],
  {
    tags: [CACHE_TAGS.AI_USAGE, CACHE_TAGS.DOCUMENTS],
    revalidate: 30,
  }
);
