"use client";

import React, { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import {
  QUERY_KEYS,
  useAdminBedsQuery,
  useAdminDepartmentsQuery,
  useAdminWardLocationsQuery,
  useAdminWardsQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";
import {
  FiMapPin,
  FiLayers,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiX,
  FiGrid,
} from "react-icons/fi";

interface WardLocationRow {
  id: string;
  name: string;
  floor: string | null;
  building: string | null;
  description: string | null;
  isActive: boolean;
  _count?: { wards: number };
}

interface WardRow {
  id: string;
  name: string;
  code: string | null;
  wardType: string;
  locationId: string;
  departmentId: string | null;
  isActive: boolean;
  location?: { id: string; name: string; floor: string | null; building: string | null };
  department?: { id: string; name: string } | null;
  _count?: { beds: number; admissions: number };
}

interface BedRow {
  id: string;
  bedNumber: string;
  wardId: string;
  bedType: string;
  status: string;
  isActive: boolean;
  ward?: {
    id: string;
    name: string;
    location?: { id: string; name: string };
  };
}

export default function AdminWardsAndBedsPage() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const [activeTab, setActiveTab] = useState<"beds" | "wards" | "locations">("beds");

  const { data: locData, isLoading: loadingLocs } = useAdminWardLocationsQuery();
  const { data: wardData, isLoading: loadingWards } = useAdminWardsQuery();
  const { data: bedData, isLoading: loadingBeds } = useAdminBedsQuery();
  const { data: deptData } = useAdminDepartmentsQuery();

  const locations: WardLocationRow[] = locData?.locations || [];
  const wards: WardRow[] = wardData?.wards || [];
  const beds: BedRow[] = bedData?.beds || [];
  const departments: Array<{ id: string; name: string }> = deptData?.departments || [];

  const [filterWardId, setFilterWardId] = useState("");
  const [filterLocationId, setFilterLocationId] = useState("");

  const filteredWards = useMemo(() => {
    if (!filterLocationId) return wards;
    return wards.filter((w) => w.locationId === filterLocationId);
  }, [wards, filterLocationId]);

  const filteredBeds = useMemo(() => {
    return beds.filter((b) => {
      if (filterWardId && b.wardId !== filterWardId) return false;
      if (filterLocationId && b.ward?.location?.id !== filterLocationId) return false;
      return true;
    });
  }, [beds, filterWardId, filterLocationId]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminWardLocations });
    queryClient.invalidateQueries({ queryKey: ["admin", "wards"] });
    queryClient.invalidateQueries({ queryKey: ["admin", "beds"] });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
  };

  // Location Modal
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<WardLocationRow | null>(null);
  const [locName, setLocName] = useState("");
  const [locFloor, setLocFloor] = useState("");
  const [locBuilding, setLocBuilding] = useState("");
  const [locDesc, setLocDesc] = useState("");
  const [savingLoc, setSavingLoc] = useState(false);

  // Ward Modal
  const [wardModalOpen, setWardModalOpen] = useState(false);
  const [editingWard, setEditingWard] = useState<WardRow | null>(null);
  const [wardName, setWardName] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [wardType, setWardType] = useState("GENERAL");
  const [wardLocationId, setWardLocationId] = useState("");
  const [wardDeptId, setWardDeptId] = useState("");
  const [savingWard, setSavingWard] = useState(false);

  // Bed Modal
  const [bedModalOpen, setBedModalOpen] = useState(false);
  const [editingBed, setEditingBed] = useState<BedRow | null>(null);
  const [bedWardId, setBedWardId] = useState("");
  const [bedNumber, setBedNumber] = useState("");
  const [bedBatchNumbers, setBedBatchNumbers] = useState("");
  const [bedBatchMode, setBedBatchMode] = useState(false);
  const [bedType, setBedType] = useState("STANDARD");
  const [bedStatus, setBedStatus] = useState("AVAILABLE");
  const [savingBed, setSavingBed] = useState(false);

  // Handlers: Location
  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingLoc(true);
      const res = await fetch(
        editingLoc ? `/api/admin/ward-locations/${editingLoc.id}` : "/api/admin/ward-locations",
        {
          method: editingLoc ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: locName.trim(),
            floor: locFloor.trim() || null,
            building: locBuilding.trim() || null,
            description: locDesc.trim() || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save location");
      invalidateAll();
      feedback.success(editingLoc ? "Ward location updated" : "Ward location added");
      setLocModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSavingLoc(false);
    }
  };

  const handleDeleteLocation = async (loc: WardLocationRow) => {
    const ok = await feedback.confirm({
      title: "Delete Ward Location",
      message: `Delete location "${loc.name}"?`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/admin/ward-locations/${loc.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete location");
      invalidateAll();
      feedback.success(`Location "${loc.name}" deleted`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  // Handlers: Ward
  const handleSaveWard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingWard(true);
      const res = await fetch(
        editingWard ? `/api/admin/wards/${editingWard.id}` : "/api/admin/wards",
        {
          method: editingWard ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: wardName.trim(),
            code: wardCode.trim() || null,
            wardType,
            locationId: wardLocationId,
            departmentId: wardDeptId || null,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save ward");
      invalidateAll();
      feedback.success(editingWard ? "Ward updated" : "Ward added and bound to location");
      setWardModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSavingWard(false);
    }
  };

  const handleDeleteWard = async (w: WardRow) => {
    const ok = await feedback.confirm({
      title: "Delete Ward",
      message: `Delete ward "${w.name}"?`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/admin/wards/${w.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete ward");
      invalidateAll();
      feedback.success(`Ward "${w.name}" deleted`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  // Handlers: Bed
  const handleSaveBed = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingBed(true);
      if (bedBatchMode && !editingBed) {
        const list = bedBatchNumbers
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter(Boolean);
        const res = await fetch("/api/admin/beds", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wardId: bedWardId,
            bedNumbers: list,
            bedType,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to create beds");
        invalidateAll();
        feedback.success(`Added ${json.count} bed(s) to ward`);
        setBedModalOpen(false);
        return;
      }

      const res = await fetch(
        editingBed ? `/api/admin/beds/${editingBed.id}` : "/api/admin/beds",
        {
          method: editingBed ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bedNumber: bedNumber.trim(),
            wardId: bedWardId,
            bedType,
            status: bedStatus,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save bed");
      invalidateAll();
      feedback.success(editingBed ? "Bed updated" : "Bed added and bound to ward");
      setBedModalOpen(false);
    } catch (err: any) {
      feedback.error(err.message);
    } finally {
      setSavingBed(false);
    }
  };

  const handleDeleteBed = async (b: BedRow) => {
    const ok = await feedback.confirm({
      title: "Delete Bed",
      message: `Remove bed "${b.bedNumber}" from ${b.ward?.name || "ward"}?`,
      confirmText: "Delete Bed",
      variant: "danger",
    });
    if (!ok) return;
    try {
      const res = await fetch(`/api/admin/beds/${b.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete bed");
      invalidateAll();
      feedback.success(`Bed "${b.bedNumber}" removed`);
    } catch (err: any) {
      feedback.error(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-cyan-950 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/20 text-cyan-200 border border-cyan-400/30 mb-2">
              <FiMapPin className="w-3.5 h-3.5" />
              Ward Locations → Wards → Beds
            </span>
            <h1 className="text-2xl font-bold">Hospital Wards, Locations &amp; Beds</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Organize hospital wings/floors, bind wards to locations, and manage bed inventory bound to each ward.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setEditingLoc(null);
                setLocName("");
                setLocFloor("");
                setLocBuilding("");
                setLocDesc("");
                setLocModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
            >
              <FiPlus className="w-3.5 h-3.5" /> Location
            </button>
            <button
              disabled={locations.length === 0}
              onClick={() => {
                setEditingWard(null);
                setWardName("");
                setWardCode("");
                setWardType("GENERAL");
                setWardLocationId(filterLocationId || locations[0]?.id || "");
                setWardDeptId("");
                setWardModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-600 disabled:opacity-50 cursor-pointer"
            >
              <FiPlus className="w-3.5 h-3.5" /> Ward
            </button>
            <button
              disabled={wards.length === 0}
              onClick={() => {
                setEditingBed(null);
                setBedWardId(filterWardId || wards[0]?.id || "");
                setBedNumber("");
                setBedBatchNumbers("");
                setBedBatchMode(false);
                setBedType("STANDARD");
                setBedStatus("AVAILABLE");
                setBedModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50 shadow cursor-pointer"
            >
              <FiPlus className="w-3.5 h-3.5" /> Add Beds
            </button>
          </div>
        </div>

        {locations.length === 0 && !loadingLocs && (
          <StatusBar
            variant="info"
            title="Setup order"
            message="1) Add a Ward Location (e.g., 3rd Floor Wing A) → 2) Add a Ward bound to that location → 3) Add Beds bound to that ward."
          />
        )}

        {/* Section Tabs & Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {[
              { id: "beds", label: `Beds (${beds.length})`, icon: FiGrid },
              { id: "wards", label: `Wards (${wards.length})`, icon: FiLayers },
              { id: "locations", label: `Ward Locations (${locations.length})`, icon: FiMapPin },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === t.id
                      ? "bg-slate-900 text-white shadow"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab !== "locations" && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterLocationId}
                onChange={(e) => {
                  setFilterLocationId(e.target.value);
                  setFilterWardId("");
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Locations</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>

              {activeTab === "beds" && (
                <select
                  value={filterWardId}
                  onChange={(e) => setFilterWardId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="">All Wards</option>
                  {filteredWards.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.location?.name})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* TAB: BEDS */}
        {activeTab === "beds" && (
          loadingBeds ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
              <SkeletonCard lines={2} />
            </div>
          ) : filteredBeds.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
              No beds configured yet. Create a Ward Location and Ward first, then add beds!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredBeds.map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-base font-bold text-slate-900 font-mono">
                        {b.bedNumber}
                      </div>
                      <div className="text-xs font-semibold text-blue-700 mt-0.5">
                        {b.ward?.name || "Ward"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {b.ward?.location?.name || ""}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.status === "AVAILABLE"
                          ? "bg-emerald-100 text-emerald-800"
                          : b.status === "OCCUPIED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                    <span className="font-semibold text-slate-500 uppercase">{b.bedType}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          setEditingBed(b);
                          setBedWardId(b.wardId);
                          setBedNumber(b.bedNumber);
                          setBedBatchMode(false);
                          setBedType(b.bedType);
                          setBedStatus(b.status);
                          setBedModalOpen(true);
                        }}
                        className="text-slate-600 hover:text-blue-600 font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteBed(b)}
                        className="text-red-500 hover:text-red-700 font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB: WARDS */}
        {activeTab === "wards" && (
          loadingWards ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <SkeletonCard lines={2} hasFooter />
              <SkeletonCard lines={2} hasFooter />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredWards.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="inline-block rounded bg-cyan-50 text-cyan-800 border border-cyan-200 px-2 py-0.5 text-[10px] font-bold uppercase mb-1">
                        {w.wardType}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{w.name}</h3>
                      <p className="text-xs text-slate-500">
                        Location: <span className="font-semibold text-slate-700">{w.location?.name}</span>
                      </p>
                      {w.department && (
                        <p className="text-[11px] text-blue-700 mt-0.5">
                          Dept: {w.department.name}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-700 bg-slate-100 rounded-lg px-2 py-1">
                      {w._count?.beds || 0} Beds
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => {
                        setEditingWard(w);
                        setWardName(w.name);
                        setWardCode(w.code || "");
                        setWardType(w.wardType);
                        setWardLocationId(w.locationId);
                        setWardDeptId(w.departmentId || "");
                        setWardModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FiEdit2 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteWard(w)}
                      className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <FiTrash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* TAB: WARD LOCATIONS */}
        {activeTab === "locations" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{loc.name}</h3>
                    <p className="text-xs text-slate-500">
                      {[loc.building, loc.floor].filter(Boolean).join(" • ") || "Main Facility"}
                    </p>
                    {loc.description && (
                      <p className="text-xs text-slate-400 mt-1">{loc.description}</p>
                    )}
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                    {loc._count?.wards || 0} Wards
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    onClick={() => {
                      setEditingLoc(loc);
                      setLocName(loc.name);
                      setLocFloor(loc.floor || "");
                      setLocBuilding(loc.building || "");
                      setLocDesc(loc.description || "");
                      setLocModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FiEdit2 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteLocation(loc)}
                    className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <FiTrash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MODAL 1: LOCATION */}
        {locModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSaveLocation}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editingLoc ? "Edit Ward Location" : "Add Ward Location"}
                </h2>
                <button type="button" onClick={() => setLocModalOpen(false)}>
                  <FiX className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location Name *
                  </label>
                  <input
                    required
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    placeholder="e.g. 3rd Floor - East Wing"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Floor</label>
                    <input
                      value={locFloor}
                      onChange={(e) => setLocFloor(e.target.value)}
                      placeholder="3rd Floor"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Building / Block</label>
                    <input
                      value={locBuilding}
                      onChange={(e) => setLocBuilding(e.target.value)}
                      placeholder="Main Block"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={locDesc}
                    onChange={(e) => setLocDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 bg-slate-50 px-5 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLocModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLoc}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  {savingLoc ? <Loader variant="inline" size="xs" color="white" label="Saving..." /> : "Save Location"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 2: WARD */}
        {wardModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSaveWard}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editingWard ? "Edit Ward" : "Add Ward (Bound to Location)"}
                </h2>
                <button type="button" onClick={() => setWardModalOpen(false)}>
                  <FiX className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ward Location *
                  </label>
                  <select
                    required
                    value={wardLocationId}
                    onChange={(e) => setWardLocationId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Location --</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ward Name *
                  </label>
                  <input
                    required
                    value={wardName}
                    onChange={(e) => setWardName(e.target.value)}
                    placeholder="e.g. Surgical Ward-A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Ward Type</label>
                    <select
                      value={wardType}
                      onChange={(e) => setWardType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {["GENERAL", "ICU", "NICU", "PICU", "PRIVATE", "SEMI_PRIVATE", "EMERGENCY", "OT_RECOVERY"].map((wt) => (
                        <option key={wt} value={wt}>{wt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Department</label>
                    <select
                      value={wardDeptId}
                      onChange={(e) => setWardDeptId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      <option value="">Shared / Any Dept</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 bg-slate-50 px-5 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setWardModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingWard}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  {savingWard ? <Loader variant="inline" size="xs" color="white" label="Saving..." /> : "Save Ward"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL 3: BED */}
        {bedModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSaveBed}
              className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  {editingBed ? "Edit Bed" : "Add Bed(s) Bound to Ward"}
                </h2>
                <button type="button" onClick={() => setBedModalOpen(false)}>
                  <FiX className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign to Ward *
                  </label>
                  <select
                    required
                    value={bedWardId}
                    onChange={(e) => setBedWardId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Ward --</option>
                    {wards.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.location?.name})
                      </option>
                    ))}
                  </select>
                </div>

                {!editingBed && (
                  <label className="flex items-center gap-2 text-xs font-semibold text-blue-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bedBatchMode}
                      onChange={(e) => setBedBatchMode(e.target.checked)}
                    />
                    <span>Batch add multiple bed numbers at once</span>
                  </label>
                )}

                {bedBatchMode && !editingBed ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bed Numbers (comma or newline separated) *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={bedBatchNumbers}
                      onChange={(e) => setBedBatchNumbers(e.target.value)}
                      placeholder="B-101, B-102, B-103, B-104"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bed Number *
                    </label>
                    <input
                      required
                      value={bedNumber}
                      onChange={(e) => setBedNumber(e.target.value)}
                      placeholder="e.g. B-101 or ICU-04"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Bed Type</label>
                    <select
                      value={bedType}
                      onChange={(e) => setBedType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {["STANDARD", "ICU", "VENTILATOR", "ISOLATION", "DELUXE"].map((bt) => (
                        <option key={bt} value={bt}>{bt}</option>
                      ))}
                    </select>
                  </div>

                  {!bedBatchMode && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                      <select
                        value={bedStatus}
                        onChange={(e) => setBedStatus(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        {["AVAILABLE", "OCCUPIED", "MAINTENANCE"].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2 bg-slate-50 px-5 py-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setBedModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBed}
                  className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white"
                >
                  {savingBed ? <Loader variant="inline" size="xs" color="white" label="Saving..." /> : "Save Bed"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
