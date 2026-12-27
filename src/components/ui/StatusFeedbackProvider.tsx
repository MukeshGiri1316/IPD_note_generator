"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  FiAlertCircle,
  FiAlertTriangle,
  FiCheckCircle,
  FiInfo,
  FiShield,
  FiX,
} from "react-icons/fi";

export type FeedbackVariant = "success" | "info" | "warning" | "error" | "critical";

export interface FeedbackMessageInput {
  title?: string;
  message: string;
  variant?: FeedbackVariant;
  /** If true (or variant === "critical"), stays visible until explicitly dismissed by user */
  critical?: boolean;
  /** Auto-hide duration in ms for non-critical messages (default 4000ms for info/success, 5500ms for warning/error) */
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "primary" | "warning" | "danger";
}

interface ToastItem extends FeedbackMessageInput {
  id: string;
  variant: FeedbackVariant;
  critical: boolean;
}

interface FeedbackContextValue {
  toast: (input: FeedbackMessageInput) => string;
  dismissToast: (id: string) => void;
  success: (message: string, opts?: Omit<FeedbackMessageInput, "message" | "variant">) => string;
  info: (message: string, opts?: Omit<FeedbackMessageInput, "message" | "variant">) => string;
  warning: (message: string, opts?: Omit<FeedbackMessageInput, "message" | "variant">) => string;
  error: (message: string, opts?: Omit<FeedbackMessageInput, "message" | "variant">) => string;
  critical: (message: string, opts?: Omit<FeedbackMessageInput, "message" | "variant" | "critical">) => string;
  showStatusBar: (input: FeedbackMessageInput) => void;
  clearStatusBar: () => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const VARIANT_STYLES: Record<
  FeedbackVariant,
  {
    bg: string;
    border: string;
    text: string;
    icon: React.ReactNode;
    accentBar: string;
  }
> = {
  success: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    text: "text-emerald-900",
    icon: <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />,
    accentBar: "bg-emerald-500",
  },
  info: {
    bg: "bg-blue-50",
    border: "border-blue-200",
    text: "text-blue-900",
    icon: <FiInfo className="w-4 h-4 text-blue-600 shrink-0" />,
    accentBar: "bg-blue-600",
  },
  warning: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    text: "text-amber-950",
    icon: <FiAlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
    accentBar: "bg-amber-500",
  },
  error: {
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-900",
    icon: <FiAlertCircle className="w-4 h-4 text-red-600 shrink-0" />,
    accentBar: "bg-red-600",
  },
  critical: {
    bg: "bg-red-950",
    border: "border-red-700",
    text: "text-white",
    icon: <FiShield className="w-4 h-4 text-red-300 shrink-0" />,
    accentBar: "bg-red-400",
  },
};

