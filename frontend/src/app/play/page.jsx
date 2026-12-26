"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Flag,
  HelpCircle,
  Play,
  RotateCcw,
  RefreshCw,
  Undo2,
  Volume2,
  VolumeX,
  Grid3X3,
} from "lucide-react";
import {
  ACTIONS,
  AI_DIFFICULTIES,
  DIFFICULTY_CONFIG,
  GAME_STATUS,
  PHASES,
  PLAYERS,
  applyAction,
  canPlayerFly,
  createInitialState,
  getAvailableCaptureTargets,
  getBestMove,
  getLegalMoves,
  getProtectedPositions,
  replayMoves,
} from "morabaraba-game-engine";
import AlignItShell from "../../components/AlignItShell";
import MorabarabaBoard from "../../components/MorabarabaBoard";
import ReplayModal, { formatMoveNotation } from "../../components/ReplayModal";
import { playSound } from "../../lib/sound";
import {
  clearGuestStats,
  loadGuestStats,
  loadPrefs,
  saveGuestGameResult,
  savePrefs,
} from "../../lib/guestStore";

const DIFFICULTY_LIST = [
  AI_DIFFICULTIES.BEGINNER,
  AI_DIFFICULTIES.EASY,
  AI_DIFFICULTIES.MEDIUM,
  AI_DIFFICULTIES.HARD,
  AI_DIFFICULTIES.EXPERT,
  AI_DIFFICULTIES.MASTER,
];

const DIAGONAL_LINES = [
  [0, 8, 16],
  [2, 10, 18],
  [4, 12, 20],
  [6, 14, 22],
];

function isDiagonalMill(line) {
  if (!Array.isArray(line)) return false;
  const key = [...line].sort((a, b) => a - b).join(",");
  return DIAGONAL_LINES.some((d) => d.join(",") === key);
}

