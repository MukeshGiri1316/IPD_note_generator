"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import { QUERY_KEYS, useAdminDepartmentsQuery } from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiBriefcase,
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiX,
  FiUsers,
  FiActivity,
} from "react-icons/fi";

interface DepartmentRow {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  isActive: boolean;
  _count?: {
    doctors: number;
    diagnoses: number;
    wards: number;
    admissions: number;
  };
}

export default function AdminDepartmentsPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const { data, isLoading, error } = useAdminDepartmentsQuery();
  const departments: DepartmentRow[] = data?.departments || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<DepartmentRow | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setCode("");
    setDescription("");
    setIsActive(true);
    setIsModalOpen(true);
  };

  const openEdit = (dept: DepartmentRow) => {
    setEditing(dept);
    setName(dept.name);
    setCode(dept.code || "");
    setDescription(dept.description || "");
    setIsActive(dept.isActive);
    setIsModalOpen(true);
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminDepartments });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      feedback.warning("Department name is required");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(
        editing ? `/api/admin/departments/${editing.id}` : "/api/admin/departments",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            code: code.trim() || null,
            description: description.trim() || null,
            isActive,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save department");

      invalidateAll();
      feedback.success(
        editing
          ? `Department "${name.trim()}" updated`
          : `Department "${name.trim()}" created`
      );
      setIsModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (dept: DepartmentRow) => {
    const ok = await feedback.confirm({
      title: "Delete Department",
      message: `Are you sure you want to delete "${dept.name}"?`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/departments/${dept.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete department");

      invalidateAll();
      feedback.success(`Department "${dept.name}" deleted`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-200 border border-blue-400/30 mb-2">
              <FiBriefcase className="w-3.5 h-3.5" />
              Hospital Departments
            </span>
            <h1 className="text-2xl font-bold">Departments Master</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Manage clinical departments used to organize consultant doctors, diagnoses, and wards.
            </p>
          </div>

          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 shadow transition-colors self-start sm:self-auto cursor-pointer"
          >
            <FiPlus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        </div>

        {error && (
          <StatusBar
            variant="error"
            critical
            title="Could not load departments"
            message={error instanceof Error ? error.message : "Error loading departments"}
          />
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          {isLoading ? (
            <div className="p-5">
              <SkeletonTable rows={5} cols={5} />
            </div>
          ) : departments.length === 0 ? (
            <div className="p-12 text-center">
              <FiBriefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Departments Added Yet</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Start by creating hospital departments such as General Medicine, General Surgery, Orthopedics, or Pediatrics.
              </p>
              <button
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <FiPlus className="w-4 h-4" /> Create First Department
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Department</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Linked Resources</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-slate-900">{d.name}</div>
                        {d.description && (
                          <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {d.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                        {d.code || "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-2 text-[11px]">
                          <Link
                            href="/admin/doctors"
                            className="inline-flex items-center gap-1 rounded bg-blue-50 text-blue-700 px-2 py-0.5 font-semibold hover:bg-blue-100"
                          >
                            <FiUsers className="w-3 h-3" /> {d._count?.doctors || 0} Doctors
                          </Link>
                          <Link
                            href="/admin/diagnoses"
                            className="inline-flex items-center gap-1 rounded bg-indigo-50 text-indigo-700 px-2 py-0.5 font-semibold hover:bg-indigo-100"
                          >
                            <FiActivity className="w-3 h-3" /> {d._count?.diagnoses || 0} Diagnoses
                          </Link>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            d.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {d.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right space-x-1.5">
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create / Edit Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSubmit}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editing ? "Edit Department" : "Add Department"}
                </h2>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. General Surgery"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. SURG"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief specialty notes..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Department is Active</span>
                </label>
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
                    <span>{editing ? "Update Department" : "Create Department"}</span>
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