export interface StatusBarProps {
  variant?: FeedbackVariant;
  title?: string;
  message: string;
  critical?: boolean;
  autoHideMs?: number;
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Reusable Status Bar component that can be rendered inline on any page or pinned globally.
 * Non-critical bars auto-hide after `autoHideMs` / `durationMs`; critical bars remain until dismissed by user.
 */
export function StatusBar({
  variant = "info",
  title,
  message,
  critical = false,
  autoHideMs,
  durationMs,
  actionLabel,
  onAction,
  onDismiss,
  className = "",
}: StatusBarProps) {
  const effectiveCritical = critical || variant === "critical";
  const st = VARIANT_STYLES[variant];

  useEffect(() => {
    if (effectiveCritical || !onDismiss) return;
    const delay =
      autoHideMs ?? durationMs ?? (variant === "error" || variant === "warning" ? 5500 : 4000);
    if (delay <= 0) return;
    const t = setTimeout(onDismiss, delay);
    return () => clearTimeout(t);
  }, [effectiveCritical, autoHideMs, durationMs, variant, onDismiss, message]);

  return (
    <div
      role={effectiveCritical ? "alert" : "status"}
      aria-live={effectiveCritical ? "assertive" : "polite"}
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs shadow-xs ${st.bg} ${st.border} ${st.text} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {st.icon}
        <div className="min-w-0">
          {title && <span className="font-bold mr-1.5">{title}:</span>}
          <span className="font-medium break-words">{message}</span>
          {effectiveCritical && (
            <span className="ml-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase bg-red-600/30 border border-current/25">
              Action Required
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="rounded-md border border-current/25 bg-white/80 text-slate-900 px-2.5 py-1 text-[11px] font-semibold hover:bg-white transition-colors"
          >
            {actionLabel}
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-md p-1 opacity-75 hover:opacity-100 hover:bg-black/10 transition-colors"
            title={effectiveCritical ? "Acknowledge & Dismiss" : "Dismiss"}
            aria-label="Dismiss status message"
          >
            {effectiveCritical ? (
              <span className="text-[11px] font-bold px-1.5">Dismiss ✕</span>
            ) : (
              <FiX className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export function StatusFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [globalStatusBar, setGlobalStatusBar] = useState<ToastItem | null>(null);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (input: FeedbackMessageInput): string => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const variant: FeedbackVariant = input.variant || "info";
      const critical = Boolean(input.critical || variant === "critical");
      const item: ToastItem = { ...input, id, variant, critical };

      setToasts((prev) => [...prev.slice(-4), item]);

      if (!critical) {
        const delay =
          input.durationMs ??
          (variant === "error" || variant === "warning" ? 5500 : 4000);
        const timer = setTimeout(() => dismissToast(id), delay);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast]
  );

  const showStatusBar = useCallback((input: FeedbackMessageInput) => {
    const variant: FeedbackVariant = input.variant || "info";
    const critical = Boolean(input.critical || variant === "critical");
    setGlobalStatusBar({
      ...input,
      id: `status-${Date.now()}`,
      variant,
      critical,
    });
  }, []);

  const clearStatusBar = useCallback(() => setGlobalStatusBar(null), []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  const value: FeedbackContextValue = {
    toast,
    dismissToast,
    success: (message, opts) => toast({ ...opts, message, variant: "success" }),
    info: (message, opts) => toast({ ...opts, message, variant: "info" }),
    warning: (message, opts) => toast({ ...opts, message, variant: "warning" }),
    error: (message, opts) => toast({ ...opts, message, variant: "error" }),
    critical: (message, opts) =>
      toast({ ...opts, message, variant: "critical", critical: true }),
    showStatusBar,
    clearStatusBar,
    confirm,
  };

  return (
    <FeedbackContext.Provider value={value}>
      {/* Global Pinned Status Bar */}
      {globalStatusBar && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[110] w-[92vw] max-w-2xl">
          <StatusBar
            variant={globalStatusBar.variant}
            title={globalStatusBar.title}
            message={globalStatusBar.message}
            critical={globalStatusBar.critical}
            autoHideMs={globalStatusBar.durationMs}
            actionLabel={globalStatusBar.actionLabel}
            onAction={globalStatusBar.onAction}
            onDismiss={clearStatusBar}
            className="shadow-xl"
          />
        </div>
      )}

      {children}

      {/* Floating Toast Popups (Bottom Right) */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-[115] flex flex-col gap-2.5 w-[90vw] max-w-sm pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((t) => {
            const st = VARIANT_STYLES[t.variant];
            return (
              <div
                key={t.id}
                role={t.critical ? "alert" : "status"}
                className={`pointer-events-auto relative overflow-hidden rounded-xl border p-3.5 shadow-xl transition-all ${st.bg} ${st.border} ${st.text}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{st.icon}</div>
                  <div className="flex-1 min-w-0 text-xs">
                    {t.title && <div className="font-bold mb-0.5">{t.title}</div>}
                    <div className="leading-snug break-words">{t.message}</div>
                    {t.critical && (
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => dismissToast(t.id)}
                          className="rounded-md bg-white text-slate-900 px-2.5 py-1 text-[11px] font-bold hover:bg-slate-100 transition-colors"
                        >
                          Acknowledge
                        </button>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(t.id)}
                    className="rounded p-1 opacity-70 hover:opacity-100 hover:bg-black/10 transition-colors shrink-0"
                    aria-label="Close notification"
                  >
                    <FiX className="w-3.5 h-3.5" />
                  </button>
                </div>
                {!t.critical && (
                  <div className={`absolute bottom-0 left-0 right-0 h-0.5 ${st.accentBar} opacity-50`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Confirmation Modal (Replaces Browser confirm()) */}
      {confirmState && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  confirmState.options.variant === "danger"
                    ? "bg-red-100 text-red-600"
                    : confirmState.options.variant === "warning"
                    ? "bg-amber-100 text-amber-600"
                    : "bg-blue-100 text-blue-600"
                }`}
              >
                <FiAlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  {confirmState.options.title || "Confirm Action"}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmState.options.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {confirmState.options.cancelText || "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors ${
                  confirmState.options.variant === "danger"
                    ? "bg-red-600 hover:bg-red-700"
                    : confirmState.options.variant === "warning"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {confirmState.options.confirmText || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error("useFeedback must be used within StatusFeedbackProvider");
  }
  return ctx;
}
