"use client";

import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTemplateBuilderStore } from "@/lib/template-builder/store";
import { useAssetsQuery } from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiImage, FiTrash2 } from "react-icons/fi";

interface Asset {
  id: string;
  name: string;
  category: string;
  secureUrl: string;
  format?: string;
  fileSize?: number;
  folder: string;
  _count?: { components: number };
}

export default function AssetLibraryModal() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const { isAssetPickerOpen, closeAssetPicker, assetPickerCallback } = useTemplateBuilderStore();

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data,
    isLoading: loading,
    error: queryError,
  } = useAssetsQuery(selectedCategory, isAssetPickerOpen);

  const assets: Asset[] = data?.assets || [];
  const errorMsg = actionError || (queryError instanceof Error ? queryError.message : null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      setActionError(null);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("name", file.name.split(".")[0]);
      formData.append("category", selectedCategory === "all" ? "common" : selectedCategory);

      const res = await fetch("/api/admin/assets", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Upload failed");
      }

      await queryClient.invalidateQueries({ queryKey: ["admin", "assets"] });
      feedback.success("Image asset uploaded to library");
    } catch (err: any) {
      setActionError(err.message);
      feedback.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    const ok = await feedback.confirm({
      title: "Delete Asset",
      message: "Are you sure you want to delete this asset from the library?",
      confirmText: "Delete Asset",
      variant: "danger",
    });
    if (!ok) return;

    try {
      setActionError(null);
      const res = await fetch(`/api/admin/assets/${assetId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Delete failed");
      }

      await queryClient.invalidateQueries({ queryKey: ["admin", "assets"] });
      feedback.success("Asset deleted");
    } catch (err: any) {
      setActionError(err.message);
      feedback.error(err.message);
    }
  };

  if (!isAssetPickerOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="flex h-[80vh] w-full max-w-4xl flex-col rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Asset Library</h2>
            <p className="text-xs text-slate-500">
              Manage hospital logos, signatures, and document headers
            </p>
          </div>
          <button
            onClick={closeAssetPicker}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-3">
          <div className="flex items-center gap-2">
            {["all", "common", "consultants", "templates"].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  selectedCategory === cat
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-blue-700 transition-colors">
            <span>{uploading ? "Uploading..." : "+ Upload New Image"}</span>
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>

        {errorMsg && (
          <div className="px-6 pt-3">
            <StatusBar
              variant="error"
              title="Asset error"
              message={errorMsg}
              onDismiss={() => setActionError(null)}
            />
          </div>
        )}

        {/* Asset Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex h-full items-center justify-center">
              <Loader size="md" label="Loading assets..." />
            </div>
          ) : assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
              <FiImage className="w-10 h-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">No assets found in this category.</p>
              <p className="text-xs">Upload an image to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="group relative flex flex-col rounded-lg border border-slate-200 bg-white p-3 hover:border-blue-500 hover:shadow-md transition-all"
                >
                  <div className="flex h-32 w-full items-center justify-center overflow-hidden rounded bg-slate-50">
                    <img
                      src={asset.secureUrl}
                      alt={asset.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="mt-2 min-w-0">
                    <h4 className="truncate text-xs font-semibold text-slate-800" title={asset.name}>
                      {asset.name}
                    </h4>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mt-0.5">
                      <span className="capitalize">{asset.category}</span>
                      {asset._count && asset._count.components > 0 && (
                        <span className="text-blue-600 font-medium">
                          Used in {asset._count.components} place(s)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions overlay */}
                  <div className="mt-3 flex items-center gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => {
                        if (assetPickerCallback) {
                          assetPickerCallback(asset);
                        }
                        closeAssetPicker();
                      }}
                      className="flex-1 rounded bg-blue-50 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                    >
                      Select
                    </button>
                    <button
                      onClick={() => handleDeleteAsset(asset.id)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                      title="Delete asset"
                    >
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
