"use client";

import { useMemo } from "react";
import {
  Handshake,
  PlayCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  HeartHandshake,
} from "lucide-react";
import AdSlot from "./AdSlot";

const CONFETTI_PIECES = [
  { left: "6%", color: "#e9c878", size: 8, drift: "24px", spin: "520deg", dur: "2.3s", delay: "0s" },
  { left: "14%", color: "#244634", size: 9, drift: "-28px", spin: "-480deg", dur: "2.6s", delay: "0.08s" },
  { left: "22%", color: "#fbf8f1", size: 7, drift: "18px", spin: "620deg", dur: "2.1s", delay: "0.04s" },
  { left: "30%", color: "#c9a24b", size: 10, drift: "-22px", spin: "410deg", dur: "2.5s", delay: "0.14s" },
  { left: "38%", color: "#4f8f6b", size: 8, drift: "32px", spin: "-540deg", dur: "2.4s", delay: "0.02s" },
  { left: "46%", color: "#d97757", size: 7, drift: "-18px", spin: "460deg", dur: "2.2s", delay: "0.12s" },
  { left: "54%", color: "#e9c878", size: 9, drift: "26px", spin: "580deg", dur: "2.6s", delay: "0.06s" },
  { left: "62%", color: "#244634", size: 8, drift: "-34px", spin: "-420deg", dur: "2.3s", delay: "0.16s" },
  { left: "70%", color: "#fbf8f1", size: 7, drift: "22px", spin: "500deg", dur: "2.4s", delay: "0.03s" },
  { left: "78%", color: "#c9a24b", size: 10, drift: "-20px", spin: "-610deg", dur: "2.5s", delay: "0.1s" },
  { left: "86%", color: "#4f8f6b", size: 8, drift: "16px", spin: "450deg", dur: "2.2s", delay: "0.05s" },
  { left: "93%", color: "#d97757", size: 8, drift: "-26px", spin: "530deg", dur: "2.7s", delay: "0.15s" },
  { left: "18%", color: "#f5d784", size: 6, drift: "30px", spin: "680deg", dur: "2.8s", delay: "0.22s" },
  { left: "42%", color: "#fbf8f1", size: 6, drift: "-26px", spin: "-560deg", dur: "2.7s", delay: "0.2s" },
  { left: "66%", color: "#f5d784", size: 7, drift: "18px", spin: "600deg", dur: "2.9s", delay: "0.24s" },
  { left: "82%", color: "#244634", size: 6, drift: "-24px", spin: "490deg", dur: "2.6s", delay: "0.18s" },
];

function formatReason(reason) {
  if (!reason) return "Match completed";
  switch (String(reason).toLowerCase()) {
    case "timeout":
      return "Time ran out";
    case "resignation":
      return "By resignation";
    case "too_few_pieces":
      return "Reduced to 2 stones";
    case "no_moves":
    case "blocked":
      return "Opponent blocked";
    case "threefold_repetition":
      return "Threefold repetition";
    case "no_capture_limit":
    case "move_limit":
      return "40-move rule";
    default:
      return String(reason).replace(/_/g, " ");
  }
}

