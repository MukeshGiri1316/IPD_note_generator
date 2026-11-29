import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  HiOutlineUsers,
  HiOutlineDocumentText,
  HiOutlineUserPlus,
  HiOutlineSparkles,
  HiOutlineBeaker,
  HiOutlinePaintBrush,
  HiOutlineArrowRight,
  HiOutlinePlus,
  HiOutlineClock,
  HiOutlineCalendarDays,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { TbBed } from "react-icons/tb";

export default async function DashboardPage() {
  let session;
  try {
    session = await requireSession();
  } catch {
    redirect("/login");
  }

  // Fetch summary counts
  const [patientCount, activeAdmissionCount, documentCount] = await Promise.all([
    prisma.patient.count(),
    prisma.admission.count({ where: { status: "ACTIVE" } }),
    prisma.document.count(),
  ]);

  const recentAdmissions = await prisma.admission.findMany({
    take: 6,
    orderBy: { createdAt: "desc" },
    include: {
      patient: true,
      documents: {
        select: { id: true, status: true },
      },
    },
  });

  const todayFormatted = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 sm:p-8 text-white mb-8 shadow-sm relative overflow-hidden">
          <div className="absolute right-0 top-0 -mt-10 -mr-10 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  <HiOutlineShieldCheck className="w-3.5 h-3.5" />
                  {session.role} Portal
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <HiOutlineCalendarDays className="w-3.5 h-3.5" />
                  {todayFormatted}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Welcome back, {session.name}
              </h1>
              <p className="text-slate-300 text-sm mt-1 max-w-xl">
                Hospital Inpatient Clinical Records & AI Documentation Console. Monitor active beds, create clinical notes, and manage patient care.
              </p>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href="/patients/new"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
              >
                <HiOutlineUserPlus className="w-4 h-4" />
                <span>New Patient</span>
              </Link>
              <Link
                href="/documents/create"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold backdrop-blur-xs border border-white/15 transition-all"
              >
                <HiOutlineSparkles className="w-4 h-4 text-blue-300" />
                <span>Generate Note</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          {/* Total Patients Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Total Registered Patients
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                  {patientCount}
                </p>
                <p className="text-xs text-slate-400 mt-1">Hospital master records</p>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <HiOutlineUsers className="w-7 h-7" />
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
              <Link
                href="/patients"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
              >
                <span>View all patients</span>
                <HiOutlineArrowRight className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[11px] text-slate-400">All departments</span>
            </div>
          </div>

          {/* Active Admissions Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Active IPD Admissions
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                  {activeAdmissionCount}
                </p>
                <p className="text-xs text-emerald-600 font-medium mt-1">Currently admitted in ward</p>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <TbBed className="w-7 h-7" />
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
              <Link
                href="/patients"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-800 transition-colors"
              >
                <span>Manage admissions</span>
                <HiOutlineArrowRight className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[11px] text-slate-400">Bed allocation</span>
            </div>
          </div>

          {/* Clinical Documents Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Clinical Documents
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                  {documentCount}
                </p>
                <p className="text-xs text-purple-600 font-medium mt-1">Discharge & progress notes</p>
              </div>
              <div className="w-13 h-13 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                <HiOutlineDocumentText className="w-7 h-7" />
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
              <Link
                href="/documents"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 hover:text-purple-800 transition-colors"
              >
                <span>Browse documents</span>
                <HiOutlineArrowRight className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[11px] text-slate-400">PDF & AI drafts</span>
            </div>
          </div>
        </div>

        {/* Quick Actions Panel */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 mb-8 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                Clinical Quick Actions
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fast shortcuts for daily hospital workflow
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              href="/patients/new"
              className="group flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-all"
            >
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 group-hover:scale-105 transition-transform flex-shrink-0">
                <HiOutlineUserPlus className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                  Add New Patient
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Register demographics, contact, and ID
                </p>
              </div>
            </Link>

            <Link
              href="/documents/create"
              className="group flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all"
            >
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 group-hover:scale-105 transition-transform flex-shrink-0">
                <HiOutlineSparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors">
                  Generate IPD Note
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  AI-assisted discharge & doctor assessment
                </p>
              </div>
            </Link>

            <Link
              href="/lab-generator"
              className="group flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 transition-all"
            >
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 group-hover:scale-105 transition-transform flex-shrink-0">
                <HiOutlineBeaker className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 group-hover:text-amber-600 transition-colors">
                  Lab Generator
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Upload CSV/Excel & generate batch reports
                </p>
              </div>
            </Link>

            <Link
              href="/admin/templates"
              className="group flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all"
            >
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 group-hover:scale-105 transition-transform flex-shrink-0">
                <HiOutlinePaintBrush className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-600 transition-colors">
                  Template Studio
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  Visual drag-and-drop template builder
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* Recent Admissions Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                <HiOutlineClock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Inpatient Admissions
                </h2>
                <p className="text-[11px] text-slate-500">
                  Latest admitted patients awaiting clinical notes or discharge
                </p>
              </div>
            </div>
            <Link
              href="/patients"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
            >
              <span>View all admissions</span>
              <HiOutlineArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentAdmissions.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              <TbBed className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-semibold text-slate-700">No active admissions recorded yet.</p>
              <p className="text-xs text-slate-400 mt-1">Start by registering a new patient and creating an IPD admission.</p>
              <div className="mt-4">
                <Link
                  href="/patients/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  <HiOutlinePlus className="w-3.5 h-3.5" />
                  Add First Patient
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50/75 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="px-6 py-3 text-left">IPD Number</th>
                    <th className="px-6 py-3 text-left">Patient Details</th>
                    <th className="px-6 py-3 text-left">Primary Diagnosis</th>
                    <th className="px-6 py-3 text-left">Admission Date</th>
                    <th className="px-6 py-3 text-left">Status</th>
                    <th className="px-6 py-3 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {recentAdmissions.map((adm) => {
                    const initials = adm.patient.name
                      ? adm.patient.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()
                      : "PT";

                    return (
                      <tr key={adm.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-6 py-4 font-mono font-bold text-blue-600">
                          {adm.ipdNumber}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                              {initials}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900">{adm.patient.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {adm.patient.patientNumber} • {adm.patient.age}y / {adm.patient.gender}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {adm.primaryDiagnosis}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          {new Date(adm.admissionDate).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              adm.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                adm.status === "ACTIVE" ? "bg-emerald-500" : "bg-slate-400"
                              }`}
                            />
                            {adm.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/admissions/${adm.id}`}
                              className="px-2.5 py-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded text-xs font-medium transition-colors"
                            >
                              Details
                            </Link>
                            <Link
                              href={`/documents/create?admissionId=${adm.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold transition-colors"
                            >
                              <HiOutlinePlus className="w-3 h-3" />
                              <span>Note</span>
                            </Link>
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
      </main>
    </div>
  );
}
