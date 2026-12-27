"use client";

import { Clock, AlertTriangle } from "lucide-react";

/**
 * Formats milliseconds into MM:SS, or M:SS.d when under 10 seconds in timed mode.
 */
export function formatClockMs(ms, { showTenths = false } = {}) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (showTenths && safe < 10_000 && safe > 0) {
    const totalSeconds = Math.floor(safe / 1000);
    const tenths = Math.floor((safe % 1000) / 100);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }
  const totalSeconds = Math.ceil(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function GameClock({
  label,
  subtitle = "",
  color = "white",
  remainingMs = 0,
  elapsedMs = 0,
  untimed = false,
  isActive = false,
  isExpired = false,
  piecesRemaining = 0,
  piecesOnBoard = 0,
  compact = false,
}) {
  const isLow = !untimed && !isExpired && remainingMs > 0 && remainingMs <= 30_000;
  const isCritical =
    !untimed && !isExpired && remainingMs > 0 && remainingMs <= 10_000;

  const displayedTime = untimed
    ? formatClockMs(elapsedMs)
    : formatClockMs(remainingMs, { showTenths: isCritical });

  const containerClasses = isExpired
    ? "border-red-300 bg-red-50 text-red-950"
    : isCritical && isActive
    ? "border-red-400 bg-red-50/90 text-red-950 shadow-sm"
    : isLow && isActive
    ? "border-[#d99b26] bg-[#fff8e6] text-[#151515] shadow-sm"
    : isActive
    ? "border-[#244634] bg-white text-[#151515] shadow-[0_6px_18px_rgba(36,70,52,0.08)]"
    : "border-[#e2e2da] bg-[#fafaf7] text-[#151515]";

  const timerClasses = isExpired
    ? "bg-red-700 text-white"
    : isCritical && isActive
    ? "bg-red-700 text-white animate-clock-urgent"
    : isLow && isActive
    ? "bg-[#b4690e] text-white"
    : isActive
    ? "bg-[#244634] text-white"
    : "bg-[#e7e7de] text-[#3a3a35]";

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border transition-all duration-200 ${
        compact ? "px-3 py-2" : "px-3.5 py-2.5 sm:px-4"
      } ${containerClasses}`}
      data-testid={`game-clock-${color}`}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <span
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 rounded-full border-2 shadow-inner ${
            color === "white"
              ? "border-[#9d927b] bg-[#fbf8f1]"
              : "border-[#c9a24b] bg-[#1e2220]"
          }`}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515]">
              {label}
            </span>
            {subtitle ? (
              <span className="hidden shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-[11px] tabular-nums text-[#5f5f59] sm:inline">
                {subtitle}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-[family-name:var(--font-jetbrains-mono)] text-[11px] tabular-nums text-[#5f5f59]">
            <span>Hand {piecesRemaining}</span>
            <span aria-hidden="true" className="text-[#c5c5bc]">·</span>
            <span>Board {piecesOnBoard}</span>
            {isExpired ? (
              <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                <AlertTriangle size={11} />
                Time out
              </span>
            ) : isLow && isActive ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#9a4d06]">
                <AlertTriangle size={11} />
                Low time
              </span>
            ) : isActive ? (
              <span className="font-semibold text-[#244634]">Turn</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {untimed && (
          <span className="hidden text-[11px] font-medium text-[#5f5f59] sm:inline">
            Elapsed
          </span>
        )}
        <div
          aria-live="polite"
          aria-label={`${label} ${untimed ? "elapsed time" : "time remaining"} ${displayedTime}`}
          className={`inline-flex min-w-[78px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-[family-name:var(--font-jetbrains-mono)] text-sm font-bold tabular-nums transition-colors sm:min-w-[90px] sm:px-3 sm:text-base ${timerClasses}`}
        >
          <Clock size={13} className="shrink-0 opacity-85" />
          <span>{displayedTime}</span>
        </div>
      </div>
    </div>
  );
}
