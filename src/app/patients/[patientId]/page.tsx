import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { EditPatientModalButton } from "@/components/patients/EditPatientModalButton";
import { formatConsultantDisplayName } from "@/lib/hospital/admission-context";
import {
  FiPlus,
  FiZap,
  FiFileText,
  FiPhone,
  FiCalendar,
  FiMapPin,
  FiUser,
  FiArrowRight,
  FiChevronLeft,
} from "react-icons/fi";

interface PageProps {
  params: Promise<{ patientId: string }>;
}

export default async function PatientDetailPage({ params }: PageProps) {
  try {
    await requireSession();
  } catch {
    redirect("/login");
  }

  const { patientId } = await params;

  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    include: {
      admissions: {
        orderBy: { admissionDate: "desc" },
        include: {
          department: { select: { name: true } },
          consultant: {
            select: { name: true, qualification: true, signatureUrl: true },
          },
          ward: {
            select: { name: true, location: { select: { name: true } } },
          },
          bed: { select: { bedNumber: true } },
          documents: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              status: true,
              noteType: true,
              createdAt: true,
              template: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!patient) {
    notFound();
  }

  const activeAdmission =
    patient.admissions.find((a) => a.status === "ACTIVE") || null;

  const initials = patient.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/patients"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-colors"
          >
            <FiChevronLeft className="w-4 h-4" />
            <span>Back to Patients &amp; Admissions</span>
          </Link>
        </div>

        {/* Patient Profile Hero Card */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-xl font-bold text-blue-100 shrink-0">
              {initials || <FiUser className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight">{patient.name}</h1>
                <span className="rounded-full bg-blue-500/20 border border-blue-400/30 px-2.5 py-0.5 text-xs font-mono font-semibold text-blue-200">
                  {patient.patientNumber}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {patient.age} Years • {patient.gender} • {patient.admissions.length} IPD Admission
                {patient.admissions.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <EditPatientModalButton
              patient={{
                id: patient.id,
                patientNumber: patient.patientNumber,
                name: patient.name,
                age: patient.age,
                gender: patient.gender,
                dateOfBirth: patient.dateOfBirth ? patient.dateOfBirth.toISOString() : null,
                phone: patient.phone,
                address: patient.address,
              }}
            />
            {activeAdmission ? (
              <Link
                href={`/admissions/${activeAdmission.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 px-4 py-2 text-xs font-semibold text-emerald-100 shadow transition-colors"
              >
                <span>Active IPD ({activeAdmission.ipdNumber})</span>
                <FiArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                href={`/admissions/new?patientId=${patient.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow transition-colors"
              >
                <FiPlus className="w-4 h-4" />
                <span>New IPD Admission</span>
              </Link>
            )}
          </div>
        </div>

        {/* Demographics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FiPhone className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Phone Number
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {patient.phone || "Not recorded"}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <FiCalendar className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Date of Birth
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {patient.dateOfBirth
                  ? new Date(patient.dateOfBirth).toLocaleDateString()
                  : "Not recorded"}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3 sm:col-span-2">
            <div className="w-9 h-9 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
              <FiMapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Residential Address
              </span>
              <span className="text-sm font-semibold text-slate-900 break-words">
                {patient.address || "Not recorded"}
              </span>
            </div>
          </div>
        </div>

        {/* Admissions History */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              IPD Admission History ({patient.admissions.length})
            </h2>
            {!activeAdmission && (
              <Link
                href={`/admissions/new?patientId=${patient.id}`}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
              >
                + Create admission
              </Link>
            )}
          </div>

          {patient.admissions.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No IPD admissions recorded for this patient yet.{" "}
              <Link
                href={`/admissions/new?patientId=${patient.id}`}
                className="text-blue-600 underline font-semibold"
              >
                Create the first admission
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {patient.admissions.map((adm) => {
                const consultantLabel = formatConsultantDisplayName(
                  adm.consultant,
                  adm.consultantName
                );
                const wardLabel = adm.ward?.name || adm.wardName;
                const bedLabel = adm.bed?.bedNumber || adm.bedNumber;

                return (
                  <div key={adm.id} className="p-6 hover:bg-slate-50/60 transition-colors space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-0.5">
                          {adm.ipdNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            adm.status === "ACTIVE"
                              ? "bg-emerald-100 text-emerald-800"
                              : adm.status === "TRANSFERRED"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {adm.status}
                        </span>
                        {adm.department?.name && (
                          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                            {adm.department.name}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/documents/create?admissionId=${adm.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors"
                        >
                          <FiZap className="w-3.5 h-3.5" />
                          <span>Generate Note</span>
                        </Link>
                        <Link
                          href={`/admissions/${adm.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700 transition-colors"
                        >
                          <span>Admission Details</span>
                          <FiArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs">
                      <div>
                        <span className="font-semibold text-slate-400 uppercase text-[10px] block">
                          Admitted / Discharged
                        </span>
                        <span className="font-semibold text-slate-800">
                          {new Date(adm.admissionDate).toLocaleDateString()} →{" "}
                          {adm.dischargeDate
                            ? new Date(adm.dischargeDate).toLocaleDateString()
                            : "Active"}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-400 uppercase text-[10px] block">
                          Consultant
                        </span>
                        <span className="font-semibold text-slate-800">
                          {consultantLabel}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-400 uppercase text-[10px] block">
                          Ward / Bed
                        </span>
                        <span className="font-semibold text-slate-800">
                          {wardLabel || "—"}
                          {bedLabel ? ` · Bed ${bedLabel}` : ""}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-400 uppercase text-[10px] block">
                          Primary Diagnosis
                        </span>
                        <span className="text-slate-900 font-bold">
                          {adm.primaryDiagnosis}
                        </span>
                      </div>
                    </div>

                    {/* Documents generated for this admission */}
                    {adm.documents.length > 0 && (
                      <div className="pt-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                          Clinical Documents ({adm.documents.length})
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {adm.documents.map((doc) => (
                            <Link
                              key={doc.id}
                              href={`/documents/${doc.id}`}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:shadow-2xs text-xs transition-all"
                            >
                              <FiFileText className="w-3.5 h-3.5 text-blue-600" />
                              <span className="font-semibold text-slate-800">
                                {doc.template?.name || "Clinical Note"}
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                                  doc.status === "APPROVED"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {doc.status}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
