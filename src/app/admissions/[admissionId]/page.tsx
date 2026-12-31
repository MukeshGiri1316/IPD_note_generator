import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import {
  ADMISSION_FULL_INCLUDE,
  formatConsultantDisplayName,
} from "@/lib/hospital/admission-context";
import { EditAdmissionModalButton } from "@/components/admissions/EditAdmissionModalButton";
import {
  FiChevronLeft,
  FiZap,
  FiPlus,
  FiUser,
  FiCalendar,
  FiMapPin,
  FiLayers,
  FiActivity,
  FiFileText,
  FiArrowRight,
  FiClipboard,
} from "react-icons/fi";

interface PageProps {
  params: Promise<{ admissionId: string }>;
}

export default async function AdmissionDetailPage({ params }: PageProps) {
  try {
    await requireSession();
  } catch {
    redirect("/login");
  }

  const { admissionId } = await params;

  const admission = await prisma.admission.findUnique({
    where: { id: admissionId },
    include: {
      ...ADMISSION_FULL_INCLUDE,
      documents: {
        orderBy: { createdAt: "desc" },
        include: {
          template: { select: { name: true, slug: true } },
          createdBy: { select: { name: true } },
          approvedBy: { select: { name: true } },
        },
      },
    },
  });

  if (!admission) {
    notFound();
  }

  const p = admission.patient;
  const consultantLabel = formatConsultantDisplayName(
    admission.consultant,
    admission.consultantName
  );
  const wardLabel = admission.ward?.name || admission.wardName;
  const bedLabel = admission.bed?.bedNumber || admission.bedNumber;

  const statusBadgeClass =
    admission.status === "ACTIVE"
      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
      : admission.status === "DISCHARGED"
      ? "bg-slate-600/40 text-slate-200 border border-slate-500/40"
      : "bg-amber-500/20 text-amber-200 border border-amber-400/40";

  const clinicalSections = [
    {
      label: "Presenting Symptoms",
      value: admission.symptoms,
    },
    {
      label: "Clinical History",
      value: admission.clinicalHistory,
    },
    {
      label: "Examination Findings",
      value: admission.examinationFindings,
    },
    {
      label: "Treatment Given",
      value: admission.treatmentDetails,
    },
  ].filter((sec) => Boolean(sec.value));

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto space-y-6">
        {/* Top Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <Link
              href="/patients"
              className="inline-flex items-center gap-1 font-semibold hover:text-blue-600 transition-colors"
            >
              <FiChevronLeft className="w-3.5 h-3.5" />
              <span>Patients</span>
            </Link>
            <span>/</span>
            <Link
              href={`/patients/${p.id}`}
              className="font-semibold hover:text-blue-600 transition-colors"
            >
              {p.name}
            </Link>
            <span>/</span>
            <span className="font-mono font-bold text-slate-800">
              {admission.ipdNumber}
            </span>
          </div>
          <Link
            href={`/patients/${p.id}`}
            className="text-xs font-semibold text-blue-600 hover:text-blue-800"
          >
            View Patient Profile →
          </Link>
        </div>

        {/* Hero Admission Card */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 rounded-2xl p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-100 shrink-0">
              <FiClipboard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight font-mono">
                  {admission.ipdNumber}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${statusBadgeClass}`}
                >
                  {admission.status}
                </span>
                {admission.department?.name && (
                  <span className="rounded-full bg-indigo-500/20 border border-indigo-400/30 px-2.5 py-0.5 text-xs font-semibold text-indigo-200">
                    {admission.department.name}
                  </span>
                )}
              </div>

              <div className="text-sm text-slate-200 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Patient:</span>
                <Link
                  href={`/patients/${p.id}`}
                  className="font-bold text-white hover:text-blue-300 underline decoration-blue-400/50 underline-offset-2"
                >
                  {p.name}
                </Link>
                <span className="text-slate-400">•</span>
                <span className="text-slate-300">
                  {p.age} Years / {p.gender}
                </span>
                <span className="text-slate-400">•</span>
                <span className="font-mono text-xs text-blue-200">
                  {p.patientNumber}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <EditAdmissionModalButton
              admission={{
                id: admission.id,
                ipdNumber: admission.ipdNumber,
                status: admission.status,
                admissionDate: admission.admissionDate.toISOString(),
                dischargeDate: admission.dischargeDate
                  ? admission.dischargeDate.toISOString()
                  : null,
                primaryDiagnosis: admission.primaryDiagnosis,
                secondaryDiagnosis: admission.secondaryDiagnosis,
                symptoms: admission.symptoms,
                clinicalHistory: admission.clinicalHistory,
                examinationFindings: admission.examinationFindings,
                treatmentDetails: admission.treatmentDetails,
                departmentId: admission.departmentId,
                consultantId: admission.consultantId,
                diagnosisId: admission.diagnosisId,
                wardId: admission.wardId,
                wardLocationId: admission.ward?.locationId || null,
                bedId: admission.bedId,
                patientName: p.name,
                patientNumber: p.patientNumber,
              }}
            />
            <Link
              href={`/documents/create?admissionId=${admission.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white shadow transition-colors"
            >
              <FiZap className="w-3.5 h-3.5" />
              <span>Generate IPD Note</span>
            </Link>
          </div>
        </div>

        {/* Key Metadata Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FiLayers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Department
              </span>
              <span className="text-sm font-semibold text-slate-900 block truncate">
                {admission.department?.name || "Not assigned"}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <FiUser className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Consultant In-Charge
              </span>
              <span className="text-sm font-semibold text-slate-900 block truncate">
                {consultantLabel}
              </span>
              {admission.consultant?.signatureUrl && (
                <img
                  src={admission.consultant.signatureUrl}
                  alt="Consultant Signature"
                  className="mt-1.5 h-7 max-w-[110px] object-contain border border-slate-200 rounded bg-slate-50 px-1.5 py-0.5"
                />
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
              <FiMapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold uppercase text-slate-400 block">
                Ward &amp; Bed
              </span>
              <span className="text-sm font-semibold text-slate-900 block">
                {wardLabel || "Not assigned"}
                {bedLabel ? ` • Bed ${bedLabel}` : ""}
              </span>
              {admission.ward?.location?.name && (
                <span className="text-xs text-slate-500 block mt-0.5">
                  {admission.ward.location.name}
                </span>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FiCalendar className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400 block">
                  Admitted On
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {new Date(admission.admissionDate).toLocaleDateString()}
                </span>
              </div>
              <div className="text-xs text-slate-500">
                Discharged:{" "}
                <span className="font-semibold text-slate-700">
                  {admission.dischargeDate
                    ? new Date(admission.dischargeDate).toLocaleDateString()
                    : "Still admitted"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Diagnosis & Clinical Profile */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <FiActivity className="w-4 h-4 text-blue-600" />
              <span>Diagnosis &amp; Clinical Record</span>
            </h2>
            {admission.diagnosis?.name && (
              <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                Catalog: {admission.diagnosis.name}
              </span>
            )}
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 block">
                  Primary Diagnosis
                </span>
                <p className="text-base font-bold text-slate-900 mt-1">
                  {admission.primaryDiagnosis}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Secondary Diagnosis / Comorbidities
                </span>
                <p className="text-sm font-medium text-slate-800 mt-1">
                  {admission.secondaryDiagnosis || "None recorded"}
                </p>
              </div>
            </div>

            {clinicalSections.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {clinicalSections.map((sec) => (
                  <div
                    key={sec.label}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-1"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                      {sec.label}
                    </span>
                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {sec.value}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                No additional clinical notes recorded yet. Use Edit Admission above to update clinical history, symptoms, examination findings, or treatment.
              </p>
            )}
          </div>
        </div>

        {/* IPD Documents */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-blue-600" />
              <span>IPD Documents ({admission.documents.length})</span>
            </h2>
            <Link
              href={`/documents/create?admissionId=${admission.id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              <FiPlus className="w-3.5 h-3.5" />
              <span>Generate New Document</span>
            </Link>
          </div>

          {admission.documents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No clinical documents generated yet for this admission.{" "}
              <Link
                href={`/documents/create?admissionId=${admission.id}`}
                className="text-blue-600 underline font-semibold"
              >
                Click here to generate one with AI
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {admission.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-5 sm:px-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {doc.template?.name || "IPD Clinical Document"}
                      </span>
                      <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {doc.noteType}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          doc.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : doc.status === "REVIEWED"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {doc.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Created by {doc.createdBy.name} on{" "}
                      {new Date(doc.createdAt).toLocaleString()}
                      {doc.approvedBy && ` • Approved by Dr. ${doc.approvedBy.name}`}
                    </p>
                  </div>

                  <Link
                    href={`/documents/${doc.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3.5 py-1.5 text-xs font-semibold text-blue-700 transition-colors shrink-0"
                  >
                    <span>Open Document</span>
                    <FiArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
