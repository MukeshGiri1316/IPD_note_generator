"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  FiUserPlus,
  FiSearch,
  FiUsers,
  FiFilter,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiPlus,
  FiArrowRight,
} from "react-icons/fi";
import {
  useMasterDataQuery,
  usePatientsListQuery,
} from "@/lib/queries/useAppQueries";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { Loader } from "@/components/ui/Loader";
import { StatusBar } from "@/components/ui/StatusFeedbackProvider";

interface PatientItem {
  id: string;
  patientNumber: string;
  name: string;
  age: number;
  gender: string;
  phone: string | null;
  admissions: {
    id: string;
    ipdNumber: string;
    status: string;
    admissionDate: string;
    primaryDiagnosis: string;
    consultantName?: string | null;
    wardName?: string | null;
    bedNumber?: string | null;
    department?: { id: string; name: string } | null;
    consultant?: { id: string; name: string; qualification?: string | null } | null;
    ward?: { id: string; name: string; location?: { name: string } | null } | null;
    bed?: { id: string; bedNumber: string } | null;
  }[];
  _count: {
    admissions: number;
  };
  activeAdmission?: {
    id: string;
    ipdNumber: string;
  } | null;
  createdAt: string;
}

export default function PatientsListPage() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);

  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [wardFilter, setWardFilter] = useState("");
  const [consultantFilter, setConsultantFilter] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const { data: masterData } = useMasterDataQuery();
  const departments: Array<{ id: string; name: string }> = masterData?.departments || [];
  const wards: Array<{ id: string; name: string }> = masterData?.wards || [];
  const doctors: Array<{ id: string; name: string; departmentId: string }> =
    masterData?.doctors || [];

  const filteredDoctors = departmentFilter
    ? doctors.filter((d) => d.departmentId === departmentFilter)
    : doctors;

  const { data, isLoading, isFetching, isError, error } = usePatientsListQuery(
    debouncedQuery,
    page,
    10,
    {
      status: statusFilter,
      departmentId: departmentFilter,
      wardId: wardFilter,
      consultantId: consultantFilter,
    }
  );

  const patients: PatientItem[] = data?.patients || [];
  const totalPages: number = data?.pagination?.totalPages || 1;
  const totalCount: number = data?.pagination?.total || patients.length;
  const loading = isLoading;

  const hasActiveFilters = Boolean(
    statusFilter || departmentFilter || wardFilter || consultantFilter || query.trim()
  );

  const clearAllFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("");
    setDepartmentFilter("");
    setWardFilter("");
    setConsultantFilter("");
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Hero Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-200 border border-blue-400/30 mb-2">
              <FiUsers className="w-3.5 h-3.5" />
              Inpatient Registry ({totalCount})
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Patients &amp; Admissions</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Search hospital records, filter active admissions by department, ward, or consultant, and admit patients quickly.
            </p>
          </div>

          <Link
            href="/patients/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs sm:text-sm font-semibold shadow transition-colors self-start sm:self-auto"
          >
            <FiUserPlus className="w-4 h-4" />
            <span>Add New Patient</span>
          </Link>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <FiSearch className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search by Patient Name, Registration No., or IPD Number..."
              className="block w-full pl-10 pr-24 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {isFetching && !loading && (
              <span className="absolute inset-y-0 right-3 flex items-center">
                <Loader variant="inline" size="xs" label="Syncing..." />
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
              <FiFilter className="w-3.5 h-3.5" /> Filters:
            </span>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active Admitted</option>
              <option value="DISCHARGED">Discharged</option>
              <option value="TRANSFERRED">Transferred</option>
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setConsultantFilter("");
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={wardFilter}
              onChange={(e) => {
                setWardFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Wards</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            <select
              value={consultantFilter}
              onChange={(e) => {
                setConsultantFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="">All Consultants</option>
              {filteredDoctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <FiX className="w-3.5 h-3.5" /> Reset Filters
              </button>
            )}
          </div>
        </div>

        {isError && (
          <StatusBar
            variant="error"
            title="Could not load patients"
            message={error instanceof Error ? error.message : "Failed to fetch patients"}
          />
        )}

        {/* Patients Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          {loading ? (
            <div className="p-5">
              <SkeletonTable rows={6} cols={6} />
            </div>
          ) : patients.length === 0 ? (
            <div className="p-12 text-center">
              <FiUsers className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="text-sm font-bold text-slate-800">No Matching Patients</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Try clearing filters or register a new inpatient record.
              </p>
              <div className="flex justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    onClick={clearAllFilters}
                    className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset Filters
                  </button>
                )}
                <Link
                  href="/patients/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
                >
                  <FiUserPlus className="w-3.5 h-3.5" /> Register New Patient
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5 text-left">Patient &amp; Reg. No</th>
                    <th className="px-4 py-3.5 text-left">Age / Contact</th>
                    <th className="px-4 py-3.5 text-left">Latest Admission &amp; Diagnosis</th>
                    <th className="px-4 py-3.5 text-left">Dept / Ward / Consultant</th>
                    <th className="px-4 py-3.5 text-center">Visits</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {patients.map((p) => {
                    const latestAdm = p.admissions?.[0];
                    const deptLabel = latestAdm?.department?.name;
                    const wardLabel = latestAdm?.ward?.name || latestAdm?.wardName;
                    const bedLabel = latestAdm?.bed?.bedNumber || latestAdm?.bedNumber;
                    const docLabel = latestAdm?.consultant?.name || latestAdm?.consultantName;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-4">
                          <Link
                            href={`/patients/${p.id}`}
                            className="font-bold text-slate-900 hover:text-blue-600 transition-colors block"
                          >
                            {p.name}
                          </Link>
                          <span className="inline-block mt-0.5 font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.2">
                            {p.patientNumber}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="font-semibold text-slate-800">
                            {p.age} yrs • {p.gender}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {p.phone || "No phone"}
                          </div>
                        </td>
                        <td className="px-4 py-4 max-w-xs">
                          {latestAdm ? (
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    latestAdm.status === "ACTIVE"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : latestAdm.status === "TRANSFERRED"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {latestAdm.status}
                                </span>
                                <Link
                                  href={`/admissions/${latestAdm.id}`}
                                  className="font-mono text-[11px] font-semibold text-slate-700 hover:text-blue-600"
                                >
                                  {latestAdm.ipdNumber}
                                </Link>
                              </div>
                              <p className="text-xs text-slate-700 mt-1 truncate">
                                {latestAdm.primaryDiagnosis}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">No admissions yet</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs">
                          {latestAdm ? (
                            <div className="space-y-0.5">
                              {deptLabel && (
                                <div className="font-semibold text-indigo-700">
                                  {deptLabel}
                                </div>
                              )}
                              {docLabel && (
                                <div className="text-slate-700 truncate max-w-[180px]">
                                  {docLabel}
                                </div>
                              )}
                              {(wardLabel || bedLabel) && (
                                <div className="text-[11px] text-slate-500">
                                  {wardLabel}
                                  {bedLabel ? ` · Bed ${bedLabel}` : ""}
                                </div>
                              )}
                              {!deptLabel && !docLabel && !wardLabel && (
                                <span className="text-slate-400">—</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className="inline-flex items-center justify-center min-w-[26px] h-6 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                            {p._count.admissions}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/patients/${p.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold transition-colors"
                            >
                              <span>Patient View</span>
                              <FiArrowRight className="w-3 h-3" />
                            </Link>
                            {(() => {
                              const activeAdm =
                                p.activeAdmission ||
                                (latestAdm?.status === "ACTIVE"
                                  ? { id: latestAdm.id, ipdNumber: latestAdm.ipdNumber }
                                  : null);
                              if (activeAdm) {
                                return (
                                  <Link
                                    href={`/admissions/${activeAdm.id}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-colors"
                                    title={`Currently admitted (${activeAdm.ipdNumber})`}
                                  >
                                    <span>Active IPD</span>
                                  </Link>
                                );
                              }
                              return (
                                <Link
                                  href={`/admissions/new?patientId=${p.id}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold transition-colors"
                                >
                                  <FiPlus className="w-3 h-3" />
                                  <span>Admit</span>
                                </Link>
                              );
                            })()}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 bg-white rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <FiChevronLeft className="w-3.5 h-3.5" /> Previous
              </button>
              <span className="text-xs font-semibold text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 bg-white rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next <FiChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
