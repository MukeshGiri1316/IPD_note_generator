"use client";

import React from "react";

export interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "full";
  variant?: "rect" | "circle" | "text";
  className?: string;
  style?: React.CSSProperties;
}

const ROUNDED_MAP: Record<NonNullable<SkeletonProps["rounded"]>, string> = {
  none: "rounded-none",
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  "2xl": "rounded-2xl",
  full: "rounded-full",
};

export function Skeleton({
  width,
  height,
  rounded = "md",
  variant = "rect",
  className = "",
  style,
}: SkeletonProps) {
  const shapeClass =
    variant === "circle"
      ? "rounded-full"
      : variant === "text"
      ? "rounded h-3.5"
      : ROUNDED_MAP[rounded];

  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-slate-200/80 ${shapeClass} ${className}`}
      style={{
        width: typeof width === "number" ? `${width}px` : width,
        height: typeof height === "number" ? `${height}px` : height,
        ...style,
      }}
    />
  );
}

export function SkeletonText({
  lines = 3,
  gapClass = "space-y-2",
  className = "",
}: {
  lines?: number;
  gapClass?: string;
  className?: string;
}) {
  return (
    <div className={`${gapClass} ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          variant="text"
          width={idx === lines - 1 ? "68%" : "100%"}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({
  hasAvatar = false,
  lines = 3,
  hasFooter = false,
  className = "",
}: {
  hasAvatar?: boolean;
  lines?: number;
  hasFooter?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 space-y-4 ${className}`}
    >
      <div className="flex items-center gap-3">
        {hasAvatar && <Skeleton variant="circle" width={40} height={40} />}
        <div className="flex-1 space-y-2">
          <Skeleton variant="text" width="55%" />
          <Skeleton variant="text" width="35%" />
        </div>
      </div>
      <SkeletonText lines={lines} />
      {hasFooter && (
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <Skeleton width={90} height={24} rounded="lg" />
          <Skeleton width={70} height={24} rounded="lg" />
        </div>
      )}
    </div>
  );
}

export function SkeletonStats({
  count = 3,
  className = "",
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-3 gap-5 ${className}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="space-y-2 flex-1">
              <Skeleton width="60%" height={12} />
              <Skeleton width={72} height={32} rounded="lg" />
              <Skeleton width="45%" height={10} />
            </div>
            <Skeleton width={52} height={52} rounded="2xl" />
          </div>
          <div className="pt-4 border-t border-slate-100 flex justify-between">
            <Skeleton width={110} height={14} />
            <Skeleton width={80} height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({
  rows = 6,
  cols = 5,
  className = "",
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white overflow-hidden ${className}`}
    >
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 grid gap-4"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} height={12} width="70%" />
        ))}
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="px-4 py-3.5 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, cIdx) => (
              <Skeleton
                key={cIdx}
                height={14}
                width={cIdx === 0 ? "85%" : cIdx === cols - 1 ? "55%" : "72%"}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton({
  layout = "table",
  className = "",
}: {
  layout?: "dashboard" | "table" | "cards" | "editor" | "detail";
  className?: string;
}) {
  if (layout === "editor") {
    return (
      <div className={`flex h-screen w-screen flex-col bg-slate-100 ${className}`}>
        <div className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton width={32} height={32} rounded="lg" />
            <Skeleton width={180} height={24} rounded="md" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton width={90} height={32} rounded="lg" />
            <Skeleton width={90} height={32} rounded="lg" />
            <Skeleton width={110} height={32} rounded="lg" />
          </div>
        </div>
        <div className="h-11 border-b border-slate-200 bg-slate-50 px-6 flex items-center gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} width={68} height={24} rounded="md" />
          ))}
        </div>
        <div className="flex flex-1 overflow-hidden">
          <div className="w-72 border-r border-slate-200 bg-white p-4 space-y-3">
            <SkeletonText lines={8} gapClass="space-y-3" />
          </div>
          <div className="flex-1 p-8 flex items-center justify-center">
            <Skeleton width={520} height={680} rounded="lg" className="bg-white shadow-sm" />
          </div>
          <div className="w-80 border-l border-slate-200 bg-white p-4 space-y-3">
            <SkeletonText lines={8} gapClass="space-y-3" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 ${className}`}>
      {layout === "dashboard" ? (
        <>
          <Skeleton height={148} rounded="2xl" className="bg-slate-200/90" />
          <SkeletonStats count={3} />
          <SkeletonCard lines={4} hasFooter />
          <SkeletonTable rows={5} cols={4} />
        </>
      ) : layout === "cards" ? (
        <>
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton width={220} height={26} />
              <Skeleton width={320} height={14} />
            </div>
            <Skeleton width={130} height={38} rounded="lg" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonCard key={idx} lines={3} hasFooter />
            ))}
          </div>
        </>
      ) : layout === "detail" ? (
        <>
          <Skeleton width={240} height={20} />
          <SkeletonCard hasAvatar lines={3} />
          <Skeleton height={480} rounded="xl" />
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Skeleton width={200} height={26} />
              <Skeleton width={300} height={14} />
            </div>
            <Skeleton width={140} height={38} rounded="lg" />
          </div>
          <Skeleton height={46} rounded="xl" />
          <SkeletonTable rows={6} cols={5} />
        </>
      )}
    </div>
  );
}

export default Skeleton;