export default function PlayPage() {
  const [mode, setMode] = useState("ai"); // "ai" | "local"
  const [difficulty, setDifficulty] = useState(AI_DIFFICULTIES.MEDIUM);
  const [colorChoice, setColorChoice] = useState("white"); // "white" | "black" | "random"
  const [playerColor, setPlayerColor] = useState(PLAYERS.WHITE);
  const [gameState, setGameState] = useState(() =>
    createInitialState({
      gameId: "guest-ai",
      whitePlayerId: "guest",
      blackPlayerId: "computer",
    })
  );
  const [selectedPos, setSelectedPos] = useState(null);
  const [hintMove, setHintMove] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [prefs, setPrefs] = useState({ soundEnabled: true, showCoords: true });
  const [stats, setStats] = useState({
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    bestStreak: 0,
    history: [],
  });
  const [replayGame, setReplayGame] = useState(null);
  const [scrubberStep, setScrubberStep] = useState(null);
  const recordedGameRef = useRef(false);
  const aiTimerRef = useRef(null);

  // Hydrate saved guest stats & preferences on client
  useEffect(() => {
    Promise.resolve().then(() => {
      setPrefs(loadPrefs());
      setStats(loadGuestStats());
    });
  }, []);

  const updatePref = useCallback((patch) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  const startNewGame = useCallback(
    (nextMode = mode, nextColorChoice = colorChoice) => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      const resolvedColor =
        nextMode === "local"
          ? PLAYERS.WHITE
          : nextColorChoice === "random"
          ? Math.random() >= 0.5
            ? PLAYERS.WHITE
            : PLAYERS.BLACK
          : nextColorChoice;

      recordedGameRef.current = false;
      setPlayerColor(resolvedColor);
      setFlipped(nextMode === "ai" && resolvedColor === PLAYERS.BLACK);
      setSelectedPos(null);
      setHintMove(null);
      setErrorMsg("");
      setScrubberStep(null);
      setGameState(
        createInitialState({
          gameId: `guest-${Date.now()}`,
          whitePlayerId: resolvedColor === PLAYERS.WHITE ? "guest" : "computer",
          blackPlayerId: resolvedColor === PLAYERS.BLACK ? "guest" : "computer",
        })
      );
    },
    [mode, colorChoice]
  );

  const commitMove = useCallback(
    (state, action, isSoundOn) => {
      const next = applyAction(state, action);
      setSelectedPos(null);
      setHintMove(null);
      setErrorMsg("");
      setScrubberStep(null);

      if (next.status === GAME_STATUS.FINISHED) {
        if (mode === "ai") {
          playSound(next.winner === playerColor ? "win" : "lose", isSoundOn);
        } else {
          playSound("win", isSoundOn);
        }
      } else if (action.type === ACTIONS.CAPTURE) {
        playSound("capture", isSoundOn);
      } else if (next.pendingCapture) {
        playSound("mill", isSoundOn);
      } else if (action.type === ACTIONS.PLACE) {
        playSound("place", isSoundOn);
      } else if (action.type === ACTIONS.MOVE) {
        playSound("move", isSoundOn);
      }

      setGameState(next);
      return next;
    },
    [mode, playerColor]
  );

  // Record finished AI games in localStorage
  useEffect(() => {
    if (
      mode !== "ai" ||
      gameState.status === GAME_STATUS.ACTIVE ||
      recordedGameRef.current ||
      gameState.moveHistory.length === 0
    ) {
      return;
    }
    recordedGameRef.current = true;
    const outcome =
      gameState.status === GAME_STATUS.DRAW
        ? "draw"
        : gameState.winner === playerColor
        ? "win"
        : "loss";

    const playerMills = gameState.moveHistory.filter(
      (m) => m.player === playerColor && m.formedMill
    );
    const diagCount = playerMills.filter((m) => isDiagonalMill(m.millLine)).length;

    const updated = saveGuestGameResult({
      outcome,
      difficulty,
      playerColor,
      moveHistory: gameState.moveHistory,
      resultReason: gameState.resultReason,
      millsFormed: playerMills.length,
      diagonalMills: diagCount,
    });
    setStats(updated);
  }, [gameState, mode, difficulty, playerColor]);

  // Trigger AI move automatically with natural delay
  useEffect(() => {
    if (mode !== "ai") return;
    if (gameState.status !== GAME_STATUS.ACTIVE) return;
    if (gameState.currentPlayer === playerColor) return;
    if (scrubberStep !== null) return;

    const delay =
      difficulty === AI_DIFFICULTIES.BEGINNER || difficulty === AI_DIFFICULTIES.EASY
        ? 450
        : 520;

    aiTimerRef.current = setTimeout(() => {
      try {
        const aiAction = getBestMove(gameState, difficulty);
        if (aiAction) {
          commitMove(gameState, aiAction, prefs.soundEnabled);
        }
      } catch (err) {
        setErrorMsg(err.message || "AI could not calculate a move.");
      }
    }, delay);

    return () => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [
    mode,
    gameState,
    playerColor,
    difficulty,
    scrubberStep,
    commitMove,
    prefs.soundEnabled,
  ]);

  const snapshots = useMemo(
    () => replayMoves(gameState.moveHistory),
    [gameState.moveHistory]
  );

  const displayState =
    scrubberStep !== null && snapshots[scrubberStep]
      ? snapshots[scrubberStep]
      : gameState;

  const aiThinking =
    mode === "ai" &&
    scrubberStep === null &&
    gameState.status === GAME_STATUS.ACTIVE &&
    gameState.currentPlayer !== playerColor;

  const isHumanTurn =
    scrubberStep === null &&
    gameState.status === GAME_STATUS.ACTIVE &&
    !aiThinking &&
    (mode === "local" || gameState.currentPlayer === playerColor);

  const legalMoves = useMemo(() => {
    if (!isHumanTurn) return [];
    return getLegalMoves(gameState);
  }, [isHumanTurn, gameState]);

  const legalTargets = useMemo(() => {
    if (!isHumanTurn) return [];
    if (gameState.pendingCapture) return [];
    if (gameState.phase === PHASES.PLACEMENT) {
      return legalMoves.map((m) => m.position);
    }
    if (selectedPos === null) return [];
    return legalMoves.filter((m) => m.from === selectedPos).map((m) => m.to);
  }, [isHumanTurn, gameState, legalMoves, selectedPos]);

  const captureTargets = useMemo(() => {
    if (!isHumanTurn || !gameState.pendingCapture) return [];
    return getAvailableCaptureTargets(gameState);
  }, [isHumanTurn, gameState]);

  const protectedPositions = useMemo(() => {
    if (!gameState.pendingCapture) return [];
    return getProtectedPositions(gameState);
  }, [gameState]);

  function handleNodeClick(pos) {
    if (!isHumanTurn) return;
    setErrorMsg("");

    try {
      // Capturing phase takes priority
      if (gameState.pendingCapture) {
        if (protectedPositions.includes(pos)) {
          playSound("error", prefs.soundEnabled);
          setErrorMsg("That piece is inside a protected mill. Capture an outside piece first.");
          return;
        }
        if (!captureTargets.includes(pos)) {
          playSound("error", prefs.soundEnabled);
          setErrorMsg("Select one of the highlighted opponent pieces to capture.");
          return;
        }
        commitMove(
          gameState,
          { type: ACTIONS.CAPTURE, player: gameState.currentPlayer, position: pos },
          prefs.soundEnabled
        );
        return;
      }

      // Placement phase
      if (gameState.phase === PHASES.PLACEMENT) {
        if (gameState.board[pos] !== null) {
          playSound("error", prefs.soundEnabled);
          setErrorMsg("That intersection is already occupied.");
          return;
        }
        commitMove(
          gameState,
          { type: ACTIONS.PLACE, player: gameState.currentPlayer, position: pos },
          prefs.soundEnabled
        );
        return;
      }

      // Movement / Flying phase
      const occupant = gameState.board[pos];
      if (occupant === gameState.currentPlayer) {
        setSelectedPos(pos === selectedPos ? null : pos);
        return;
      }

      if (selectedPos !== null && occupant === null) {
        if (!legalTargets.includes(pos)) {
          playSound("error", prefs.soundEnabled);
          setErrorMsg(
            canPlayerFly(gameState, gameState.currentPlayer)
              ? "Select any empty intersection."
              : "Pieces slide along connected lines only."
          );
          return;
        }
        commitMove(
          gameState,
          {
            type: ACTIONS.MOVE,
            player: gameState.currentPlayer,
            from: selectedPos,
            to: pos,
          },
          prefs.soundEnabled
        );
      }
    } catch (err) {
      playSound("error", prefs.soundEnabled);
      setErrorMsg(err.message || "Illegal move.");
    }
  }

  function handleUndo() {
    if (gameState.moveHistory.length === 0 || aiThinking) return;
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    let targetLen = gameState.moveHistory.length - 1;
    if (mode === "ai") {
      // Step back to the last state where it was the human's turn
      while (
        targetLen > 0 &&
        gameState.moveHistory[targetLen]?.player !== playerColor
      ) {
        targetLen -= 1;
      }
    }
    const nextHistory = gameState.moveHistory.slice(0, targetLen);
    const reconstructed = replayMoves(nextHistory, {
      gameId: gameState.gameId,
      whitePlayerId: gameState.players.white,
      blackPlayerId: gameState.players.black,
    });
    setGameState(reconstructed[reconstructed.length - 1]);
    setSelectedPos(null);
    setHintMove(null);
    setErrorMsg("");
    setScrubberStep(null);
  }

  function handleHint() {
    if (!isHumanTurn) return;
    const suggestion = getBestMove(gameState, AI_DIFFICULTIES.HARD);
    if (suggestion) {
      setHintMove(suggestion);
      if (suggestion.from !== undefined) {
        setSelectedPos(suggestion.from);
      }
    }
  }

  function handleResign() {
    if (gameState.status !== GAME_STATUS.ACTIVE) return;
    const resigning = mode === "ai" ? playerColor : gameState.currentPlayer;
    commitMove(
      gameState,
      { type: ACTIONS.RESIGN, player: resigning },
      prefs.soundEnabled
    );
  }

  function phaseLabel(state) {
    if (state.status === GAME_STATUS.FINISHED) {
      const winnerLabel = state.winner === PLAYERS.WHITE ? "White" : "Black";
      return `${winnerLabel} wins`;
    }
    if (state.status === GAME_STATUS.DRAW) return "Draw";
    if (state.pendingCapture) return "Capture an opponent piece";
    if (state.phase === PHASES.PLACEMENT) return "Placement phase";
    if (canPlayerFly(state, state.currentPlayer)) return "Flying phase (3 pieces)";
    return "Movement phase";
  }

  const diffCfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
  const totalGuestGames = stats.wins + stats.losses + stats.draws;

  return (
    <AlignItShell>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-8 lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#e2e2da] pb-4 sm:mb-6 sm:pb-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              No account required
            </p>
            <h1 className="font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
              {mode === "ai" ? "Play Computer" : "Local Two-Player"}
            </h1>
          </div>

          {/* Mode switch */}
          <div className="flex items-center gap-1 rounded-lg bg-[#e9e9e1] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("ai");
                startNewGame("ai", colorChoice);
              }}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                mode === "ai"
                  ? "bg-white text-[#151515] shadow-sm"
                  : "text-[#5f5f59] hover:text-[#151515]"
              }`}
            >
              vs Computer
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("local");
                startNewGame("local", "white");
              }}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                mode === "local"
                  ? "bg-white text-[#151515] shadow-sm"
                  : "text-[#5f5f59] hover:text-[#151515]"
              }`}
            >
              2 Players
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
          {/* Left: Board Arena */}
          <div className="min-w-0">
            {/* Compact opponent status bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-sm sm:mb-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-4 w-4 rounded-full border ${
                    (flipped ? PLAYERS.WHITE : PLAYERS.BLACK) === PLAYERS.WHITE
                      ? "border-[#9d927b] bg-[#f8f5ee]"
                      : "border-[#c9a24b] bg-[#1e2220]"
                  }`}
                />
                <span className="font-semibold text-[#151515]">
                  {mode === "ai"
                    ? `Align It AI (${diffCfg.label})`
                    : flipped
                    ? "White player"
                    : "Black player"}
                </span>
                <span className="font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                  {mode === "ai" ? diffCfg.rating : ""}
                </span>
              </div>
              <div className="flex items-center gap-3 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                <span>
                  Hand:{" "}
                  {displayState.piecesRemaining[
                    flipped ? PLAYERS.WHITE : PLAYERS.BLACK
                  ]}
                </span>
                <span>
                  Board:{" "}
                  {displayState.piecesOnBoard[
                    flipped ? PLAYERS.WHITE : PLAYERS.BLACK
                  ]}
                </span>
              </div>
            </div>

            <MorabarabaBoard
              board={displayState.board}
              currentPlayer={displayState.currentPlayer}
              selectedPos={scrubberStep === null ? selectedPos : null}
              legalTargets={scrubberStep === null ? legalTargets : []}
              captureTargets={scrubberStep === null ? captureTargets : []}
              protectedPositions={
                scrubberStep === null ? protectedPositions : []
              }
              highlightedMill={displayState.lastFormedMill}
              hintMove={scrubberStep === null ? hintMove : null}
              lastMove={displayState.lastMove}
              interactive={isHumanTurn}
              showCoords={prefs.showCoords}
              flipped={flipped}
              onNodeClick={handleNodeClick}
            />

            {/* Compact player status bar */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-sm sm:mt-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-4 w-4 rounded-full border ${
                    (flipped ? PLAYERS.BLACK : PLAYERS.WHITE) === PLAYERS.WHITE
                      ? "border-[#9d927b] bg-[#f8f5ee]"
                      : "border-[#c9a24b] bg-[#1e2220]"
                  }`}
                />
                <span className="font-semibold text-[#151515]">
                  {mode === "ai"
                    ? "You (Guest)"
                    : flipped
                    ? "Black player"
                    : "White player"}
                </span>
              </div>
              <div className="flex items-center gap-3 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                <span>
                  Hand:{" "}
                  {displayState.piecesRemaining[
                    flipped ? PLAYERS.BLACK : PLAYERS.WHITE
                  ]}
                </span>
                <span>
                  Board:{" "}
                  {displayState.piecesOnBoard[
                    flipped ? PLAYERS.BLACK : PLAYERS.WHITE
                  ]}
                </span>
              </div>
            </div>

            {/* Utility action strip */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e2da] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => startNewGame(mode, colorChoice)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                >
                  <Play size={14} />
                  New game
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={gameState.moveHistory.length === 0 || aiThinking}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e2da] bg-white px-3 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
                >
                  <Undo2 size={14} />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={!isHumanTurn}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e2da] bg-white px-3 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
                >
                  <HelpCircle size={14} />
                  Hint
                </button>
                <button
                  type="button"
                  onClick={handleResign}
                  disabled={gameState.status !== GAME_STATUS.ACTIVE}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e2da] bg-white px-3 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
                >
                  <Flag size={14} />
                  Resign
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label="Flip board"
                  title="Flip board"
                  className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#5f5f59] hover:text-[#151515]"
                >
                  <RefreshCw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => updatePref({ showCoords: !prefs.showCoords })}
                  aria-label="Toggle coordinates"
                  title="Toggle coordinates"
                  className={`rounded-lg border p-2 ${
                    prefs.showCoords
                      ? "border-[#244634] bg-[#edf3ef] text-[#244634]"
                      : "border-[#e2e2da] bg-white text-[#5f5f59]"
                  }`}
                >
                  <Grid3X3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePref({ soundEnabled: !prefs.soundEnabled })
                  }
                  aria-label="Toggle sound"
                  title="Toggle sound"
                  className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#5f5f59] hover:text-[#151515]"
                >
                  {prefs.soundEnabled ? (
                    <Volume2 size={15} />
                  ) : (
                    <VolumeX size={15} />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Control & Stats Rail */}
          <aside className="min-w-0 space-y-5">
            {/* Turn / Status Panel */}
            <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#9e761e]">
                    {phaseLabel(displayState)}
                  </p>
                  <h2 className="mt-0.5 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                    {displayState.status === GAME_STATUS.ACTIVE
                      ? aiThinking
                        ? "Computer is thinking…"
                        : `${
                            displayState.currentPlayer === PLAYERS.WHITE
                              ? "White"
                              : "Black"
                          } to move`
                      : displayState.status === GAME_STATUS.DRAW
                      ? "Game drawn"
                      : `${
                          displayState.winner === PLAYERS.WHITE
                            ? "White"
                            : "Black"
                        } wins`}
                  </h2>
                </div>
                <span className="font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                  Move {displayState.moveNumber}
                </span>
              </div>

              {errorMsg && (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                  {errorMsg}
                </p>
              )}

              {displayState.status !== GAME_STATUS.ACTIVE && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e2e2da] pt-4">
                  <button
                    type="button"
                    onClick={() => startNewGame(mode, colorChoice)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                  >
                    <RotateCcw size={14} />
                    Play again
                  </button>
                  {gameState.moveHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setReplayGame({
                          difficulty: diffCfg.label,
                          moveHistory: gameState.moveHistory,
                        })
                      }
                      className="rounded-lg border border-[#e2e2da] px-4 py-2 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                    >
                      Review replay
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* AI Difficulty & Color Setup */}
            {mode === "ai" && (
              <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
                <h3 className="mb-3 text-xs font-semibold text-[#5f5f59]">
                  AI difficulty
                </h3>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {DIFFICULTY_LIST.map((lvl) => {
                    const cfg = DIFFICULTY_CONFIG[lvl];
                    const active = difficulty === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficulty(lvl)}
                        className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                          active
                            ? "border-[#244634] bg-[#244634] text-white"
                            : "border-[#e2e2da] bg-[#fafaf7] text-[#151515] hover:border-[#c9a24b]"
                        }`}
                      >
                        <div>{cfg.label}</div>
                        <div
                          className={`mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-[10px] tabular-nums ${
                            active ? "text-white/75" : "text-[#5f5f59]"
                          }`}
                        >
                          {cfg.rating}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <h3 className="mb-2 mt-5 text-xs font-semibold text-[#5f5f59]">
                  Your side
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {["white", "random", "black"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setColorChoice(c);
                        startNewGame("ai", c);
                      }}
                      className={`rounded-lg border px-2 py-1.5 text-xs font-semibold capitalize transition-colors ${
                        colorChoice === c
                          ? "border-[#244634] bg-[#edf3ef] text-[#244634]"
                          : "border-[#e2e2da] bg-white text-[#5f5f59] hover:text-[#151515]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Move History */}
            <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#5f5f59]">
                  Move history
                </h3>
                {scrubberStep !== null && (
                  <button
                    type="button"
                    onClick={() => setScrubberStep(null)}
                    className="text-xs font-semibold text-[#244634] hover:underline"
                  >
                    Return to live
                  </button>
                )}
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {gameState.moveHistory.length === 0 ? (
                  <p className="text-xs text-[#5f5f59]">
                    Click any brass intersection to place your first piece.
                  </p>
                ) : (
                  gameState.moveHistory.map((move, idx) => (
                    <button
                      key={`${idx}-${move.type}`}
                      type="button"
                      onClick={() => setScrubberStep(idx + 1)}
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-xs ${
                        scrubberStep === idx + 1
                          ? "bg-[#244634] font-semibold text-white"
                          : "text-[#151515] hover:bg-[#f5f5f0]"
                      }`}
                    >
                      <span className="font-[family-name:var(--font-jetbrains-mono)] tabular-nums opacity-70">
                        {idx + 1}. {move.player === "white" ? "W" : "B"}
                      </span>
                      <span className="font-[family-name:var(--font-jetbrains-mono)]">
                        {formatMoveNotation(move)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Guest Local Stats */}
            {mode === "ai" && (
              <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#5f5f59]">
                    Local session record
                  </h3>
                  {totalGuestGames > 0 && (
                    <button
                      type="button"
                      onClick={() => setStats(clearGuestStats())}
                      className="text-[11px] font-medium text-[#5f5f59] hover:text-[#151515]"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <StatCell label="Wins" value={stats.wins} />
                  <StatCell label="Losses" value={stats.losses} />
                  <StatCell label="Draws" value={stats.draws} />
                  <StatCell label="Streak" value={stats.streak} />
                </div>

                {stats.history && stats.history.length > 0 && (
                  <div className="mt-4 space-y-1.5 border-t border-[#e2e2da] pt-3">
                    <p className="text-[11px] font-semibold text-[#5f5f59]">
                      Recent replays
                    </p>
                    {stats.history.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setReplayGame(item)}
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-[#f5f5f0]"
                      >
                        <span className="font-medium capitalize text-[#151515]">
                          {item.outcome} vs {item.difficulty}
                        </span>
                        <span className="font-[family-name:var(--font-jetbrains-mono)] tabular-nums text-[#5f5f59]">
                          {item.moves} moves
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      {replayGame && (
        <ReplayModal game={replayGame} onClose={() => setReplayGame(null)} />
      )}
    </AlignItShell>
  );
}

function StatCell({ label, value }) {
  return (
    <div className="rounded-lg bg-[#fafaf7] px-2 py-2">
      <div className="font-[family-name:var(--font-jetbrains-mono)] text-base font-bold tabular-nums text-[#151515]">
        {value}
      </div>
      <div className="text-[10px] font-medium text-[#5f5f59]">{label}</div>
    </div>
  );
}
