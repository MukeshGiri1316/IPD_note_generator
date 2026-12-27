"use client";

import React from "react";

export type LoaderSize = "xs" | "sm" | "md" | "lg" | "xl";
export type LoaderVariant = "spinner" | "dots" | "bar" | "overlay" | "inline";
export type LoaderColor = "primary" | "white" | "slate" | "emerald" | "danger";

export interface LoaderProps {
  size?: LoaderSize;
  sizePx?: number;
  variant?: LoaderVariant;
  color?: LoaderColor;
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  className?: string;
}

const SIZE_MAP: Record<LoaderSize, number> = {
  xs: 14,
  sm: 18,
  md: 28,
  lg: 40,
  xl: 56,
};

const COLOR_MAP: Record<LoaderColor, string> = {
  primary: "border-blue-600 text-blue-600",
  white: "border-white text-white",
  slate: "border-slate-600 text-slate-600",
  emerald: "border-emerald-600 text-emerald-600",
  danger: "border-red-600 text-red-600",
};

const BG_COLOR_MAP: Record<LoaderColor, string> = {
  primary: "bg-blue-600",
  white: "bg-white",
  slate: "bg-slate-600",
  emerald: "bg-emerald-600",
  danger: "bg-red-600",
};

export function Loader({
  size = "md",
  sizePx,
  variant = "spinner",
  color = "primary",
  label,
  sublabel,
  fullScreen = false,
  className = "",
}: LoaderProps) {
  const px = sizePx ?? SIZE_MAP[size];
  const borderWidth = px <= 18 ? 2 : px <= 32 ? 3 : 4;

  const renderGraphic = () => {
    if (variant === "dots") {
      const dotPx = Math.max(4, Math.round(px / 3.5));
      return (
        <span className="inline-flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`rounded-full animate-bounce ${BG_COLOR_MAP[color]}`}
              style={{
                width: `${dotPx}px`,
                height: `${dotPx}px`,
                animationDelay: `${i * 140}ms`,
              }}
            />
          ))}
        </span>
      );
    }

    if (variant === "bar") {
      return (
        <div
          className="w-full max-w-xs h-1.5 rounded-full bg-slate-200 overflow-hidden"
          role="progressbar"
        >
          <div
            className={`h-full w-1/2 rounded-full animate-pulse ${BG_COLOR_MAP[color]}`}
          />
        </div>
      );
    }

    return (
      <span
        className={`inline-block rounded-full animate-spin border-t-transparent ${COLOR_MAP[color]}`}
        style={{
          width: `${px}px`,
          height: `${px}px`,
          borderWidth: `${borderWidth}px`,
          borderTopColor: "transparent",
        }}
        aria-hidden="true"
      />
    );
  };

  if (variant === "inline") {
    return (
      <span
        className={`inline-flex items-center gap-2 ${className}`}
        role="status"
        aria-live="polite"
      >
        {renderGraphic()}
        {label && <span className="text-current">{label}</span>}
      </span>
    );
  }

  const content = (
    <div
      className={`flex flex-col items-center justify-center text-center gap-2.5 ${className}`}
      role="status"
      aria-live="polite"
    >
      {renderGraphic()}
      {label && (
        <p className="text-sm font-semibold text-slate-800">{label}</p>
      )}
      {sublabel && (
        <p className="text-xs text-slate-500 max-w-sm">{sublabel}</p>
      )}
    </div>
  );

  if (fullScreen || variant === "overlay") {
    return (
      <div
        className={`${
          fullScreen ? "fixed" : "absolute"
        } inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-xs p-6`}
      >
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-6 shadow-xl">
          {content}
        </div>
      </div>
    );
  }

  return content;
}

export default Loader;
