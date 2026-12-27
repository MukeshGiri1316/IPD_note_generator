"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import {
  QUERY_KEYS,
  useAdminDepartmentsQuery,
  useAdminDiagnosesQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiActivity,
  FiEdit2,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiX,
  FiZap,
} from "react-icons/fi";

interface DiagnosisRow {
  id: string;
  name: string;
  icdCode: string | null;
  departmentId: string;
  commonSymptoms: string[] | null;
  typicalFindings: string | null;
  typicalTreatment: string | null;
  clinicalSummaryTemplate: string | null;
  defaultSecondary: string | null;
  isActive: boolean;
  department?: { id: string; name: string; code: string | null };
  _count?: { admissions: number };
}

export default function AdminDiagnosesPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const [deptFilter, setDeptFilter] = useState("");
  const [search, setSearch] = useState("");

  const { data: deptData } = useAdminDepartmentsQuery();
  const departments: Array<{ id: string; name: string; isActive: boolean }> =
    deptData?.departments || [];

  const { data: diagData, isLoading, error } = useAdminDiagnosesQuery(deptFilter || undefined);
  const allDiagnoses: DiagnosisRow[] = diagData?.diagnoses || [];

  const diagnoses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allDiagnoses;
    return allDiagnoses.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.icdCode || "").toLowerCase().includes(q) ||
        (d.commonSymptoms || []).some((s) => s.toLowerCase().includes(q))
    );
  }, [allDiagnoses, search]);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<DiagnosisRow | null>(null);
  const [name, setName] = useState("");
  const [icdCode, setIcdCode] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [commonSymptoms, setCommonSymptoms] = useState<string[]>([]);
  const [symptomInput, setSymptomInput] = useState("");
  const [typicalFindings, setTypicalFindings] = useState("");
  const [typicalTreatment, setTypicalTreatment] = useState("");
  const [clinicalSummaryTemplate, setClinicalSummaryTemplate] = useState("");
  const [defaultSecondary, setDefaultSecondary] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "diagnoses"] });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminDepartments });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
  };

  const openCreate = () => {
    setEditing(null);
    setName("");
    setIcdCode("");
    setDepartmentId(deptFilter || departments.find((d) => d.isActive)?.id || departments[0]?.id || "");
    setCommonSymptoms([]);
    setSymptomInput("");
    setTypicalFindings("");
    setTypicalTreatment("");
    setClinicalSummaryTemplate("");
    setDefaultSecondary("");
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEdit = (d: DiagnosisRow) => {
    setEditing(d);
    setName(d.name);
    setIcdCode(d.icdCode || "");
    setDepartmentId(d.departmentId);
    setCommonSymptoms(Array.isArray(d.commonSymptoms) ? d.commonSymptoms : []);
    setSymptomInput("");
    setTypicalFindings(d.typicalFindings || "");
    setTypicalTreatment(d.typicalTreatment || "");
    setClinicalSummaryTemplate(d.clinicalSummaryTemplate || "");
    setDefaultSecondary(d.defaultSecondary || "");
    setIsActive(d.isActive);
    setIsModalOpen(true);
  };

  const handleAddSymptoms = () => {
    const raw = symptomInput.trim();
    if (!raw) return;
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && !commonSymptoms.includes(s));
    if (parts.length > 0) {
      setCommonSymptoms((prev) => [...prev, ...parts]);
    }
    setSymptomInput("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !departmentId) {
      feedback.warning("Diagnosis Name and Department are required");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(
        editing ? `/api/admin/diagnoses/${editing.id}` : "/api/admin/diagnoses",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            icdCode: icdCode.trim() || null,
            departmentId,
            commonSymptoms,
            typicalFindings: typicalFindings.trim() || null,
            typicalTreatment: typicalTreatment.trim() || null,
            clinicalSummaryTemplate: clinicalSummaryTemplate.trim() || null,
            defaultSecondary: defaultSecondary.trim() || null,
            isActive,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save diagnosis");

      invalidateAll();
      feedback.success(
        editing ? `Diagnosis "${name.trim()}" updated` : `Diagnosis "${name.trim()}" added`
      );
      setIsModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (d: DiagnosisRow) => {
    const ok = await feedback.confirm({
      title: "Delete Diagnosis",
      message: `Are you sure you want to delete "${d.name}" (${d.department?.name || ""})?`,
      confirmText: "Delete Diagnosis",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/diagnoses/${d.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete diagnosis");

      invalidateAll();
      feedback.success(`Diagnosis "${d.name}" deleted`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 mb-2">
              <FiActivity className="w-3.5 h-3.5" />
              Department-Bound Clinical Catalog
            </span>
            <h1 className="text-2xl font-bold">Diagnoses &amp; Common Symptoms</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Bind diagnoses, common symptoms, and clinical protocols to each department to prevent misdiagnosis and reduce AI token consumption.
            </p>
          </div>

          <button
            onClick={openCreate}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 shadow transition-colors self-start sm:self-auto cursor-pointer"
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Diagnosis</span>
          </button>
        </div>

        {departments.length === 0 && (
          <StatusBar
            variant="warning"
            title="No Departments"
            message="Add at least one Department first so diagnoses can be bound strictly to a specialty."
            actionLabel="Go to Departments →"
            onAction={() => {
              window.location.href = "/admin/departments";
            }}
          />
        )}

        {error && (
          <StatusBar
            variant="error"
            critical
            title="Could not load diagnoses"
            message={error instanceof Error ? error.message : "Error loading diagnoses"}
          />
        )}

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <FiSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search diagnosis name, ICD code, or bound symptom..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="p-5">
              <SkeletonTable rows={5} cols={5} />
            </div>
          ) : diagnoses.length === 0 ? (
            <div className="p-12 text-center">
              <FiActivity className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Diagnoses Configured</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Add diagnoses with pre-bound symptoms and treatment protocols for fast, accurate note generation.
              </p>
              {departments.length > 0 ? (
                <button
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <FiPlus className="w-4 h-4" /> Add Diagnosis
                </button>
              ) : (
                <Link href="/admin/departments" className="text-xs font-semibold text-blue-600 underline">
                  Create Department First
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Diagnosis &amp; ICD</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Common Symptoms</th>
                    <th className="py-3 px-4">Zero-AI Protocol Ready</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {diagnoses.map((d) => {
                    const symptoms = Array.isArray(d.commonSymptoms) ? d.commonSymptoms : [];
                    const hasProtocol = Boolean(
                      d.clinicalSummaryTemplate || d.typicalFindings || d.typicalTreatment
                    );
                    return (
                      <tr key={d.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 text-sm">{d.name}</div>
                          {d.icdCode && (
                            <span className="inline-block mt-0.5 font-mono text-[10px] rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                              ICD: {d.icdCode}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            {d.department?.name || "—"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          {symptoms.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {symptoms.map((sym) => (
                                <span
                                  key={sym}
                                  className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-medium text-indigo-800"
                                >
                                  {sym}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No symptoms added</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {hasProtocol ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <FiZap className="w-3 h-3" /> Fast Protocol Ready
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Symptoms Only</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5">
                          <button
                            onClick={() => openEdit(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <FiEdit2 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <FiTrash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
            <form
              onSubmit={handleSave}
              className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editing ? "Edit Diagnosis & Symptoms" : "Add Department-Bound Diagnosis"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department *
                    </label>
                    <select
                      required
                      value={departmentId}
                      onChange={(e) => setDepartmentId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Choose Department --</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2 grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Diagnosis Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Acute Appendicitis"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ICD Code
                      </label>
                      <input
                        type="text"
                        value={icdCode}
                        onChange={(e) => setIcdCode(e.target.value)}
                        placeholder="K35.80"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Common Symptoms Chip Builder */}
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2.5">
                  <label className="block text-xs font-bold text-indigo-950">
                    Common Presenting Symptoms (Quick-select chips during Admission &amp; Zero-AI generation)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={symptomInput}
                      onChange={(e) => setSymptomInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSymptoms();
                        }
                      }}
                      placeholder="Type symptoms separated by commas & press Add (e.g. RIF pain, Nausea, Fever)"
                      className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddSymptoms}
                      className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      + Add Symptom
                    </button>
                  </div>
                  {commonSymptoms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {commonSymptoms.map((sym) => (
                        <span
                          key={sym}
                          className="inline-flex items-center gap-1 rounded-full bg-white border border-indigo-300 px-2.5 py-0.5 text-xs font-medium text-indigo-900"
                        >
                          <span>{sym}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCommonSymptoms((prev) => prev.filter((item) => item !== sym))
                            }
                            className="text-indigo-400 hover:text-red-600"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Typical Examination Findings (Reduces AI prompt size)
                    </label>
                    <textarea
                      rows={3}
                      value={typicalFindings}
                      onChange={(e) => setTypicalFindings(e.target.value)}
                      placeholder="Standard vitals & exam findings for this diagnosis..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Standard Treatment / Discharge Regimen
                    </label>
                    <textarea
                      rows={3}
                      value={typicalTreatment}
                      onChange={(e) => setTypicalTreatment(e.target.value)}
                      placeholder="Standard medications, IV protocol, care plan..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinical Course Summary Protocol (Enables instant 0-AI-token note generation)
                  </label>
                  <textarea
                    rows={3}
                    value={clinicalSummaryTemplate}
                    onChange={(e) => setClinicalSummaryTemplate(e.target.value)}
                    placeholder="Optional reusable inpatient hospital course template for standard cases..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Default Secondary Diagnosis (Optional)
                    </label>
                    <input
                      type="text"
                      value={defaultSecondary}
                      onChange={(e) => setDefaultSecondary(e.target.value)}
                      placeholder="e.g. Mild Dehydration"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Diagnosis Active for Selection</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 bg-slate-50 px-5 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader variant="inline" size="xs" color="white" label="Saving..." />
                  ) : (
                    <span>{editing ? "Update Diagnosis" : "Save Diagnosis"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
