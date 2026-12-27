"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { Loader } from "@/components/ui/Loader";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiChevronLeft, FiChevronRight, FiPlus, FiTrash2 } from "react-icons/fi";

// Dynamically import KonvaStage with SSR disabled because Konva requires window/canvas
const KonvaStage = dynamic(() => import("./KonvaStage"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-200">
      <Loader size="md" label="Loading Canvas..." />
    </div>
  ),
});

export default function CanvasContainer() {
  const feedback = useFeedback();
  const {
    pages,
    currentPageIndex,
    setCurrentPageIndex,
    addPage,
    removePage,
  } = useTemplateBuilderStore();

  const totalPages = pages.length;

  return (
    <div className="relative flex flex-1 flex-col h-full overflow-hidden bg-slate-200/90">
      {/* Canvas Area */}
      <div className="flex-1 overflow-auto">
        <KonvaStage />
      </div>

      {/* Bottom Page Navigation Bar */}
      <div className="flex h-12 items-center justify-between border-t border-slate-300 bg-white px-6 shadow-sm z-10 select-none">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pages
          </span>
          <div className="flex items-center gap-1.5">
            {pages.map((p, idx) => (
              <button
                key={p.id || idx}
                onClick={() => setCurrentPageIndex(idx)}
                className={`flex h-7 w-8 items-center justify-center rounded text-xs font-medium transition-colors ${
                  idx === currentPageIndex
                    ? "bg-blue-600 text-white shadow-sm font-bold"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {p.pageNumber || idx + 1}
              </button>
            ))}
          </div>

          <button
            onClick={addPage}
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-primary-light hover:text-primary transition-colors border border-slate-200"
            title="Add a new page"
          >
            <FiPlus className="w-3.5 h-3.5" />
            <span>Add Page</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span>
            Page <span className="font-semibold text-slate-900">{currentPageIndex + 1}</span> of{" "}
            <span className="font-semibold text-slate-900">{totalPages}</span>
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPageIndex(Math.max(0, currentPageIndex - 1))}
              disabled={currentPageIndex === 0}
              className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Previous Page"
            >
              <FiChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCurrentPageIndex(Math.min(totalPages - 1, currentPageIndex + 1))}
              disabled={currentPageIndex >= totalPages - 1}
              className="rounded p-1 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Next Page"
            >
              <FiChevronRight className="w-4 h-4" />
            </button>
          </div>

          {totalPages > 1 && (
            <button
              onClick={async () => {
                const ok = await feedback.confirm({
                  title: "Delete Page",
                  message: `Are you sure you want to delete Page ${currentPageIndex + 1}?`,
                  confirmText: "Delete Page",
                  variant: "danger",
                });
                if (ok) {
                  removePage(currentPageIndex);
                  feedback.info(`Page ${currentPageIndex + 1} removed`);
                }
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              <span>Delete Page</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
