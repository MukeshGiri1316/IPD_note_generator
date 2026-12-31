"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS, useMasterDataQuery } from "@/lib/queries/useAppQueries";
import { Loader } from "@/components/ui/Loader";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiEdit2, FiX, FiCheck } from "react-icons/fi";

interface EditAdmissionModalButtonProps {
  admission: {
    id: string;
    ipdNumber: string;
    status: "ACTIVE" | "DISCHARGED" | "TRANSFERRED";
    admissionDate: string;
    dischargeDate?: string | null;
    primaryDiagnosis: string;
    secondaryDiagnosis?: string | null;
    symptoms?: string | null;
    clinicalHistory?: string | null;
    examinationFindings?: string | null;
    treatmentDetails?: string | null;
    departmentId?: string | null;
    consultantId?: string | null;
    diagnosisId?: string | null;
    wardId?: string | null;
    wardLocationId?: string | null;
    bedId?: string | null;
    patientName: string;
    patientNumber: string;
  };
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toISOString().split("T")[0];
  } catch {
    return "";
  }
}

export function EditAdmissionModalButton({
  admission,
}: EditAdmissionModalButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const { data: masterData } = useMasterDataQuery();
  const departments: any[] = masterData?.departments || [];
  const doctors: any[] = masterData?.doctors || [];
  const diagnoses: any[] = masterData?.diagnoses || [];
  const wardLocations: any[] = masterData?.wardLocations || [];
  const wards: any[] = masterData?.wards || [];
  const beds: any[] = masterData?.beds || [];

  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [ipdNumber, setIpdNumber] = useState(admission.ipdNumber);
  const [status, setStatus] = useState<"ACTIVE" | "DISCHARGED" | "TRANSFERRED">(
    admission.status
  );
  const [admissionDate, setAdmissionDate] = useState(
    toDateInputValue(admission.admissionDate)
  );
  const [dischargeDate, setDischargeDate] = useState(
    toDateInputValue(admission.dischargeDate)
  );
  const [departmentId, setDepartmentId] = useState(admission.departmentId || "");
  const [consultantId, setConsultantId] = useState(admission.consultantId || "");
  const [diagnosisId, setDiagnosisId] = useState(admission.diagnosisId || "");
  const [locationId, setLocationId] = useState(admission.wardLocationId || "");
  const [wardId, setWardId] = useState(admission.wardId || "");
  const [bedId, setBedId] = useState(admission.bedId || "");
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState(
    admission.primaryDiagnosis
  );
  const [secondaryDiagnosis, setSecondaryDiagnosis] = useState(
    admission.secondaryDiagnosis || ""
  );
  const [symptoms, setSymptoms] = useState(admission.symptoms || "");
  const [clinicalHistory, setClinicalHistory] = useState(
    admission.clinicalHistory || ""
  );
  const [examinationFindings, setExaminationFindings] = useState(
    admission.examinationFindings || ""
  );
  const [treatmentDetails, setTreatmentDetails] = useState(
    admission.treatmentDetails || ""
  );

  const handleOpen = () => {
    setIpdNumber(admission.ipdNumber);
    setStatus(admission.status);
    setAdmissionDate(toDateInputValue(admission.admissionDate));
    setDischargeDate(toDateInputValue(admission.dischargeDate));
    setDepartmentId(admission.departmentId || "");
    setConsultantId(admission.consultantId || "");
    setDiagnosisId(admission.diagnosisId || "");
    const matchedWard = wards.find((w) => w.id === admission.wardId);
    setLocationId(admission.wardLocationId || matchedWard?.locationId || "");
    setWardId(admission.wardId || "");
    setBedId(admission.bedId || "");
    setPrimaryDiagnosis(admission.primaryDiagnosis);
    setSecondaryDiagnosis(admission.secondaryDiagnosis || "");
    setSymptoms(admission.symptoms || "");
    setClinicalHistory(admission.clinicalHistory || "");
    setExaminationFindings(admission.examinationFindings || "");
    setTreatmentDetails(admission.treatmentDetails || "");
    setIsOpen(true);
  };

  const filteredDoctors = useMemo(() => {
    if (!departmentId) return doctors;
    return doctors.filter((d) => d.departmentId === departmentId);
  }, [doctors, departmentId]);

  const filteredDiagnoses = useMemo(() => {
    if (!departmentId) return diagnoses;
    return diagnoses.filter((dx) => dx.departmentId === departmentId);
  }, [diagnoses, departmentId]);

  const activeDiagnosisObj = useMemo(
    () => diagnoses.find((dx) => dx.id === diagnosisId) || null,
    [diagnoses, diagnosisId]
  );

  const filteredWards = useMemo(() => {
    if (!locationId) return wards;
    return wards.filter((w) => w.locationId === locationId);
  }, [wards, locationId]);

  const filteredBeds = useMemo(() => {
    const base = wardId ? beds.filter((b) => b.wardId === wardId) : beds;
    return base.filter(
      (b) => b.status === "AVAILABLE" || b.id === admission.bedId || b.id === bedId
    );
  }, [beds, wardId, admission.bedId, bedId]);

  const handleDepartmentChange = (nextDeptId: string) => {
    setDepartmentId(nextDeptId);
    if (consultantId) {
      const doc = doctors.find((d) => d.id === consultantId);
      if (doc && nextDeptId && doc.departmentId !== nextDeptId) {
        setConsultantId("");
      }
    }
    if (diagnosisId) {
      const dx = diagnoses.find((d) => d.id === diagnosisId);
      if (dx && nextDeptId && dx.departmentId !== nextDeptId) {
        setDiagnosisId("");
      }
    }
  };

  const handleDiagnosisSelect = (nextDxId: string) => {
    setDiagnosisId(nextDxId);
    const dx = diagnoses.find((d) => d.id === nextDxId);
    if (!dx) return;
    if (!departmentId && dx.departmentId) {
      setDepartmentId(dx.departmentId);
    }
    setPrimaryDiagnosis(dx.name);
    if (dx.defaultSecondary && !secondaryDiagnosis.trim()) {
      setSecondaryDiagnosis(dx.defaultSecondary);
    }
  };

  const toggleSymptomChip = (chip: string) => {
    const current = symptoms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const next = current.includes(chip)
      ? current.filter((s) => s !== chip)
      : [...current, chip];
    setSymptoms(next.join(", "));
  };

  const handleLocationChange = (nextLocId: string) => {
    setLocationId(nextLocId);
    if (wardId) {
      const w = wards.find((item) => item.id === wardId);
      if (w && nextLocId && w.locationId !== nextLocId) {
        setWardId("");
        setBedId("");
      }
    }
  };

  const handleWardChange = (nextWardId: string) => {
    setWardId(nextWardId);
    if (bedId) {
      const b = beds.find((item) => item.id === bedId);
      if (b && nextWardId && b.wardId !== nextWardId) {
        setBedId("");
      }
    }
    const w = wards.find((item) => item.id === nextWardId);
    if (w && !locationId && w.locationId) {
      setLocationId(w.locationId);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ipdNumber.trim()) {
      feedback.warning("IPD Number is required");
      return;
    }
    if (!primaryDiagnosis.trim()) {
      feedback.warning("Primary diagnosis is required");
      return;
    }
    if (!admissionDate) {
      feedback.warning("Admission date is required");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`/api/admissions/${admission.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ipdNumber: ipdNumber.trim(),
          status,
          admissionDate,
          dischargeDate: dischargeDate ? dischargeDate : null,
          departmentId: departmentId || null,
          consultantId: consultantId || null,
          diagnosisId: diagnosisId || null,
          wardId: wardId || null,
          bedId: bedId || null,
          primaryDiagnosis: primaryDiagnosis.trim(),
          secondaryDiagnosis: secondaryDiagnosis.trim() || null,
          symptoms: symptoms.trim() || null,
          clinicalHistory: clinicalHistory.trim() || null,
          examinationFindings: examinationFindings.trim() || null,
          treatmentDetails: treatmentDetails.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update admission details");
      }

      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.masterData });
      await queryClient.invalidateQueries({ queryKey: ["admin", "beds"] });
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      feedback.success(`Updated admission ${ipdNumber.trim()}`);
      setIsOpen(false);
      router.refresh();
    } catch (err: any) {
      feedback.error(err.message || "Error updating admission");
    } finally {
      setSaving(false);
    }
  };

  const symptomChips: string[] = Array.isArray(activeDiagnosisObj?.commonSymptoms)
    ? activeDiagnosisObj.commonSymptoms
    : [];

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/90 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
      >
        <FiEdit2 className="w-3.5 h-3.5 text-blue-300" />
        <span>Edit Admission</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-left"
          >
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white shrink-0">
              <div>
                <h2 className="text-base font-bold">Edit IPD Admission Details</h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {admission.patientName} ({admission.patientNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto text-sm text-slate-800">
              {/* Basics & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    IPD Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={ipdNumber}
                    onChange={(e) => setIpdNumber(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono font-semibold focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status *
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value as "ACTIVE" | "DISCHARGED" | "TRANSFERRED"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="DISCHARGED">DISCHARGED</option>
                    <option value="TRANSFERRED">TRANSFERRED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admission Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Discharge Date
                  </label>
                  <input
                    type="date"
                    value={dischargeDate}
                    onChange={(e) => setDischargeDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Department, Consultant & Catalog Diagnosis */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Department, Consultant &amp; Diagnosis Assignment
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department
                    </label>
                    <select
                      value={departmentId}
                      onChange={(e) => handleDepartmentChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Any Department --</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Consultant In-Charge
                    </label>
                    <select
                      value={consultantId}
                      onChange={(e) => setConsultantId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Unassigned --</option>
                      {filteredDoctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.name}
                          {doc.qualification ? `, ${doc.qualification}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Catalog Diagnosis
                    </label>
                    <select
                      value={diagnosisId}
                      onChange={(e) => handleDiagnosisSelect(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Custom / Unlinked --</option>
                      {filteredDiagnoses.map((dx) => (
                        <option key={dx.id} value={dx.id}>
                          {dx.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {symptomChips.length > 0 && (
                  <div className="pt-1">
                    <span className="text-[11px] font-semibold text-slate-500 block mb-1.5">
                      Quick Symptom Chips ({activeDiagnosisObj?.name}):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {symptomChips.map((chip) => {
                        const selected = symptoms
                          .split(",")
                          .map((s) => s.trim())
                          .includes(chip);
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => toggleSymptomChip(chip)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
                              selected
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-white text-slate-700 border-slate-300 hover:bg-blue-50"
                            }`}
                          >
                            {selected ? "✓ " : "+ "}
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Ward Location, Ward & Bed */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Ward &amp; Bed Allocation
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ward Location / Wing
                    </label>
                    <select
                      value={locationId}
                      onChange={(e) => handleLocationChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ward
                    </label>
                    <select
                      value={wardId}
                      onChange={(e) => handleWardChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Unassigned --</option>
                      {filteredWards.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bed
                    </label>
                    <select
                      value={bedId}
                      onChange={(e) => setBedId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">-- Unassigned --</option>
                      {filteredBeds.map((b) => (
                        <option key={b.id} value={b.id}>
                          Bed {b.bedNumber}
                          {b.id === admission.bedId ? " (Current)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Diagnosis & Clinical Text */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Diagnosis *
                  </label>
                  <input
                    type="text"
                    required
                    value={primaryDiagnosis}
                    onChange={(e) => setPrimaryDiagnosis(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secondary Diagnosis
                  </label>
                  <input
                    type="text"
                    value={secondaryDiagnosis}
                    onChange={(e) => setSecondaryDiagnosis(e.target.value)}
                    placeholder="Comorbidities or secondary findings"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Presenting Symptoms
                  </label>
                  <textarea
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinical History
                  </label>
                  <textarea
                    rows={2}
                    value={clinicalHistory}
                    onChange={(e) => setClinicalHistory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Examination Findings
                  </label>
                  <textarea
                    rows={2}
                    value={examinationFindings}
                    onChange={(e) => setExaminationFindings(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Given
                  </label>
                  <textarea
                    rows={2}
                    value={treatmentDetails}
                    onChange={(e) => setTreatmentDetails(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader variant="inline" size="xs" color="white" label="Saving..." />
                ) : (
                  <>
                    <FiCheck className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
