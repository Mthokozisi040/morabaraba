"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Target,
  ArrowRight,
} from "lucide-react";
import {
  ACTIONS,
  DEFAULT_RULES,
  GAME_STATUS,
  PHASES,
  PLAYERS,
  cloneBoard,
  getAvailableCaptureTargets,
  getLegalMoves,
  getProtectedPositions,
  getMillsContainingPosition,
  POSITION_COORDS,
} from "morabaraba-game-engine";
import AlignItShell from "../../components/AlignItShell";
import MorabarabaBoard from "../../components/MorabarabaBoard";
import { PUZZLES } from "../../lib/puzzles";
import {
  loadSolvedPuzzles,
  markPuzzleSolved,
  loadPrefs,
} from "../../lib/guestStore";
import { playSound } from "../../lib/sound";

const FILTERS = ["All", "Beginner", "Intermediate", "Advanced"];

function buildStateFromPuzzle(puzzle) {
  return {
    status: GAME_STATUS.ACTIVE,
    phase: puzzle.setup.phase,
    currentPlayer: puzzle.setup.currentPlayer,
    pendingCapture: puzzle.setup.pendingCapture,
    piecesRemaining: { ...puzzle.setup.piecesRemaining },
    piecesOnBoard: { ...puzzle.setup.piecesOnBoard },
    board: cloneBoard(puzzle.setup.board),
    rules: { ...DEFAULT_RULES },
    winner: null,
    isDraw: false,
  };
}

