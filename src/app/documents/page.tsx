"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import {
  FiZap,
  FiDownload,
  FiTrash2,
  FiFileText,
  FiExternalLink,
} from "react-icons/fi";
import { useDocumentsListQuery } from "@/lib/queries/useAppQueries";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { Loader } from "@/components/ui/Loader";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";

interface DocumentListItem {
  id: string;
  noteType: string;
  status: string;
  createdAt: string;
  template: { name: string };
  admission: {
    ipdNumber: string;
    patient: {
      id?: string;
      name: string;
      patientNumber: string;
    };
  };
  createdBy: { name: string };
  approvedBy: { name: string } | null;
}

export default function DocumentsListPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, isLoading, isFetching, isError, error } = useDocumentsListQuery(
    statusFilter || "ALL"
  );
  const documents: DocumentListItem[] = data?.documents || [];
  const loading = isLoading;

  const counts = useMemo(() => {
    return {
      total: documents.length,
      approved: documents.filter((d) => d.status === "APPROVED").length,
      reviewed: documents.filter((d) => d.status === "REVIEWED").length,
      draft: documents.filter((d) => d.status === "DRAFT" || d.status === "GENERATED").length,
    };
  }, [documents]);

  const handleDownloadPdf = async (docId: string, ipdNumber: string) => {
    try {
      setDownloadingId(docId);
      const res = await fetch("/api/generate-pdf/ipd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });

      if (!res.ok) {
        throw new Error("Failed to generate PDF");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `IPD_Document_${ipdNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      feedback.success(`PDF downloaded for ${ipdNumber}`);
    } catch (err) {
      feedback.error(err instanceof Error ? err.message : "Error downloading PDF");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteDocument = async (doc: DocumentListItem) => {
    const ok = await feedback.confirm({
      title: "Delete Clinical Document",
      message: `Are you sure you want to delete "${doc.template?.name || "Document"}" for ${doc.admission.patient.name} (${doc.admission.ipdNumber})? This cannot be undone.`,
      confirmText: "Delete Document",
      variant: "danger",
    });
    if (!ok) return;

    try {
      setDeletingId(doc.id);
      const res = await fetch(`/api/documents/${doc.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Failed to delete document");
      }

      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      feedback.success("Document deleted");
    } catch (err) {
      feedback.error(err instanceof Error ? err.message : "Error deleting document");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 mb-2">
              <FiFileText className="w-3.5 h-3.5" />
              IPD Documentation Archive
            </span>
            <h1 className="text-2xl font-bold tracking-tight">IPD Clinical Documents</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Review, edit, approve, download official PDFs, or delete generated IPD clinical notes.
            </p>
          </div>

          <Link
            href="/documents/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow transition-colors self-start sm:self-auto"
          >
            <FiZap className="w-4 h-4" />
            <span>Generate New Note</span>
          </Link>
        </div>

        {/* Stat Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-slate-500">Showing Documents</span>
            <p className="text-2xl font-bold text-slate-900 mt-1">{counts.total}</p>
          </div>
          <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-amber-700">Drafts / Generated</span>
            <p className="text-2xl font-bold text-amber-800 mt-1">{counts.draft}</p>
          </div>
          <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-blue-700">Reviewed</span>
            <p className="text-2xl font-bold text-blue-800 mt-1">{counts.reviewed}</p>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-2xs">
            <span className="text-xs font-medium text-emerald-700">Approved &amp; Final</span>
            <p className="text-2xl font-bold text-emerald-800 mt-1">{counts.approved}</p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase mr-1">Status:</span>
            {["", "DRAFT", "GENERATED", "REVIEWED", "APPROVED"].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === s
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {s || "All"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {isFetching && !loading && (
              <Loader variant="inline" size="xs" label="Syncing..." />
            )}
            <span className="text-xs font-semibold text-slate-500">
              {documents.length} document{documents.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>

        {isError && (
          <StatusBar
            variant="error"
            title="Could not load documents"
            message={error instanceof Error ? error.message : "Failed to load documents"}
          />
        )}

        {/* Documents Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          {loading ? (
            <div className="p-5">
              <SkeletonTable rows={6} cols={6} />
            </div>
          ) : documents.length === 0 ? (
            <div className="p-12 text-center">
              <FiFileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Documents Found</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Generate an inpatient note or switch status filters above.
              </p>
              <Link
                href="/documents/create"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
              >
                <FiZap className="w-3.5 h-3.5" /> Create IPD Note
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5 text-left">Document Template</th>
                    <th className="px-4 py-3.5 text-left">IPD / Patient</th>
                    <th className="px-4 py-3.5 text-left">Status</th>
                    <th className="px-4 py-3.5 text-left">Created By</th>
                    <th className="px-4 py-3.5 text-left">Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="font-bold text-slate-900 hover:text-blue-600 transition-colors"
                        >
                          {doc.template?.name || "Discharge Summary"}
                        </Link>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-mono text-xs font-bold text-blue-700">
                          {doc.admission.ipdNumber}
                        </div>
                        <div className="text-xs font-medium text-slate-700 mt-0.5">
                          {doc.admission.patient.name}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            doc.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : doc.status === "REVIEWED"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {doc.status}
                        </span>
                        {doc.approvedBy && (
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            by Dr. {doc.approvedBy.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-700">
                        {doc.createdBy.name}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500">
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/documents/${doc.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
                          >
                            <FiExternalLink className="w-3 h-3" />
                            <span>Open</span>
                          </Link>
                          <button
                            onClick={() => handleDownloadPdf(doc.id, doc.admission.ipdNumber)}
                            disabled={downloadingId === doc.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-lg text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {downloadingId === doc.id ? (
                              <Loader variant="inline" size="xs" color="emerald" label="PDF..." />
                            ) : (
                              <>
                                <FiDownload className="w-3 h-3" />
                                <span>PDF</span>
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteDocument(doc)}
                            disabled={deletingId === doc.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 rounded-lg text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                            title="Delete Document"
                          >
                            {deletingId === doc.id ? (
                              <Loader variant="inline" size="xs" color="danger" />
                            ) : (
                              <FiTrash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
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
