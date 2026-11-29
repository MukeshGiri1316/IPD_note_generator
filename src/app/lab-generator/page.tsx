"use client";

import React, { useState, useCallback } from "react";
import Navbar from "@/components/Navbar";
import { Patient } from "@/types/patient";
import UploadBox from "@/components/UploadBox";
import PatientTable from "@/components/PatientTable";
import ReportPreview from "@/components/ReportPreview";
import GenerationProgress from "@/components/GenerationProgress";
import { HiOutlineBeaker } from "react-icons/hi2";

type Step = "upload" | "preview" | "report" | "generate";

export default function LabGeneratorPage() {
  const [step, setStep] = useState<Step>("upload");
  const [patients, setPatients] = useState<Patient[]>([]);

  const handleValidated = useCallback((validPatients: Patient[]) => {
    setPatients(validPatients);
    setStep("preview");
  }, []);

  const handleReset = useCallback(() => {
    setPatients([]);
    setStep("upload");
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 py-8 px-4 sm:px-6 lg:px-8 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-slate-900 flex items-center justify-center gap-2">
              <HiOutlineBeaker className="w-7 h-7 text-blue-600" />
              <span>Lab Report Generator</span>
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              Upload patient data CSV/Excel → Preview customized lab reports → Batch generate PDFs
            </p>
          </div>

          {/* Step indicator */}
          <div className="flex items-center justify-center gap-2 mb-8 text-xs text-slate-500">
            {[
              { key: "upload", label: "Upload Data" },
              { key: "preview", label: "Data Preview" },
              { key: "report", label: "Report Preview" },
              { key: "generate", label: "Batch Generate" },
            ].map((s, idx) => (
              <React.Fragment key={s.key}>
                {idx > 0 && <span className="text-slate-300">→</span>}
                <span
                  className={
                    step === s.key
                      ? "font-semibold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200"
                      : "text-slate-400"
                  }
                >
                  {s.label}
                </span>
              </React.Fragment>
            ))}
          </div>

          {/* Steps */}
          {step === "upload" && <UploadBox onValidated={handleValidated} />}

          {step === "preview" && (
            <div>
              <PatientTable patients={patients} />
              <div className="flex justify-between mt-4 max-w-4xl mx-auto">
                <button
                  onClick={handleReset}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  ← Upload Different File
                </button>
                <button
                  onClick={() => setStep("report")}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-xs"
                >
                  Preview Reports →
                </button>
              </div>
            </div>
          )}

          {step === "report" && (
            <ReportPreview
              patients={patients}
              onGenerate={() => setStep("generate")}
              onBack={() => setStep("preview")}
            />
          )}

          {step === "generate" && (
            <GenerationProgress
              patients={patients}
              onBack={() => setStep("report")}
            />
          )}
        </div>
      </main>
    </div>
  );
}
