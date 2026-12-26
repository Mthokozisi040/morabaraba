"use client";

import { useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { POSITION_COORDS, replayMoves } from "morabaraba-game-engine";
import MorabarabaBoard from "./MorabarabaBoard";

export function formatMoveNotation(move) {
  if (!move) return "";
  const label = (pos) => POSITION_COORDS[pos]?.label || String(pos);
  if (move.type === "PLACE") {
    return `${label(move.position)}${move.formedMill ? " ★" : ""}`;
  }
  if (move.type === "MOVE") {
    return `${label(move.from)}→${label(move.to)}${move.formedMill ? " ★" : ""}`;
  }
  if (move.type === "CAPTURE") {
    return `×${label(move.position)}`;
  }
  if (move.type === "RESIGN") {
    return "Resign";
  }
  return move.type;
}

export default function ReplayModal({ game, onClose }) {
  const snapshots = useMemo(
    () => replayMoves(game?.moveHistory || []),
    [game]
  );
  const [step, setStep] = useState(snapshots.length - 1);
  const current = snapshots[Math.min(step, snapshots.length - 1)];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-2.5 sm:p-4">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-[#f5f5f0] p-4 shadow-2xl sm:p-6 lg:p-8">
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-[#e2e2da] pb-3 sm:mb-6 sm:items-center sm:gap-4 sm:pb-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">Match replay</p>
            <h2 className="truncate font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515] sm:text-xl">
              {game?.difficulty
                ? `Guest vs Computer (${game.difficulty})`
                : `Game ${game?.publicId || ""}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close replay"
            className="rounded-lg p-2 text-[#5f5f59] hover:bg-[#e9e9e2] hover:text-[#151515]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-6">
          <div className="min-w-0">
            <MorabarabaBoard
              board={current?.board || {}}
              currentPlayer={current?.currentPlayer || "white"}
              lastMove={current?.lastMove || null}
              highlightedMill={current?.lastFormedMill || null}
              interactive={false}
              showCoords
              compact={false}
            />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                disabled={step === 0}
                aria-label="First move"
                className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#151515] hover:bg-[#fafaf7] disabled:opacity-35"
              >
                <ChevronsLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                aria-label="Previous move"
                className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#151515] hover:bg-[#fafaf7] disabled:opacity-35"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="px-2 font-[family-name:var(--font-jetbrains-mono)] text-xs font-medium tabular-nums text-[#5f5f59] sm:px-4">
                Move {step} / {snapshots.length - 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  setStep((s) => Math.min(snapshots.length - 1, s + 1))
                }
                disabled={step >= snapshots.length - 1}
                aria-label="Next move"
                className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#151515] hover:bg-[#fafaf7] disabled:opacity-35"
              >
                <ChevronRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => setStep(snapshots.length - 1)}
                disabled={step >= snapshots.length - 1}
                aria-label="Last move"
                className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#151515] hover:bg-[#fafaf7] disabled:opacity-35"
              >
                <ChevronsRight size={18} />
              </button>
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-4">
            <h3 className="mb-3 text-xs font-semibold text-[#5f5f59]">
              Move list
            </h3>
            <div className="max-h-56 space-y-1 overflow-y-auto pr-1 lg:max-h-[420px]">
              {(game?.moveHistory || []).map((move, idx) => (
                <button
                  key={`${idx}-${move.type}`}
                  type="button"
                  onClick={() => setStep(idx + 1)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    step === idx + 1
                      ? "bg-[#244634] font-semibold text-white"
                      : "hover:bg-[#f5f5f0] text-[#151515]"
                  }`}
                >
                  <span className="font-[family-name:var(--font-jetbrains-mono)] tabular-nums opacity-70">
                    {idx + 1}. {move.player === "white" ? "W" : "B"}
                  </span>
                  <span className="font-[family-name:var(--font-jetbrains-mono)]">
                    {formatMoveNotation(move)}
                  </span>
                </button>
              ))}
              {(!game?.moveHistory || game.moveHistory.length === 0) && (
                <p className="text-xs text-[#5f5f59]">No moves recorded.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
