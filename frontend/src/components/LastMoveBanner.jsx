"use client";

import { ArrowRight, Crosshair, Sparkles, Wind, CircleDot } from "lucide-react";
import { POSITION_COORDS } from "morabaraba-game-engine";

function labelFor(pos) {
  return POSITION_COORDS[pos]?.label || String(pos);
}

export default function LastMoveBanner({
  lastMove,
  playerNameFor = (color) => (color === "white" ? "White" : "Black"),
  isReviewing = false,
}) {
  if (!lastMove) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e2da] bg-[#fafaf7] px-3 py-1.5 text-xs text-[#5f5f59]">
        <span className="inline-flex items-center gap-2 font-medium">
          <CircleDot size={13} className="shrink-0 text-[#9e761e]" />
          No moves yet — click any intersection to begin.
        </span>
      </div>
    );
  }

  const actor = playerNameFor(lastMove.player);
  const moveNum = lastMove.moveNumber;
  const isMill = Boolean(lastMove.formedMill);
  const isCapture = lastMove.type === "CAPTURE";
  const isFly = Boolean(lastMove.flying);
  const isResign = lastMove.type === "RESIGN";

  let text = "";
  let Icon = CircleDot;
  let accentClass = "border-[#5eead4]/70 bg-[#eefaf7] text-[#113d34]";
  let iconBgClass = "bg-[#0f766e] text-white";

  if (isResign) {
    text = `${actor} resigned the match.`;
    accentClass = "border-[#e2e2da] bg-[#f7f7f2] text-[#3a3a35]";
    iconBgClass = "bg-[#5f5f59] text-white";
  } else if (isCapture) {
    Icon = Crosshair;
    text = `${actor} captured a stone at ${labelFor(lastMove.position)}!`;
    accentClass = "border-red-300 bg-red-50 text-red-950";
    iconBgClass = "bg-red-700 text-white";
  } else if (lastMove.type === "PLACE") {
    Icon = isMill ? Sparkles : CircleDot;
    text = isMill
      ? `${actor} placed at ${labelFor(lastMove.position)} — Mill formed! Capture a stone.`
      : `${actor} placed a stone at ${labelFor(lastMove.position)}`;
    if (isMill) {
      accentClass = "border-[#d4a33b] bg-[#fff8e6] text-[#4c3405]";
      iconBgClass = "bg-[#b4690e] text-white";
    }
  } else if (lastMove.type === "MOVE") {
    Icon = isMill ? Sparkles : isFly ? Wind : ArrowRight;
    const fromLabel = labelFor(lastMove.from);
    const toLabel = labelFor(lastMove.to);
    const verb = isFly ? "flew" : "moved";
    text = isMill
      ? `${actor} ${verb} ${fromLabel} → ${toLabel} — Mill formed! Capture a stone.`
      : `${actor} ${verb} ${fromLabel} → ${toLabel}`;
    if (isMill) {
      accentClass = "border-[#d4a33b] bg-[#fff8e6] text-[#4c3405]";
      iconBgClass = "bg-[#b4690e] text-white";
    }
  }

  return (
    <div
      key={`move-banner-${moveNum ?? lastMove.type}-${lastMove.position ?? lastMove.to ?? 0}`}
      role="status"
      aria-live="polite"
      className={`animate-banner-pop flex items-center justify-between gap-2.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${accentClass}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${iconBgClass}`}
        >
          <Icon size={12} />
        </span>
        <span className="truncate">{text}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2 font-[family-name:var(--font-jetbrains-mono)] text-[11px] tabular-nums opacity-75">
        {isReviewing && <span>Replay</span>}
        {moveNum ? <span>#{moveNum}</span> : null}
      </div>
    </div>
  );
}
