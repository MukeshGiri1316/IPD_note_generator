"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import Navbar from "@/components/Navbar";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AdmissionCreateSchema, AdmissionCreateInput } from "@/lib/validation/admission";
import {
  QUERY_KEYS,
  useMasterDataQuery,
  usePatientsListQuery,
} from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { StatusBar, useFeedback } from "@/components/ui/StatusFeedbackProvider";

function NewAdmissionContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const searchParams = useSearchParams();
  const initialPatientId = searchParams.get("patientId") || "";

  const { data: patientsData } = usePatientsListQuery("", 1, 100);
  const allPatients: {
    id: string;
    name: string;
    patientNumber: string;
    activeAdmission?: { id: string; ipdNumber: string } | null;
  }[] = patientsData?.patients || [];

  const { data: masterData, isLoading: loadingMasters } = useMasterDataQuery();
  const departments: any[] = masterData?.departments || [];
  const doctors: any[] = masterData?.doctors || [];
  const diagnoses: any[] = masterData?.diagnoses || [];
  const wardLocations: any[] = masterData?.wardLocations || [];
  const wards: any[] = masterData?.wards || [];
  const beds: any[] = masterData?.beds || [];

  const [patient, setPatient] = useState<{
    id: string;
    name: string;
    patientNumber: string;
    activeAdmission?: { id: string; ipdNumber: string } | null;
  } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Cascading selections
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [selectedConsultantId, setSelectedConsultantId] = useState("");
  const [selectedDiagnosisId, setSelectedDiagnosisId] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [selectedWardId, setSelectedWardId] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");
  const [selectedSymptomChips, setSelectedSymptomChips] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AdmissionCreateInput>({
    resolver: zodResolver(AdmissionCreateSchema),
    defaultValues: {
      patientId: initialPatientId,
      admissionDate: new Date().toISOString().split("T")[0],
    },
  });

  const selectedPatientId = watch("patientId");
  const currentSymptoms = watch("symptoms") || "";

  useEffect(() => {
    if (!selectedPatientId) {
      setPatient(null);
      return;
    }
    const p = allPatients.find((item) => item.id === selectedPatientId);
    if (p) {
      setPatient(p);
    } else {
      fetch(`/api/patients/${selectedPatientId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.patient) {
            const active = Array.isArray(data.patient.admissions)
              ? data.patient.admissions.find((a: any) => a.status === "ACTIVE")
              : null;
            setPatient({
              id: data.patient.id,
              name: data.patient.name,
              patientNumber: data.patient.patientNumber,
              activeAdmission: active
                ? { id: active.id, ipdNumber: active.ipdNumber }
                : null,
            });
          }
        })
        .catch(() => {});
    }
  }, [selectedPatientId, allPatients]);

  // Department-filtered Consultants & Diagnoses
  const filteredDoctors = useMemo(() => {
    if (!selectedDepartmentId) return doctors;
    return doctors.filter((d) => d.departmentId === selectedDepartmentId);
  }, [doctors, selectedDepartmentId]);

  const filteredDiagnoses = useMemo(() => {
    if (!selectedDepartmentId) return diagnoses;
    return diagnoses.filter((dx) => dx.departmentId === selectedDepartmentId);
  }, [diagnoses, selectedDepartmentId]);

  const activeDiagnosisObj = useMemo(
    () => diagnoses.find((dx) => dx.id === selectedDiagnosisId) || null,
    [diagnoses, selectedDiagnosisId]
  );

  const activeDoctorObj = useMemo(
    () => doctors.find((d) => d.id === selectedConsultantId) || null,
    [doctors, selectedConsultantId]
  );

  // Location -> Ward -> Bed cascading filters
  const filteredWards = useMemo(() => {
    if (!selectedLocationId) return wards;
    return wards.filter((w) => w.locationId === selectedLocationId);
  }, [wards, selectedLocationId]);

  const filteredBeds = useMemo(() => {
    if (!selectedWardId) return [];
    return beds.filter((b) => b.wardId === selectedWardId && b.isActive);
  }, [beds, selectedWardId]);

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDepartmentId(deptId);
    setValue("departmentId", deptId || null);

    // Clear doctor or diagnosis if it doesn't belong to the newly chosen department
    if (deptId && selectedConsultantId) {
      const doc = doctors.find((d) => d.id === selectedConsultantId);
      if (doc && doc.departmentId !== deptId) {
        setSelectedConsultantId("");
        setValue("consultantId", null);
      }
    }
    if (deptId && selectedDiagnosisId) {
      const dx = diagnoses.find((d) => d.id === selectedDiagnosisId);
      if (dx && dx.departmentId !== deptId) {
        setSelectedDiagnosisId("");
        setValue("diagnosisId", null);
        setSelectedSymptomChips([]);
      }
    }
  };

  const handleDoctorChange = (docId: string) => {
    setSelectedConsultantId(docId);
    setValue("consultantId", docId || null);
    const doc = doctors.find((d) => d.id === docId);
    if (doc) {
      setValue(
        "consultantName",
        doc.qualification ? `${doc.name}, ${doc.qualification}` : doc.name
      );
      if (!selectedDepartmentId && doc.departmentId) {
        setSelectedDepartmentId(doc.departmentId);
        setValue("departmentId", doc.departmentId);
      }
    }
  };

  const handleDiagnosisSelect = (dxId: string) => {
    setSelectedDiagnosisId(dxId);
    setValue("diagnosisId", dxId || null);
    setSelectedSymptomChips([]);
    const dx = diagnoses.find((d) => d.id === dxId);
    if (!dx) return;

    setValue("primaryDiagnosis", dx.name);
    if (dx.defaultSecondary) {
      setValue("secondaryDiagnosis", dx.defaultSecondary);
    }
    if (dx.typicalFindings) {
      setValue("examinationFindings", dx.typicalFindings);
    }
    if (dx.typicalTreatment) {
      setValue("treatmentDetails", dx.typicalTreatment);
    }
    if (!selectedDepartmentId && dx.departmentId) {
      setSelectedDepartmentId(dx.departmentId);
      setValue("departmentId", dx.departmentId);
    }
    const syms: string[] = Array.isArray(dx.commonSymptoms) ? dx.commonSymptoms : [];
    if (syms.length > 0 && !currentSymptoms.trim()) {
      setSelectedSymptomChips(syms);
      setValue("symptoms", syms.join(", "));
    }
  };

  const toggleSymptomChip = (sym: string) => {
    const existingList = (currentSymptoms || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    let nextList: string[];
    if (existingList.includes(sym)) {
      nextList = existingList.filter((s) => s !== sym);
    } else {
      nextList = [...existingList, sym];
    }
    setSelectedSymptomChips(nextList);
    setValue("symptoms", nextList.join(", "));
  };

  const handleLocationChange = (locId: string) => {
    setSelectedLocationId(locId);
    setSelectedWardId("");
    setSelectedBedId("");
    setValue("wardId", null);
    setValue("bedId", null);
  };

  const handleWardChange = (wardId: string) => {
    setSelectedWardId(wardId);
    setSelectedBedId("");
    setValue("wardId", wardId || null);
    setValue("bedId", null);
    const w = wards.find((item) => item.id === wardId);
    if (w) {
      setValue("wardName", w.name);
      if (!selectedLocationId && w.locationId) {
        setSelectedLocationId(w.locationId);
      }
    }
  };

  const handleBedChange = (bedId: string) => {
    setSelectedBedId(bedId);
    setValue("bedId", bedId || null);
    const b = beds.find((item) => item.id === bedId);
    if (b) {
      setValue("bedNumber", b.bedNumber);
    }
  };

  const onSubmit = async (data: AdmissionCreateInput) => {
    try {
      setServerError(null);
      setLoading(true);

      const res = await fetch("/api/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          departmentId: selectedDepartmentId || null,
          consultantId: selectedConsultantId || null,
          diagnosisId: selectedDiagnosisId || null,
          wardId: selectedWardId || null,
          bedId: selectedBedId || null,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to create admission");
      }

      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
      queryClient.invalidateQueries({ queryKey: ["admin", "beds"] });
      feedback.success(`Admitted ${patient?.name || "patient"} (${data.ipdNumber})`);
      router.push(`/admissions/${json.admission.id}`);
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error creating admission";
      setServerError(msg);
      feedback.error(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 overflow-y-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">New IPD Admission</h1>
            <p className="text-sm text-gray-500 mt-1">
              Assign patient, department, consultant, department-bound diagnosis, and ward/bed allocation
            </p>
          </div>
          <Link
            href={patient ? `/patients/${patient.id}` : "/patients"}
            className="text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded px-3 py-1.5"
          >
            ← Back
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-xs">
          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            {serverError && (
              <StatusBar
                variant="error"
                critical
                title="Admission error"
                message={serverError}
                onDismiss={() => setServerError(null)}
              />
            )}

            {/* Patient Selector */}
            <div className="bg-blue-50/50 p-4 rounded-lg border border-blue-100">
              <label className="block text-sm font-semibold text-gray-800 mb-1">
                Select Patient *
              </label>
              <select
                {...register("patientId")}
                onChange={(e) => setValue("patientId", e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value="">-- Choose a patient --</option>
                {allPatients.map((p) => (
                  <option key={p.id} value={p.id} disabled={Boolean(p.activeAdmission)}>
                    {p.name} ({p.patientNumber})
                    {p.activeAdmission ? ` — Already Admitted (${p.activeAdmission.ipdNumber})` : ""}
                  </option>
                ))}
              </select>
              {patient?.activeAdmission && (
                <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-center justify-between gap-2">
                  <span>
                    <strong>{patient.name}</strong> is already admitted under{" "}
                    <span className="font-mono font-bold">{patient.activeAdmission.ipdNumber}</span>.
                  </span>
                  <Link
                    href={`/admissions/${patient.activeAdmission.id}`}
                    className="font-semibold text-blue-700 hover:underline shrink-0"
                  >
                    Open Active Admission →
                  </Link>
                </div>
              )}
              {errors.patientId && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.patientId.message}
                </p>
              )}
            </div>

            {/* Admission Basics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  IPD Number *
                </label>
                <input
                  type="text"
                  {...register("ipdNumber")}
                  placeholder="e.g. IPD-2026-101"
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
                {errors.ipdNumber && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.ipdNumber.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Admission Date *
                </label>
                <input
                  type="date"
                  {...register("admissionDate")}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
                {errors.admissionDate && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.admissionDate.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Discharge Date (Optional)
                </label>
                <input
                  type="date"
                  {...register("dischargeDate")}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Department & Consultant Selection */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Department &amp; Consultant In-Charge
                </h3>
                {loadingMasters && (
                  <Loader variant="inline" size="xs" label="Loading hospital masters..." />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Department (Filters Doctors &amp; Diagnoses)
                  </label>
                  <select
                    value={selectedDepartmentId}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- All Departments --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Consultant Doctor
                  </label>
                  <select
                    value={selectedConsultantId}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Consultant Doctor --</option>
                    {filteredDoctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}
                        {doc.qualification ? `, ${doc.qualification}` : ""}
                        {doc.signatureUrl ? " ✓ Signature" : ""}
                      </option>
                    ))}
                  </select>
                  {activeDoctorObj?.signatureUrl && (
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-emerald-700">
                      <span>Verified signature will auto-attach to documents:</span>
                      <img
                        src={activeDoctorObj.signatureUrl}
                        alt="Consultant Signature"
                        className="h-6 max-w-[90px] object-contain border border-emerald-200 rounded bg-white px-1"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Ward Location -> Ward -> Bed Selection */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Ward &amp; Bed Assignment
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Ward Location
                  </label>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => handleLocationChange(e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- All Locations --</option>
                    {wardLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Ward
                  </label>
                  <select
                    value={selectedWardId}
                    onChange={(e) => handleWardChange(e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- Select Ward --</option>
                    {filteredWards.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.wardType})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Bed
                  </label>
                  <select
                    value={selectedBedId}
                    onChange={(e) => handleBedChange(e.target.value)}
                    disabled={!selectedWardId}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
                  >
                    <option value="">
                      {selectedWardId ? "-- Select Bed --" : "-- Select Ward First --"}
                    </option>
                    {filteredBeds.map((b) => (
                      <option
                        key={b.id}
                        value={b.id}
                        disabled={b.status === "MAINTENANCE"}
                      >
                        {b.bedNumber} ({b.bedType} · {b.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Department-Bound Diagnosis & Symptoms */}
            <div className="space-y-4 pt-2 border-t border-gray-100">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Registered Diagnosis ({selectedDepartmentId ? "Department Filtered" : "All"})
                  </label>
                  <select
                    value={selectedDiagnosisId}
                    onChange={(e) => handleDiagnosisSelect(e.target.value)}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">-- Custom / Manual Diagnosis --</option>
                    {filteredDiagnoses.map((dx) => (
                      <option key={dx.id} value={dx.id}>
                        {dx.name}
                        {dx.icdCode ? ` (${dx.icdCode})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Primary Diagnosis *
                  </label>
                  <input
                    type="text"
                    {...register("primaryDiagnosis")}
                    placeholder="e.g. Acute Gastroenteritis"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                  {errors.primaryDiagnosis && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.primaryDiagnosis.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Secondary Diagnosis (Optional)
                  </label>
                  <input
                    type="text"
                    {...register("secondaryDiagnosis")}
                    placeholder="e.g. Type 2 Diabetes Mellitus"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              {activeDiagnosisObj &&
                Array.isArray(activeDiagnosisObj.commonSymptoms) &&
                activeDiagnosisObj.commonSymptoms.length > 0 && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 space-y-2">
                    <span className="block text-xs font-bold text-indigo-900">
                      Common Symptoms for {activeDiagnosisObj.name} (click to include/remove):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeDiagnosisObj.commonSymptoms as string[]).map((sym) => {
                        const active =
                          selectedSymptomChips.includes(sym) ||
                          currentSymptoms
                            .split(",")
                            .map((s) => s.trim())
                            .includes(sym);
                        return (
                          <button
                            key={sym}
                            type="button"
                            onClick={() => toggleSymptomChip(sym)}
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium border transition-colors ${
                              active
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100"
                            }`}
                          >
                            {active ? `✓ ${sym}` : `+ ${sym}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              <h3 className="text-sm font-semibold text-gray-900">
                Clinical Information (Pre-filled from Diagnosis protocol where available)
              </h3>

              <div>
                <label className="block text-xs font-medium text-gray-600">
                  Presenting Symptoms
                </label>
                <textarea
                  rows={2}
                  {...register("symptoms")}
                  placeholder="e.g. Loose stools x 2 days, vomiting x 1 day, low grade fever..."
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600">
                  Clinical History &amp; Comorbidities
                </label>
                <textarea
                  rows={2}
                  {...register("clinicalHistory")}
                  placeholder="e.g. Known hypertensive on medication, no known drug allergies..."
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600">
                  Physical Examination Findings
                </label>
                <textarea
                  rows={2}
                  {...register("examinationFindings")}
                  placeholder="e.g. BP 110/70, PR 88/min, mild epigastric tenderness, chest clear..."
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600">
                  Treatment Provided
                </label>
                <textarea
                  rows={2}
                  {...register("treatmentDetails")}
                  placeholder="e.g. IV Fluids (RL/DNS), IV Ondansetron, IV Pantoprazole, Oral probiotics..."
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={() => router.back()}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded text-sm hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || Boolean(patient?.activeAdmission)}
                className="inline-flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? (
                  <Loader variant="inline" size="xs" color="white" label="Admitting..." />
                ) : (
                  <span>Admit Patient</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function NewAdmissionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100/80 flex flex-col md:flex-row">
          <Navbar />
          <main className="flex-1 min-w-0">
            <PageSkeleton layout="detail" />
          </main>
        </div>
      }
    >
      <NewAdmissionContent />
    </Suspense>
  );
}