export default function GameResultModal({
  outcome = "win", // "win" | "loss" | "draw" | "local-win"
  winnerLabel = "White",
  opponentLabel = "Opponent",
  reason = "",
  movesCount = 0,
  millsCount = 0,
  ratingChange = null,
  onPlayAgain,
  onReviewReplay,
  onClose,
  playAgainLabel = "Play again",
}) {
  const isCelebration = outcome === "win" || outcome === "local-win";
  const isDraw = outcome === "draw";

  const copy = useMemo(() => {
    if (outcome === "local-win") {
      return {
        eyebrow: "Match complete",
        title: `${winnerLabel} wins the match!`,
        message: "Sharp board control and well-timed mills. Ready for a rematch?",
      };
    }
    if (outcome === "win") {
      if (reason === "timeout") {
        return {
          eyebrow: "Victory on time",
          title: "Congratulations — you win!",
          message: `Great clock management against ${opponentLabel}. Keep the momentum going!`,
        };
      }
      if (reason === "resignation") {
        return {
          eyebrow: "Victory",
          title: "Congratulations — opponent resigned!",
          message: `Your pressure forced ${opponentLabel} to concede. Ready for the next challenge?`,
        };
      }
      return {
        eyebrow: "Victory",
        title: "Congratulations — you conquered the board!",
        message: `Superb strategy against ${opponentLabel}. Celebrate the win and push your streak further.`,
      };
    }
    if (isDraw) {
      return {
        eyebrow: "Match drawn",
        title: "Hard-fought draw!",
        message: `Neither side gave an inch against ${opponentLabel}. A rematch will settle it.`,
      };
    }
    // Loss — encouraging, fun, constructive
    if (reason === "timeout") {
      return {
        eyebrow: "Good game",
        title: "Time ran out — so close!",
        message: "You held your ground until the final seconds. Try a longer clock or jump right back in.",
      };
    }
    if (reason === "resignation") {
      return {
        eyebrow: "Match ended",
        title: "Better luck next round!",
        message: "Every strong Morabaraba player reviews tough positions. Replay the moves or start fresh.",
      };
    }
    return {
      eyebrow: "Tough match",
      title: `${opponentLabel} took this one!`,
      message: "Don't stop now — guard the corner diagonals early and look for double-mill forks on the rematch.",
    };
  }, [outcome, winnerLabel, opponentLabel, reason, isDraw]);

  const headerBg = isCelebration
    ? "bg-[#244634] text-white"
    : isDraw
    ? "bg-[#3d4d44] text-white"
    : "bg-[#2d2c28] text-white";

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
    >
      <div className="animate-modal-pop relative w-full max-w-md overflow-hidden rounded-2xl border border-[#c9a24b]/45 bg-[#fbfaf5] shadow-2xl">
        {/* Confetti layer for winners */}
        {isCelebration && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
          >
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="animate-confetti absolute top-0 rounded-[2px]"
                style={{
                  left: piece.left,
                  width: `${piece.size}px`,
                  height: `${Math.round(piece.size * 1.4)}px`,
                  backgroundColor: piece.color,
                  "--drift-x": piece.drift,
                  "--spin": piece.spin,
                  "--dur": piece.dur,
                  "--delay": piece.delay,
                }}
              />
            ))}
          </div>
        )}

        {/* Top banner */}
        <div className={`relative px-6 pb-7 pt-6 text-center ${headerBg}`}>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close result popup"
            className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X size={18} />
          </button>

          <div
            className={`mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border ${
              isCelebration
                ? "animate-trophy-bounce border-[#e9c878]/60 bg-[#e9c878]/20 text-[#f5d784]"
                : isDraw
                ? "border-white/25 bg-white/10 text-[#e9c878]"
                : "border-white/20 bg-white/10 text-[#e5c199]"
            }`}
          >
            {isCelebration ? (
              <Trophy size={32} />
            ) : isDraw ? (
              <Handshake size={32} />
            ) : (
              <HeartHandshake size={32} />
            )}
          </div>

          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e9c878]">
            {isCelebration && <Sparkles size={13} />}
            {copy.eyebrow}
          </p>
          <h2
            id="game-result-title"
            className="mt-1.5 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold leading-tight [text-wrap:balance]"
          >
            {copy.title}
          </h2>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-5 text-white/80">
            {copy.message}
          </p>
        </div>

        {/* Summary stats & actions */}
        <div className="relative z-10 p-6">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl border border-[#e2e2da] bg-white px-2 py-3">
              <p className="text-[11px] font-medium text-[#5f5f59]">Moves</p>
              <p className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-lg font-bold tabular-nums text-[#151515]">
                {movesCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#e2e2da] bg-white px-2 py-3">
              <p className="text-[11px] font-medium text-[#5f5f59]">Mills</p>
              <p className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-lg font-bold tabular-nums text-[#244634]">
                {millsCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#e2e2da] bg-white px-2 py-3">
              <p className="text-[11px] font-medium text-[#5f5f59]">Finish</p>
              <p className="mt-1 truncate text-[11px] font-semibold capitalize text-[#151515]">
                {formatReason(reason)}
              </p>
            </div>
          </div>

          {ratingChange && (
            <div className="mt-3 rounded-xl border border-[#e2e2da] bg-white px-4 py-2.5 text-center font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold tabular-nums text-[#244634]">
              Rating: {ratingChange.previousRating} → {ratingChange.newRating} (
              {ratingChange.change >= 0
                ? `+${ratingChange.change}`
                : ratingChange.change}
              )
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            {onPlayAgain && (
              <button
                type="button"
                onClick={onPlayAgain}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#244634] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1b3628]"
              >
                <RotateCcw size={16} />
                {playAgainLabel}
              </button>
            )}
            {onReviewReplay && movesCount > 0 && (
              <button
                type="button"
                onClick={onReviewReplay}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#d6d6cd] bg-white px-4 py-3 text-sm font-semibold text-[#151515] transition-colors hover:border-[#c9a24b] hover:bg-[#f4f4ee]"
              >
                <PlayCircle size={16} />
                Review replay
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-3 w-full py-1.5 text-xs font-medium text-[#5f5f59] hover:text-[#151515]"
          >
            Inspect final board
          </button>

          <div className="mt-4 border-t border-[#e2e2da] pt-3">
            <AdSlot placement="results" />
          </div>
        </div>
      </div>
    </div>
  );
}
