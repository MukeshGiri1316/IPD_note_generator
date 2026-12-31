"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader } from "@/components/ui/Loader";
import { useFeedback } from "@/components/ui/StatusFeedbackProvider";
import { FiEdit2, FiX, FiCheck } from "react-icons/fi";

interface EditPatientModalButtonProps {
  patient: {
    id: string;
    patientNumber: string;
    name: string;
    age: number;
    gender: string;
    dateOfBirth?: string | null;
    phone?: string | null;
    address?: string | null;
  };
}

export function EditPatientModalButton({ patient }: EditPatientModalButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const feedback = useFeedback();

  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(patient.name);
  const [age, setAge] = useState(String(patient.age));
  const [gender, setGender] = useState(patient.gender);
  const [dateOfBirth, setDateOfBirth] = useState(
    patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().split("T")[0] : ""
  );
  const [phone, setPhone] = useState(patient.phone || "");
  const [address, setAddress] = useState(patient.address || "");

  const handleOpen = () => {
    setName(patient.name);
    setAge(String(patient.age));
    setGender(patient.gender);
    setDateOfBirth(
      patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().split("T")[0] : ""
    );
    setPhone(patient.phone || "");
    setAddress(patient.address || "");
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = parseInt(age, 10);
    if (!name.trim()) {
      feedback.warning("Patient name is required");
      return;
    }
    if (!parsedAge || parsedAge <= 0) {
      feedback.warning("Enter a valid positive age");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`/api/patients/${patient.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          age: parsedAge,
          gender,
          dateOfBirth: dateOfBirth ? dateOfBirth : null,
          phone: phone.trim() || null,
          address: address.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to update patient details");
      }

      await queryClient.invalidateQueries({ queryKey: ["patients"] });
      await queryClient.invalidateQueries({ queryKey: ["admissions"] });
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      feedback.success(`Updated patient record for "${name.trim()}"`);
      setIsOpen(false);
      router.refresh();
    } catch (err: any) {
      feedback.error(err.message || "Error updating patient");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/90 hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
      >
        <FiEdit2 className="w-3.5 h-3.5 text-blue-300" />
        <span>Edit Patient Details</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-left"
          >
            <div className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
              <div>
                <h2 className="text-base font-bold">Edit Patient Details</h2>
                <p className="text-xs text-slate-300 font-mono">
                  Reg. No: {patient.patientNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <FiX className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm text-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Age (Years) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={130}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender *
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contact telephone"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Residential Address
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Full residential address"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 bg-slate-50 px-6 py-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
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