export default function PuzzlesPage() {
  const [filter, setFilter] = useState("All");
  const [selectedId, setSelectedId] = useState(PUZZLES[0].id);
  const [solvedIds, setSolvedIds] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedPos, setSelectedPos] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState("playing"); // playing | solved | wrong
  const [feedback, setFeedback] = useState("");
  const [boardOverride, setBoardOverride] = useState(null);
  const [highlightedMill, setHighlightedMill] = useState(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      setSolvedIds(loadSolvedPuzzles());
      const prefs = loadPrefs();
      setSoundEnabled(prefs.soundEnabled !== false);
    });
  }, []);

  const filteredPuzzles = useMemo(() => {
    if (filter === "All") return PUZZLES;
    return PUZZLES.filter((p) => p.difficulty === filter);
  }, [filter]);

  const puzzle = useMemo(
    () => PUZZLES.find((p) => p.id === selectedId) || PUZZLES[0],
    [selectedId]
  );

  const engineState = useMemo(() => {
    const base = buildStateFromPuzzle(puzzle);
    if (boardOverride) {
      return { ...base, board: boardOverride };
    }
    return base;
  }, [puzzle, boardOverride]);

  const captureTargets = useMemo(() => {
    if (status === "solved") return [];
    if (!engineState.pendingCapture) return [];
    return getAvailableCaptureTargets(engineState);
  }, [engineState, status]);

  const protectedPositions = useMemo(
    () => getProtectedPositions(engineState),
    [engineState]
  );

  const legalTargets = useMemo(() => {
    if (status === "solved" || engineState.pendingCapture) return [];
    if (engineState.phase === PHASES.PLACEMENT) {
      return Array.from({ length: 24 }, (_, i) => i).filter(
        (pos) => !engineState.board[pos]
      );
    }
    if (selectedPos === null) return [];
    return getLegalMoves(engineState)
      .filter((m) => m.type === ACTIONS.MOVE && m.from === selectedPos)
      .map((m) => m.to);
  }, [engineState, selectedPos, status]);

  const hintMove = useMemo(() => {
    if (!showHint || status === "solved") return null;
    if (puzzle.solution.type === ACTIONS.MOVE) {
      return { from: puzzle.solution.from, to: puzzle.solution.to };
    }
    return { position: puzzle.solution.position };
  }, [showHint, puzzle, status]);

  function resetPuzzleState(nextId) {
    if (nextId) setSelectedId(nextId);
    setSelectedPos(null);
    setShowHint(false);
    setStatus("playing");
    setFeedback("");
    setBoardOverride(null);
    setHighlightedMill(null);
  }

  function handleSelectPuzzle(id) {
    resetPuzzleState(id);
  }

  function handleNextPuzzle() {
    const idx = filteredPuzzles.findIndex((p) => p.id === puzzle.id);
    const next = filteredPuzzles[(idx + 1) % filteredPuzzles.length];
    if (next) resetPuzzleState(next.id);
  }

  function markSolved(nextBoard, mill) {
    setBoardOverride(nextBoard);
    setHighlightedMill(mill);
    setSelectedPos(null);
    setStatus("solved");
    const updated = markPuzzleSolved(puzzle.id);
    setSolvedIds(updated);
    playSound("mill", soundEnabled);
  }

  function handleNodeClick(pos) {
    if (status === "solved") return;
    const sol = puzzle.solution;
    const occupant = engineState.board[pos] || null;
    const label = POSITION_COORDS[pos]?.label || String(pos);

    if (sol.type === ACTIONS.PLACE) {
      if (occupant) return;
      if (pos === sol.position) {
        const nextBoard = cloneBoard({ ...engineState.board, [pos]: PLAYERS.WHITE });
        const mill = getMillsContainingPosition(nextBoard, pos, PLAYERS.WHITE)[0] || null;
        setFeedback(`Correct! Placing at ${label} solves "${puzzle.title}".`);
        markSolved(nextBoard, mill);
      } else {
        setStatus("wrong");
        setFeedback(`Not quite — ${label} misses the strongest continuation. Try again or use a hint.`);
        playSound("error", soundEnabled);
      }
      return;
    }

    if (sol.type === ACTIONS.CAPTURE) {
      if (!captureTargets.includes(pos)) {
        if (protectedPositions.includes(pos)) {
          setStatus("wrong");
          setFeedback(`${label} is protected inside a Black mill while a loose piece exists.`);
        } else {
          setStatus("wrong");
          setFeedback(`Select a highlighted capturable Black stone.`);
        }
        playSound("error", soundEnabled);
        return;
      }
      if (pos === sol.position) {
        const nextBoard = cloneBoard({ ...engineState.board, [pos]: null });
        setFeedback(`Well spotted! Removing the loose stone at ${label} is the only legal capture.`);
        markSolved(nextBoard, null);
      } else {
        setStatus("wrong");
        setFeedback(`${label} is not the target. Try again.`);
        playSound("error", soundEnabled);
      }
      return;
    }

    if (sol.type === ACTIONS.MOVE) {
      if (occupant === PLAYERS.WHITE) {
        setSelectedPos(pos === selectedPos ? null : pos);
        setStatus("playing");
        setFeedback("");
        return;
      }
      if (selectedPos === null) {
        setFeedback("Select one of your white pieces first, then choose its destination.");
        return;
      }
      if (!legalTargets.includes(pos)) {
        setStatus("wrong");
        setFeedback(`${label} is not a legal destination for that piece.`);
        playSound("error", soundEnabled);
        return;
      }
      if (selectedPos === sol.from && pos === sol.to) {
        const nextBoard = cloneBoard({
          ...engineState.board,
          [sol.from]: null,
          [sol.to]: PLAYERS.WHITE,
        });
        const mill = getMillsContainingPosition(nextBoard, sol.to, PLAYERS.WHITE)[0] || null;
        const fromLabel = POSITION_COORDS[sol.from]?.label || String(sol.from);
        setFeedback(`Exact! Moving ${fromLabel} to ${label} completes the tactical mill.`);
        markSolved(nextBoard, mill);
      } else {
        setStatus("wrong");
        setFeedback(`That move misses the forced mill. Try another piece or check the hint.`);
        playSound("error", soundEnabled);
      }
    }
  }

  const solvedCount = PUZZLES.filter((p) => solvedIds.includes(p.id)).length;

  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Header */}
        <div className="animate-enter flex flex-col justify-between gap-4 border-b border-[#e2e2da] pb-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              Tactical training
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
              Morabaraba puzzles
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5f5f59]">
              Sharpen diagonal rays, protected-mill captures, sliding threats, and three-piece flying escapes. Progress saves automatically in your browser.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-6">
            <div>
              <p className="text-xs font-medium text-[#5f5f59]">Solved</p>
              <p className="font-[family-name:var(--font-jetbrains-mono)] text-2xl font-semibold tabular-nums text-[#151515]">
                {solvedCount} / {PUZZLES.length}
              </p>
            </div>
            <Link
              href="/play"
              className="whitespace-nowrap inline-flex items-center gap-2 rounded-lg border border-[#d6d6cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#151515] transition-colors hover:bg-[#fafaf7]"
            >
              Free practice
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        <div className="animate-enter animate-enter-delay-1 mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
          {/* Board arena */}
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-xl font-bold text-[#151515]">
                  {puzzle.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#5f5f59]">
                  {puzzle.difficulty}
                  <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                  {puzzle.theme}
                  <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                  White to move
                </p>
              </div>
              {solvedIds.includes(puzzle.id) && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#244634]">
                  <CheckCircle2 size={15} />
                  Solved
                </span>
              )}
            </div>

            <MorabarabaBoard
              board={engineState.board}
              currentPlayer={PLAYERS.WHITE}
              selectedPos={selectedPos}
              legalTargets={
                puzzle.solution.type === ACTIONS.CAPTURE ? [] : legalTargets
              }
              captureTargets={captureTargets}
              protectedPositions={protectedPositions}
              highlightedMill={highlightedMill}
              hintMove={hintMove}
              interactive={status !== "solved"}
              showCoords
              maxWidthClass="max-w-[min(580px,100%)] lg:max-w-[min(560px,100%,max(440px,calc(100dvh-210px)))]"
              onNodeClick={handleNodeClick}
            />

            {/* Prompt & controls */}
            <div className="mx-auto mt-5 max-w-[600px] rounded-xl border border-[#e2e2da] bg-white p-5">
              <p className="text-sm leading-relaxed text-[#151515]">
                {puzzle.prompt}
              </p>

              {feedback && (
                <p
                  className={`mt-3 text-sm font-medium ${
                    status === "solved" ? "text-[#244634]" : "text-[#9a3412]"
                  }`}
                >
                  {feedback}
                </p>
              )}

              {showHint && status !== "solved" && (
                <p className="mt-3 border-t border-[#eeeee7] pt-3 text-sm text-[#5f5f59]">
                  <span className="font-semibold text-[#9e761e]">Hint: </span>
                  {puzzle.hint}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                >
                  <Lightbulb size={15} className="text-[#9e761e]" />
                  {showHint ? "Hide hint" : "Show hint"}
                </button>
                <button
                  type="button"
                  onClick={() => resetPuzzleState()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                >
                  <RotateCcw size={15} />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleNextPuzzle}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c3829]"
                >
                  Next puzzle
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Puzzle selector rail */}
          <aside className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-[#e2e2da] pb-4">
              <Target size={18} className="text-[#244634]" />
              <h2 className="font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                Puzzle catalog
              </h2>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {FILTERS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setFilter(level)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    filter === level
                      ? "bg-[#244634] text-white"
                      : "bg-[#f5f5f0] text-[#5f5f59] hover:text-[#151515]"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <div className="mt-4 divide-y divide-[#eeeee7]">
              {filteredPuzzles.map((item, idx) => {
                const isActive = item.id === puzzle.id;
                const isSolved = solvedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPuzzle(item.id)}
                    className={`flex w-full items-start justify-between gap-3 py-3.5 text-left transition-colors ${
                      isActive ? "bg-[#f5f5f0] -mx-2 px-2 rounded-lg" : "hover:bg-[#fafaf7]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-[family-name:var(--font-plus-jakarta)] text-sm font-semibold text-[#151515]">
                        {idx + 1}. {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5f5f59]">
                        {item.difficulty}
                        <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                        {item.theme}
                      </p>
                    </div>
                    {isSolved ? (
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#244634]" />
                    ) : (
                      <span className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-xs text-[#9e761e]">
                        {isActive ? "Active" : ""}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </AlignItShell>
  );
}
