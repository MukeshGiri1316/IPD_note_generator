"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS, useAdminAiUsageQuery } from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiActivity,
  FiAward,
  FiCalendar,
  FiCpu,
  FiDollarSign,
  FiFileText,
  FiLayers,
  FiRefreshCw,
  FiSave,
  FiTrendingUp,
  FiUser,
  FiUsers,
  FiArrowRight,
  FiUploadCloud,
} from "react-icons/fi";

function formatNumber(n: number | null | undefined): string {
  return (n ?? 0).toLocaleString("en-US");
}

function formatDay(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatWeek(iso?: string | null): string {
  if (!iso) return "—";
  const start = new Date(iso);
  const end = new Date(start.getTime() + 6 * 86400000);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(start)} – ${fmt(end)}, ${start.getUTCFullYear()}`;
}

function formatMonth(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function AdminAiUsagePage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const { data, isLoading, isFetching, error, refetch } = useAdminAiUsageQuery();

  // Future Billing Plan Setup Form State
  const [planName, setPlanName] = useState("Gemini 2.5 Flash Pay-As-You-Go");
  const [provider, setProvider] = useState("gemini");
  const [model, setModel] = useState("gemini-2.5-flash");
  const [currency, setCurrency] = useState("USD");
  const [billingMode, setBillingMode] = useState<
    "PER_TOKEN" | "MONTHLY_SUBSCRIPTION" | "HYBRID"
  >("PER_TOKEN");
  const [inputCostPerMillion, setInputCostPerMillion] = useState("0.15");
  const [outputCostPerMillion, setOutputCostPerMillion] = useState("0.60");
  const [costPerToken, setCostPerToken] = useState("0");
  const [monthlyBaseFee, setMonthlyBaseFee] = useState("0");
  const [includedMonthlyTokens, setIncludedMonthlyTokens] = useState("");
  const [planDocumentName, setPlanDocumentName] = useState("");
  const [planDocumentUrl, setPlanDocumentUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    const plan = data?.activePlan;
    if (!plan) return;
    setPlanName(plan.name || "Default AI Plan");
    setProvider(plan.provider || "gemini");
    setModel(plan.model || "");
    setCurrency(plan.currency || "USD");
    setBillingMode(plan.billingMode || "PER_TOKEN");
    setInputCostPerMillion(String(plan.inputCostPerMillion ?? 0));
    setOutputCostPerMillion(String(plan.outputCostPerMillion ?? 0));
    setCostPerToken(String(plan.costPerToken ?? 0));
    setMonthlyBaseFee(String(plan.monthlyBaseFee ?? 0));
    setIncludedMonthlyTokens(
      plan.includedMonthlyTokens !== null && plan.includedMonthlyTokens !== undefined
        ? String(plan.includedMonthlyTokens)
        : ""
    );
    setPlanDocumentName(plan.planDocumentName || "");
    setPlanDocumentUrl(plan.planDocumentUrl || "");
    setNotes(plan.notes || "");
  }, [data?.activePlan]);

  // Live preview cost calculation as Admin edits rate inputs before saving
  const liveCostPreview = useMemo(() => {
    const monthTokens = data?.summary?.monthTokens ?? 0;
    const monthPrompt = data?.summary?.monthPromptTokens ?? 0;
    const monthCompletion = data?.summary?.monthCompletionTokens ?? 0;
    const now = new Date();
    const daysElapsed = Math.max(1, now.getUTCDate());
    const daysInMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)
    ).getUTCDate();
    const projectedTokens = Math.round((monthTokens / daysElapsed) * daysInMonth);

    const baseFee = Number(monthlyBaseFee) || 0;
    const inPer1M = Number(inputCostPerMillion) || 0;
    const outPer1M = Number(outputCostPerMillion) || 0;
    const flatPerTk = Number(costPerToken) || 0;
    const included = includedMonthlyTokens.trim()
      ? Math.max(0, parseInt(includedMonthlyTokens, 10) || 0)
      : 0;

    const calcFor = (pTk: number, cTk: number, tTk: number) => {
      const billable = included > 0 ? Math.max(0, tTk - included) : tTk;
      if (billingMode === "MONTHLY_SUBSCRIPTION" && billable === 0) return baseFee;
      if (
        billingMode === "MONTHLY_SUBSCRIPTION" &&
        inPer1M <= 0 &&
        outPer1M <= 0 &&
        flatPerTk <= 0
      ) {
        return baseFee;
      }
      const factor = tTk > 0 && included > 0 ? billable / tTk : tTk > 0 ? 1 : 0;
      const usage =
        inPer1M > 0 || outPer1M > 0
          ? ((pTk * factor) / 1_000_000) * inPer1M +
            ((cTk * factor) / 1_000_000) * outPer1M
          : billable * flatPerTk;
      return baseFee + usage;
    };

    const projScale = monthTokens > 0 ? projectedTokens / monthTokens : 0;
    return {
      currentCost: calcFor(monthPrompt, monthCompletion, monthTokens),
      projectedCost: calcFor(
        Math.round(monthPrompt * projScale),
        Math.round(monthCompletion * projScale),
        projectedTokens
      ),
      projectedTokens,
    };
  }, [
    data?.summary?.monthTokens,
    data?.summary?.monthPromptTokens,
    data?.summary?.monthCompletionTokens,
    billingMode,
    inputCostPerMillion,
    outputCostPerMillion,
    costPerToken,
    monthlyBaseFee,
    includedMonthlyTokens,
  ]);

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planName.trim()) {
      feedback.warning("Plan name is required");
      return;
    }

    try {
      setSavingPlan(true);
      const res = await fetch("/api/admin/ai-usage/billing-plan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: data?.activePlan?.id,
          name: planName.trim(),
          provider,
          model: model.trim() || null,
          currency: currency.trim() || "USD",
          billingMode,
          inputCostPerMillion: Number(inputCostPerMillion) || 0,
          outputCostPerMillion: Number(outputCostPerMillion) || 0,
          costPerToken: Number(costPerToken) || 0,
          monthlyBaseFee: Number(monthlyBaseFee) || 0,
          includedMonthlyTokens: includedMonthlyTokens.trim()
            ? parseInt(includedMonthlyTokens, 10)
            : null,
          planDocumentName: planDocumentName.trim() || null,
          planDocumentUrl: planDocumentUrl.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to save AI billing plan");
      }

      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminAiUsage });
      feedback.success("AI billing plan & cost setup saved");
    } catch (err: any) {
      feedback.error(err?.message || "Failed to save billing plan");
    } finally {
      setSavingPlan(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
        <Navbar />
        <main className="flex-1 min-w-0">
          <PageSkeleton layout="dashboard" />
        </main>
      </div>
    );
  }

  const summary = data?.summary || {
    todayTokens: 0,
    todayCalls: 0,
    weekTokens: 0,
    weekCalls: 0,
    monthTokens: 0,
    monthPromptTokens: 0,
    monthCompletionTokens: 0,
    monthCalls: 0,
    allTimeTokens: 0,
    allTimePromptTokens: 0,
    allTimeCompletionTokens: 0,
    allTimeCalls: 0,
    cachedCalls: 0,
  };
  const peaks = data?.peaks || { day: null, week: null, month: null };
  const highestPatient = data?.highestPatient || null;
  const highestDocument = data?.highestDocument || null;
  const highestAvgTemplate = data?.highestAvgTemplate || null;
  const overallTemplateAvg = data?.overallTemplateAvg ?? 0;
  const templateComparison: any[] = data?.templateComparison || [];
  const topDocuments: any[] = data?.topDocuments || [];
  const topPatients: any[] = data?.topPatients || [];
  const dailyTrend: any[] = data?.dailyTrend || [];
  const monthlyTrend: any[] = data?.monthlyTrend || [];
  const recentLogs: any[] = data?.recentLogs || [];

  const maxTemplateAvg = Math.max(
    1,
    ...templateComparison.map((t) => Number(t.avgTokensPerRun) || 0)
  );
  const maxDailyTokens = Math.max(
    1,
    ...dailyTrend.map((d) => Number(d.tokens) || 0)
  );
  const maxMonthlyTokens = Math.max(
    1,
    ...monthlyTrend.map((m) => Number(m.tokens) || 0)
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-200 shrink-0">
              <FiCpu className="w-6 h-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200">
                Admin Telemetry &amp; FinOps
              </span>
              <h1 className="text-2xl font-bold tracking-tight mt-1.5">
                AI Token Usage &amp; Cost Analytics
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Track daily, weekly, and monthly LLM token consumption, peak periods, patient/document leaders, template averages, and monthly cost setup.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/90 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
            >
              <FiRefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span>{isFetching ? "Refreshing..." : "Refresh Stats"}</span>
            </button>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white shadow transition-colors"
            >
              <span>Dashboard Overview</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {error && (
          <StatusBar
            variant="error"
            critical
            title="Failed to load AI usage metrics"
            message={error instanceof Error ? error.message : "Unknown error"}
          />
        )}

        {/* Section 1: Daily / Weekly / Monthly / All-Time Totals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Today&apos;s Tokens
              </span>
              <FiActivity className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
              {formatNumber(summary.todayTokens)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {formatNumber(summary.todayCalls)} live AI requests today
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Weekly Tokens
              </span>
              <FiCalendar className="w-4 h-4 text-cyan-600" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
              {formatNumber(summary.weekTokens)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {formatNumber(summary.weekCalls)} AI calls this week
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Monthly Tokens
              </span>
              <FiTrendingUp className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="text-3xl font-extrabold text-indigo-700 mt-2 font-mono">
              {formatNumber(summary.monthTokens)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              In: {formatNumber(summary.monthPromptTokens)} • Out:{" "}
              {formatNumber(summary.monthCompletionTokens)}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                All-Time Usage
              </span>
              <FiCpu className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-3xl font-extrabold text-slate-900 mt-2 font-mono">
              {formatNumber(summary.allTimeTokens)}
            </p>
            <p className="text-xs text-emerald-700 font-medium mt-1">
              {formatNumber(summary.cachedCalls)} zero-AI cache/protocol hits
            </p>
          </div>
        </div>

        {/* Section 2: Peak Usage Periods (Highest Day / Week / Month) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center gap-2 mb-4">
            <FiAward className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Peak AI Usage Periods
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4">
              <span className="text-[11px] font-bold uppercase text-amber-800 block">
                Highest Usage Day
              </span>
              <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                {peaks.day ? `${formatNumber(peaks.day.tokens)} tokens` : "No data yet"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {peaks.day
                  ? `${formatDay(peaks.day.date)} (${peaks.day.calls} AI calls)`
                  : "Generate notes to record daily peaks"}
              </p>
            </div>

            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4">
              <span className="text-[11px] font-bold uppercase text-blue-800 block">
                Highest Usage Week
              </span>
              <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                {peaks.week ? `${formatNumber(peaks.week.tokens)} tokens` : "No data yet"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {peaks.week
                  ? `${formatWeek(peaks.week.date)} (${peaks.week.calls} AI calls)`
                  : "No weekly usage yet"}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4">
              <span className="text-[11px] font-bold uppercase text-indigo-800 block">
                Highest Usage Month
              </span>
              <p className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                {peaks.month ? `${formatNumber(peaks.month.tokens)} tokens` : "No data yet"}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {peaks.month
                  ? `${formatMonth(peaks.month.date)} (${peaks.month.calls} AI calls)`
                  : "No monthly usage yet"}
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Highest Consumer Spotlight (Patient, Document + Creator, Template Average) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Highest Patient */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-800 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded-full">
                  Highest Token Patient
                </span>
                <FiUsers className="w-4 h-4 text-cyan-600" />
              </div>

              {highestPatient ? (
                <>
                  <h3 className="text-lg font-bold text-slate-900">
                    {highestPatient.name}
                  </h3>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">
                    Reg. No: {highestPatient.patientNumber}
                  </p>
                  <p className="text-2xl font-extrabold text-cyan-700 mt-3 font-mono">
                    {formatNumber(highestPatient.tokens)} tokens
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Across {highestPatient.docCount} document/run(s) ({highestPatient.calls} AI calls)
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-400 py-4">
                  No patient AI token usage recorded yet.
                </p>
              )}
            </div>

            {highestPatient && (
              <Link
                href={`/patients/${highestPatient.id}`}
                className="mt-4 pt-3 border-t border-slate-100 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                <span>Open Patient Profile</span>
                <FiArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {/* Highest Document + Creator */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                  Highest Token Document
                </span>
                <FiFileText className="w-4 h-4 text-blue-600" />
              </div>

              {highestDocument ? (
                <>
                  <h3 className="text-lg font-bold text-slate-900 truncate">
                    {highestDocument.templateName}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Patient: <strong>{highestDocument.patient.name}</strong> •{" "}
                    <span className="font-mono">{highestDocument.ipdNumber}</span>
                  </p>
                  <p className="text-2xl font-extrabold text-blue-700 mt-3 font-mono">
                    {formatNumber(highestDocument.totalTokens)} tokens
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-700">
                    <FiUser className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      Created by <strong>{highestDocument.createdBy.name}</strong>
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400 py-4">
                  No saved documents with AI token usage yet.
                </p>
              )}
            </div>

            {highestDocument && (
              <Link
                href={`/documents/${highestDocument.id}`}
                className="mt-4 pt-3 border-t border-slate-100 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                <span>Inspect Document</span>
                <FiArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {/* Highest Average Template */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-800 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full">
                  Highest Avg Tokens Template
                </span>
                <FiLayers className="w-4 h-4 text-purple-600" />
              </div>

              {highestAvgTemplate ? (
                <>
                  <h3 className="text-lg font-bold text-slate-900 truncate">
                    {highestAvgTemplate.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {highestAvgTemplate.runCount} run(s) • Total{" "}
                    {formatNumber(highestAvgTemplate.totalTokens)} tokens
                  </p>
                  <p className="text-2xl font-extrabold text-purple-700 mt-3 font-mono">
                    {formatNumber(highestAvgTemplate.avgTokensPerRun)} avg/doc
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {overallTemplateAvg > 0
                      ? `${
                          highestAvgTemplate.avgTokensPerRun >= overallTemplateAvg
                            ? "+"
                            : ""
                        }${Math.round(
                          ((highestAvgTemplate.avgTokensPerRun - overallTemplateAvg) /
                            overallTemplateAvg) *
                            100
                        )}% vs all-template avg (${formatNumber(overallTemplateAvg)})`
                      : "Only template with AI generations so far"}
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-400 py-4">
                  No template AI averages recorded yet.
                </p>
              )}
            </div>

            <Link
              href="/admin/templates"
              className="mt-4 pt-3 border-t border-slate-100 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              <span>Manage Templates</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Section 4: Template Average Tokens Comparison */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Average AI Tokens by Template (Comparison)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compares average tokens consumed per document/generation across all active templates
              </p>
            </div>
            {overallTemplateAvg > 0 && (
              <span className="text-xs font-mono font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-1">
                Overall Template Avg: {formatNumber(overallTemplateAvg)} tokens
              </span>
            )}
          </div>

          {templateComparison.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No template AI token usage recorded yet. Generate notes with AI to compare templates here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-6 py-3 text-left">Template</th>
                    <th className="px-4 py-3 text-right">Docs / Runs</th>
                    <th className="px-4 py-3 text-right">AI Calls</th>
                    <th className="px-4 py-3 text-right">Total Tokens</th>
                    <th className="px-4 py-3 text-right">Avg Tokens / Run</th>
                    <th className="px-6 py-3 text-left w-64">Relative Comparison</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {templateComparison.map((tpl, idx) => {
                    const barPct = Math.max(
                      4,
                      Math.round((tpl.avgTokensPerRun / maxTemplateAvg) * 100)
                    );
                    const diffPct =
                      overallTemplateAvg > 0
                        ? Math.round(
                            ((tpl.avgTokensPerRun - overallTemplateAvg) /
                              overallTemplateAvg) *
                              100
                          )
                        : 0;

                    return (
                      <tr key={tpl.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                                idx === 0
                                  ? "bg-purple-100 text-purple-800"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div>
                              <p className="font-bold text-slate-900">{tpl.name}</p>
                              <p className="text-[10px] text-slate-400 uppercase">
                                {tpl.category}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-700">
                          {formatNumber(tpl.runCount)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-slate-500">
                          {formatNumber(tpl.aiCalls)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-800">
                          {formatNumber(tpl.totalTokens)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-purple-700">
                          {formatNumber(tpl.avgTokensPerRun)}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  idx === 0 ? "bg-purple-600" : "bg-blue-500"
                                }`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-slate-500 w-14 text-right">
                              {diffPct >= 0 ? `+${diffPct}%` : `${diffPct}%`}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section 5: Top Documents (with Creator User) & Top Patients */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Documents Leaderboard */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-bold text-slate-900">
                Top Documents by AI Token Usage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Includes the patient record and the user who created the document
              </p>
            </div>
            {topDocuments.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No saved documents with AI tokens yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topDocuments.map((doc, idx) => (
                  <div
                    key={doc.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          #{idx + 1}
                        </span>
                        <Link
                          href={`/documents/${doc.id}`}
                          className="text-xs font-bold text-blue-700 hover:underline truncate"
                        >
                          {doc.templateName}
                        </Link>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                        Patient: <strong>{doc.patient.name}</strong> ({doc.ipdNumber}) • By{" "}
                        <strong className="text-slate-800">{doc.createdBy.name}</strong>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-bold text-slate-900">
                        {formatNumber(doc.totalTokens)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {formatDay(doc.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Patients Leaderboard */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="text-sm font-bold text-slate-900">
                Top Patients by AI Token Usage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cumulative AI tokens used across admissions &amp; regenerations per patient
              </p>
            </div>
            {topPatients.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No patient AI token data recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {topPatients.map((pt, idx) => (
                  <div
                    key={pt.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          #{idx + 1}
                        </span>
                        <Link
                          href={`/patients/${pt.id}`}
                          className="text-xs font-bold text-cyan-800 hover:underline truncate"
                        >
                          {pt.name}
                        </Link>
                        <span className="text-[10px] font-mono text-slate-400">
                          {pt.patientNumber}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {pt.docCount} document/run(s) • {pt.calls} AI call(s)
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono font-bold text-slate-900">
                        {formatNumber(pt.tokens)} tokens
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 6: Daily (14d) & Monthly (6m) Trends */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 mb-1">
              Daily Token Trend (Last 14 Days)
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Tracks daily token spikes across active shifts
            </p>
            {dailyTrend.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No daily AI usage recorded in the last 14 days.
              </p>
            ) : (
              <div className="flex items-end gap-2 h-36 pt-4">
                {dailyTrend.map((d) => {
                  const pct = Math.max(8, Math.round((d.tokens / maxDailyTokens) * 100));
                  const label = new Date(d.date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  });
                  return (
                    <div
                      key={d.date}
                      className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group"
                      title={`${label}: ${formatNumber(d.tokens)} tokens (${d.calls} calls)`}
                    >
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          className="w-full max-w-[26px] rounded-t-md bg-blue-600 group-hover:bg-indigo-600 transition-colors"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-slate-500 mt-1.5 truncate max-w-full">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 mb-1">
              Monthly Token Trend (Last 6 Months)
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Long-term token volume across billing cycles
            </p>
            {monthlyTrend.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No monthly AI usage recorded in the last 6 months.
              </p>
            ) : (
              <div className="flex items-end gap-3 h-36 pt-4">
                {monthlyTrend.map((m) => {
                  const pct = Math.max(8, Math.round((m.tokens / maxMonthlyTokens) * 100));
                  const label = new Date(m.date).toLocaleDateString("en-US", {
                    month: "short",
                    year: "2-digit",
                    timeZone: "UTC",
                  });
                  return (
                    <div
                      key={m.date}
                      className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group"
                      title={`${label}: ${formatNumber(m.tokens)} tokens (${m.calls} calls)`}
                    >
                      <div className="w-full flex items-end justify-center flex-1">
                        <div
                          className="w-full max-w-[40px] rounded-t-md bg-indigo-600 group-hover:bg-purple-600 transition-colors"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-600 mt-1.5 truncate">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Section 7: Future Setup — AI Plan & Estimated Monthly Cost Calculator */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <FiDollarSign className="w-5 h-5 text-emerald-400" />
              <div>
                <h2 className="text-sm font-bold">
                  AI Plan &amp; Monthly Cost Estimator (Future Billing Setup)
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Configure your active AI plan or cost-per-token rates to estimate monthly spend from live token statistics.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-200 self-start sm:self-center">
              Setup Foundation
            </span>
          </div>

          <form onSubmit={handleSavePlan} className="p-6 space-y-5">
            {/* Live Estimate Preview Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <span className="text-[11px] font-bold uppercase text-emerald-800 block">
                  Estimated Spend (Month-To-Date)
                </span>
                <p className="text-2xl font-extrabold text-emerald-900 mt-1 font-mono">
                  {currency} {liveCostPreview.currentCost.toFixed(4)}
                </p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  Based on {formatNumber(summary.monthTokens)} tokens used this month
                </p>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <span className="text-[11px] font-bold uppercase text-blue-800 block">
                  Projected End-of-Month Cost
                </span>
                <p className="text-2xl font-extrabold text-blue-900 mt-1 font-mono">
                  {currency} {liveCostPreview.projectedCost.toFixed(4)}
                </p>
                <p className="text-[11px] text-blue-700 mt-0.5">
                  Run-rate ~{formatNumber(liveCostPreview.projectedTokens)} tokens/mo
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <span className="text-[11px] font-bold uppercase text-slate-600 block">
                  Current Billing Basis
                </span>
                <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                  {planName || "Untitled Plan"}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Mode: {billingMode.replace(/_/g, " ")} • Provider: {provider.toUpperCase()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  AI Plan Name *
                </label>
                <input
                  type="text"
                  required
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g. Gemini 2.5 Flash Pay-As-You-Go"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  AI Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="custom">Custom / Enterprise</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Billing Mode
                </label>
                <select
                  value={billingMode}
                  onChange={(e) =>
                    setBillingMode(
                      e.target.value as
                        | "PER_TOKEN"
                        | "MONTHLY_SUBSCRIPTION"
                        | "HYBRID"
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                >
                  <option value="PER_TOKEN">Pay Per Token</option>
                  <option value="HYBRID">Monthly Base + Token Overage</option>
                  <option value="MONTHLY_SUBSCRIPTION">Fixed Monthly Subscription</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Currency Code
                </label>
                <input
                  type="text"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                  placeholder="USD or INR"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Input Cost / 1M Tokens ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={inputCostPerMillion}
                  onChange={(e) => setInputCostPerMillion(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Output Cost / 1M Tokens ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={outputCostPerMillion}
                  onChange={(e) => setOutputCostPerMillion(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Flat Cost / Token (Optional fallback)
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={costPerToken}
                  onChange={(e) => setCostPerToken(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Monthly Base Fee ({currency})
                </label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={monthlyBaseFee}
                  onChange={(e) => setMonthlyBaseFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Included Tokens / Month (Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={includedMonthlyTokens}
                  onChange={(e) => setIncludedMonthlyTokens(e.target.value)}
                  placeholder="Leave blank if none"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Model Name
                </label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g. gemini-2.5-flash"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                  <FiUploadCloud className="w-3.5 h-3.5 text-slate-500" />
                  <span>Plan Reference Name / Invoice URL (Future Plan Upload)</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={planDocumentName}
                    onChange={(e) => setPlanDocumentName(e.target.value)}
                    placeholder="Plan label (e.g. Google AI Tier 1 PDF)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={planDocumentUrl}
                    onChange={(e) => setPlanDocumentUrl(e.target.value)}
                    placeholder="Optional plan document URL"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <p className="text-[11px] text-slate-500">
                Saving persists the active billing configuration in <span className="font-mono">AiBillingPlan</span> so future invoices/plan uploads &amp; monthly cost dashboards compute automatically.
              </p>
              <button
                type="submit"
                disabled={savingPlan}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-50 cursor-pointer shrink-0"
              >
                {savingPlan ? (
                  <Loader variant="inline" size="xs" color="white" label="Saving Setup..." />
                ) : (
                  <>
                    <FiSave className="w-3.5 h-3.5" />
                    <span>Save Plan &amp; Rate Setup</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Section 8: Recent AI Generation Audit Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-bold text-slate-900">
              Recent AI Generation Events
            </h2>
          </div>
          {recentLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No AI generation events recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-5 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">User</th>
                    <th className="px-4 py-3 text-left">Patient</th>
                    <th className="px-4 py-3 text-left">Template</th>
                    <th className="px-4 py-3 text-left">Model / Op</th>
                    <th className="px-5 py-3 text-right">Tokens (In / Out / Total)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {log.user?.name || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {log.patient ? (
                          <Link
                            href={`/patients/${log.patient.id}`}
                            className="text-blue-700 hover:underline font-medium"
                          >
                            {log.patient.name}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {log.template?.name || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-[11px] text-slate-600">
                          {log.model}
                        </span>{" "}
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {log.operation}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono">
                        {log.isCached ? (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                            0 (Cached/Protocol)
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-900">
                            {formatNumber(log.promptTokens)} /{" "}
                            {formatNumber(log.completionTokens)} /{" "}
                            <span className="text-indigo-700">
                              {formatNumber(log.totalTokens)}
                            </span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
