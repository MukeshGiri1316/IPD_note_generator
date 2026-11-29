"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import { FiFileText, FiEdit3, FiCopy, FiTrash2, FiPlus } from "react-icons/fi";

interface TemplateItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  status: string;
  currentVersion: number;
  updatedAt: string;
  _count: {
    pages: number;
    versions: number;
    documents: number;
  };
  createdBy: {
    name: string;
    email: string;
  } | null;
}

export default function AdminTemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Create Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("GENERAL");
  const [isCreating, setIsCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (categoryFilter) params.append("category", categoryFilter);
      if (statusFilter) params.append("status", statusFilter);

      const res = await fetch(`/api/admin/templates?${params.toString()}`);
      if (!res.ok) {
        if (res.status === 403 || res.status === 401) {
          setErrorMsg("Access restricted to Admins. Please log in with an Administrator account.");
          return;
        }
        throw new Error("Failed to load templates");
      }
      const data = await res.json();
      setTemplates(data.templates || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, [categoryFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTemplates();
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    try {
      setIsCreating(true);
      const res = await fetch("/api/admin/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          description: newDesc,
          category: newCategory,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to create template");
      }

      const data = await res.json();
      setIsCreateOpen(false);
      router.push(`/admin/templates/${data.template.id}/edit`);
    } catch (err: any) {
      alert(`Error creating template: ${err.message}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteTemplate = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/templates/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to delete template");
      }

      await fetchTemplates();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleDuplicateTemplate = async (t: TemplateItem) => {
    try {
      const res = await fetch(`/api/admin/templates/${t.id}`);
      if (!res.ok) throw new Error("Failed to fetch template details");
      const { template } = await res.json();

      const createRes = await fetch("/api/admin/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${template.name} (Copy)`,
          description: template.description || "",
          category: template.category || "GENERAL",
          initialPages: (template.pages || []).map((p: any, idx: number) => ({
            pageNumber: idx + 1,
            width: p.width || 210,
            height: p.height || 297,
            background: p.background || "#ffffff",
            components: (p.components || []).map((c: any) => ({
              type: c.type,
              name: c.name,
              position: c.position,
              dimensions: c.dimensions,
              properties: c.properties,
              dataBinding: c.dataBinding,
              assetId: c.assetId,
              zIndex: c.zIndex,
            })),
          })),
        }),
      });

      if (!createRes.ok) throw new Error("Failed to duplicate template");
      const duplicated = await createRes.json();
      router.push(`/admin/templates/${duplicated.template.id}/edit`);
    } catch (err: any) {
      alert(`Duplicate failed: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        {/* Header section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                IPD Template Studio
              </h1>
              <span className="rounded-full bg-blue-100 text-blue-800 px-2.5 py-0.5 text-xs font-semibold">
                Admin
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Visual drag-and-drop designer for hospital notes, clinical forms, and discharge summaries
            </p>
          </div>

          <button
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors self-start md:self-auto"
          >
            <span>+</span>
            <span>Create New Template</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
            {errorMsg}
          </div>
        )}

        {/* Filter bar */}
        <div className="mb-6 flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <form onSubmit={handleSearchSubmit} className="flex-1 w-full">
            <input
              type="text"
              placeholder="Search templates by title or keywords..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none"
            >
              <option value="">All Categories</option>
              <option value="GENERAL">General IPD</option>
              <option value="SURGERY">Surgery / OT</option>
              <option value="ICU">ICU / Critical Care</option>
              <option value="DISCHARGE">Discharge Summary</option>
              <option value="CONSULTANT">Consultant Assessment</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        {/* Templates Grid */}
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
              <span className="text-sm text-slate-500">Loading templates...</span>
            </div>
          </div>
        ) : templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center">
            <FiFileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
            <h3 className="mt-2 text-base font-semibold text-slate-800">No templates found</h3>
            <p className="mt-1 text-sm text-slate-500 max-w-sm">
              Get started by creating your first custom IPD note template using the visual canvas builder.
            </p>
            <button
              onClick={() => setIsCreateOpen(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <FiPlus className="w-4 h-4" />
              <span>Create Template</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-400 hover:shadow-md transition-all group"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      t.status === "PUBLISHED"
                        ? "bg-green-100 text-green-700"
                        : t.status === "ARCHIVED"
                        ? "bg-slate-100 text-slate-600"
                        : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {t.status} (v{t.currentVersion})
                  </span>

                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                    {t.category || "GENERAL"}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                  {t.name}
                </h3>

                <p className="text-xs text-slate-500 mt-1 line-clamp-2 flex-1">
                  {t.description || "No description provided."}
                </p>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-400 border-t border-slate-100 pt-3">
                  <span>{t._count.pages} Page(s)</span>
                  <span>{t._count.versions} Version(s)</span>
                  <span>{new Date(t.updatedAt).toLocaleDateString()}</span>
                </div>

                <div className="mt-4 flex items-center gap-2 pt-2">
                  <Link
                    href={`/admin/templates/${t.id}/edit`}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-center text-xs font-semibold text-white hover:bg-blue-700 transition-colors shadow-xs"
                  >
                    <FiEdit3 className="w-3.5 h-3.5" />
                    <span>Open Editor</span>
                  </Link>

                  <button
                    onClick={() => handleDuplicateTemplate(t)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 transition-colors"
                    title="Duplicate Template"
                  >
                    <FiCopy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDeleteTemplate(t.id, t.name)}
                    className="rounded-lg border border-slate-200 p-2 text-red-500 hover:bg-red-50 transition-colors"
                    title="Delete Template"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal: Create Template */}
        {isCreateOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
              <h2 className="text-lg font-bold text-slate-800 mb-1">
                Create New IPD Template
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Define the title and category for your clinical note
              </p>

              <form onSubmit={handleCreateTemplate} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Template Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Doctor Initial Assessment Form"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="GENERAL">General IPD</option>
                    <option value="SURGERY">Surgery / OT Notes</option>
                    <option value="ICU">ICU / Critical Care</option>
                    <option value="DISCHARGE">Discharge Summary</option>
                    <option value="CONSULTANT">Consultant Assessment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Brief description of when this note is used..."
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isCreating || !newName.trim()}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isCreating ? "Creating..." : "Create & Open Canvas"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
