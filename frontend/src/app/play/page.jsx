"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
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
import AdSlot from "../../components/AdSlot";
import GameClock from "../../components/GameClock";
import GameResultModal from "../../components/GameResultModal";
import LastMoveBanner from "../../components/LastMoveBanner";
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

const TIME_CONTROLS = [
  { seconds: 60, label: "1 min" },
  { seconds: 180, label: "3 min" },
  { seconds: 300, label: "5 min" },
  { seconds: 600, label: "10 min" },
  { seconds: 900, label: "15 min" },
  { seconds: 1800, label: "30 min" },
  { seconds: 0, label: "Untimed" },
];

const DEFAULT_TIME_CONTROL = 600; // 10 min default so countdown clock is immediately visible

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

function makeFreshClocks(seconds) {
  const initialMs = seconds > 0 ? seconds * 1000 : 0;
  return {
    whiteMs: initialMs,
    blackMs: initialMs,
    whiteElapsedMs: 0,
    blackElapsedMs: 0,
  };
}

export default function PlayPage() {
  const [mode, setMode] = useState("ai"); // "ai" | "local"
  const [difficulty, setDifficulty] = useState(AI_DIFFICULTIES.MEDIUM);
  const [colorChoice, setColorChoice] = useState("white"); // "white" | "black" | "random"
  const [playerColor, setPlayerColor] = useState(PLAYERS.WHITE);
  const [timeControlSec, setTimeControlSec] = useState(DEFAULT_TIME_CONTROL);
  const [clocks, setClocks] = useState(() => makeFreshClocks(DEFAULT_TIME_CONTROL));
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
  const [showResultModal, setShowResultModal] = useState(false);
  const [scrubberStep, setScrubberStep] = useState(null);
  const recordedGameRef = useRef(false);
  const resultShownRef = useRef(false);
  const aiTimerRef = useRef(null);
  const lastTickRef = useRef(null);
  const lastUrgentSecRef = useRef(null);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = prefs.soundEnabled;
  }, [prefs.soundEnabled]);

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
    (
      nextMode = mode,
      nextColorChoice = colorChoice,
      nextTimeControl = timeControlSec
    ) => {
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
      resultShownRef.current = false;
      lastUrgentSecRef.current = null;
      lastTickRef.current = Date.now();
      setShowResultModal(false);
      setClocks(makeFreshClocks(nextTimeControl));
      setPlayerColor(resolvedColor);
      setFlipped(nextMode === "ai" && resolvedColor === PLAYERS.BLACK);
      setSelectedPos(null);
      setHintMove(null);
      setErrorMsg("");
      setScrubberStep(null);
      playSound("start", soundEnabledRef.current);
      setGameState(
        createInitialState({
          gameId: `guest-${Date.now()}`,
          whitePlayerId: resolvedColor === PLAYERS.WHITE ? "guest" : "computer",
          blackPlayerId: resolvedColor === PLAYERS.BLACK ? "guest" : "computer",
        })
      );
    },
    [mode, colorChoice, timeControlSec]
  );

  // Live ticking game clock (runs for active timed AND untimed elapsed sessions)
  useEffect(() => {
    if (gameState.status !== GAME_STATUS.ACTIVE || scrubberStep !== null) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();
    const activePlayer = gameState.currentPlayer;
    const isTimed = timeControlSec > 0;

    const id = setInterval(() => {
      const now = Date.now();
      const prev = lastTickRef.current ?? now;
      const delta = Math.max(0, Math.min(now - prev, 1000));
      lastTickRef.current = now;

      let timedOutPlayer = null;
      setClocks((curr) => {
        if (activePlayer === PLAYERS.WHITE) {
          const nextWhiteMs = isTimed ? Math.max(0, curr.whiteMs - delta) : curr.whiteMs;
          if (isTimed && nextWhiteMs > 0 && nextWhiteMs <= 10_000) {
            const sec = Math.ceil(nextWhiteMs / 1000);
            if (lastUrgentSecRef.current !== `w-${sec}`) {
              lastUrgentSecRef.current = `w-${sec}`;
              playSound("tick", soundEnabledRef.current);
            }
          }
          if (isTimed && nextWhiteMs === 0 && curr.whiteMs > 0) {
            timedOutPlayer = PLAYERS.WHITE;
          }
          return {
            ...curr,
            whiteMs: nextWhiteMs,
            whiteElapsedMs: curr.whiteElapsedMs + delta,
          };
        }
        const nextBlackMs = isTimed ? Math.max(0, curr.blackMs - delta) : curr.blackMs;
        if (isTimed && nextBlackMs > 0 && nextBlackMs <= 10_000) {
          const sec = Math.ceil(nextBlackMs / 1000);
          if (lastUrgentSecRef.current !== `b-${sec}`) {
            lastUrgentSecRef.current = `b-${sec}`;
            playSound("tick", soundEnabledRef.current);
          }
        }
        if (isTimed && nextBlackMs === 0 && curr.blackMs > 0) {
          timedOutPlayer = PLAYERS.BLACK;
        }
        return {
          ...curr,
          blackMs: nextBlackMs,
          blackElapsedMs: curr.blackElapsedMs + delta,
        };
      });

      if (timedOutPlayer) {
        if (aiTimerRef.current) {
          clearTimeout(aiTimerRef.current);
          aiTimerRef.current = null;
        }
        const winner =
          timedOutPlayer === PLAYERS.WHITE ? PLAYERS.BLACK : PLAYERS.WHITE;
        setGameState((currState) => {
          if (currState.status !== GAME_STATUS.ACTIVE) return currState;
          if (mode === "ai") {
            playSound(winner === playerColor ? "win" : "lose", soundEnabledRef.current);
          } else {
            playSound("win", soundEnabledRef.current);
          }
          return {
            ...currState,
            status: GAME_STATUS.FINISHED,
            phase: "finished",
            winner,
            isDraw: false,
            resultReason: "timeout",
          };
        });
      }
    }, 200);

    return () => clearInterval(id);
  }, [gameState.status, gameState.currentPlayer, scrubberStep, timeControlSec, mode, playerColor]);

  const commitMove = useCallback(
    (state, action, isSoundOn) => {
      const next = applyAction(state, action);
      lastTickRef.current = Date.now();
      setSelectedPos(null);
      setHintMove(null);
      setErrorMsg("");
      setScrubberStep(null);

      if (next.status === GAME_STATUS.DRAW) {
        playSound("draw", isSoundOn);
      } else if (next.status === GAME_STATUS.FINISHED) {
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
        playSound(next.lastMove?.flying ? "fly" : "move", isSoundOn);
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
      (gameState.moveHistory.length === 0 && gameState.resultReason !== "timeout")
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

  // Open the celebration / encouragement popup shortly after the match ends
  useEffect(() => {
    if (gameState.status === GAME_STATUS.ACTIVE) {
      resultShownRef.current = false;
      return;
    }
    if (resultShownRef.current) return;
    resultShownRef.current = true;
    const t = setTimeout(() => setShowResultModal(true), 420);
    return () => clearTimeout(t);
  }, [gameState.status]);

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

      const occupant = gameState.board[pos];
      if (occupant === gameState.currentPlayer) {
        const nextSelected = pos === selectedPos ? null : pos;
        setSelectedPos(nextSelected);
        if (nextSelected !== null) playSound("select", prefs.soundEnabled);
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
    lastTickRef.current = Date.now();
    playSound("undo", prefs.soundEnabled);
    setShowResultModal(false);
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
      return state.resultReason === "timeout"
        ? `${winnerLabel} wins on time`
        : `${winnerLabel} wins`;
    }
    if (state.status === GAME_STATUS.DRAW) return "Draw";
    if (state.pendingCapture) return "Capture an opponent piece";
    if (state.phase === PHASES.PLACEMENT) return "Placement phase";
    if (canPlayerFly(state, state.currentPlayer)) return "Flying phase (3 pieces)";
    return "Movement phase";
  }

  const diffCfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
  const totalGuestGames = stats.wins + stats.losses + stats.draws;
  const topColor = flipped ? PLAYERS.WHITE : PLAYERS.BLACK;
  const bottomColor = flipped ? PLAYERS.BLACK : PLAYERS.WHITE;
  const isUntimed = timeControlSec === 0;
  const clockActive =
    gameState.status === GAME_STATUS.ACTIVE && scrubberStep === null;

  const topLabel =
    mode === "ai"
      ? `Align It AI (${diffCfg.label})`
      : topColor === PLAYERS.WHITE
      ? "White player"
      : "Black player";
  const bottomLabel =
    mode === "ai"
      ? "You (Guest)"
      : bottomColor === PLAYERS.WHITE
      ? "White player"
      : "Black player";

  const topClockProps = {
    label: topLabel,
    subtitle: mode === "ai" ? String(diffCfg.rating) : "",
    color: topColor,
    remainingMs: topColor === PLAYERS.WHITE ? clocks.whiteMs : clocks.blackMs,
    elapsedMs:
      topColor === PLAYERS.WHITE ? clocks.whiteElapsedMs : clocks.blackElapsedMs,
    untimed: isUntimed,
    isActive: clockActive && gameState.currentPlayer === topColor,
    isExpired:
      !isUntimed &&
      gameState.resultReason === "timeout" &&
      gameState.winner !== topColor,
    piecesRemaining: displayState.piecesRemaining[topColor],
    piecesOnBoard: displayState.piecesOnBoard[topColor],
    compact: true,
  };

  const bottomClockProps = {
    label: bottomLabel,
    color: bottomColor,
    remainingMs:
      bottomColor === PLAYERS.WHITE ? clocks.whiteMs : clocks.blackMs,
    elapsedMs:
      bottomColor === PLAYERS.WHITE
        ? clocks.whiteElapsedMs
        : clocks.blackElapsedMs,
    untimed: isUntimed,
    isActive: clockActive && gameState.currentPlayer === bottomColor,
    isExpired:
      !isUntimed &&
      gameState.resultReason === "timeout" &&
      gameState.winner !== bottomColor,
    piecesRemaining: displayState.piecesRemaining[bottomColor],
    piecesOnBoard: displayState.piecesOnBoard[bottomColor],
    compact: true,
  };

  const moveBannerNode = (
    <LastMoveBanner
      lastMove={displayState.lastMove}
      isReviewing={scrubberStep !== null}
      playerNameFor={(color) => {
        if (mode === "local") {
          return color === PLAYERS.WHITE ? "White" : "Black";
        }
        return color === playerColor ? "You" : `AI (${diffCfg.label})`;
      }}
    />
  );

  const actionBarNode = (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => startNewGame(mode, colorChoice, timeControlSec)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#244634] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
        >
          <Play size={14} />
          New game
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={gameState.moveHistory.length === 0 || aiThinking}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e2e2da] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
        >
          <Undo2 size={14} />
          Undo
        </button>
        <button
          type="button"
          onClick={handleHint}
          disabled={!isHumanTurn}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e2e2da] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
        >
          <HelpCircle size={14} />
          Hint
        </button>
        <button
          type="button"
          onClick={handleResign}
          disabled={gameState.status !== GAME_STATUS.ACTIVE}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e2e2da] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7] disabled:opacity-40"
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
          <RefreshCw size={14} />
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
          <Grid3X3 size={14} />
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
            <Volume2 size={14} />
          ) : (
            <VolumeX size={14} />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <AlignItShell
      title={mode === "ai" ? "Play Computer" : "Local Two-Player"}
      subtitle="Arena"
      hideFooter
    >
      <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-5 lg:px-6 lg:py-3">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_372px] lg:items-start lg:gap-6">
          {/* Left: Full-height spacious Morabaraba Board (zero chrome stealing height on desktop) */}
          <div className="animate-enter mx-auto flex w-full min-w-0 flex-col items-center justify-center gap-2.5 lg:min-h-[calc(100dvh-84px)]">
            <div className="w-full max-w-[min(580px,100%)] lg:hidden">
              <GameClock {...topClockProps} />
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
              fitViewport
              onNodeClick={handleNodeClick}
            />

            <div className="w-full max-w-[min(580px,100%)] lg:hidden">
              <GameClock {...bottomClockProps} />
            </div>

            <div className="w-full max-w-[min(580px,100%)] lg:hidden">
              {moveBannerNode}
            </div>

            <div className="w-full max-w-[min(580px,100%)] pt-0.5 lg:hidden">
              {actionBarNode}
            </div>
          </div>

          {/* Right: Always-visible Clocks, Actions, Status & Independently Scrollable Controls */}
          <aside className="animate-enter animate-enter-delay-1 min-w-0 space-y-3 lg:max-h-[calc(100dvh-80px)] lg:overflow-y-auto lg:pr-1">
            {/* Compact Mode Switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-[#e2e2da] bg-[#efefe8] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("ai");
                  startNewGame("ai", colorChoice, timeControlSec);
                }}
                className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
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
                  startNewGame("local", "white", timeControlSec);
                }}
                className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  mode === "local"
                    ? "bg-white text-[#151515] shadow-sm"
                    : "text-[#5f5f59] hover:text-[#151515]"
                }`}
              >
                2 Players
              </button>
            </div>

            {/* Desktop Live Clocks, Last Move Banner & Primary Controls */}
            <div className="hidden space-y-2 lg:block">
              <GameClock {...topClockProps} />
              <GameClock {...bottomClockProps} />
              {moveBannerNode}
              <div className="rounded-xl border border-[#e2e2da] bg-white p-2">
                {actionBarNode}
              </div>
            </div>

            {/* Turn / Status Panel */}
            <div className="rounded-2xl border border-[#e2e2da] bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#9e761e]">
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
                    onClick={() => startNewGame(mode, colorChoice, timeControlSec)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                  >
                    <RotateCcw size={14} />
                    Play again
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResultModal(true)}
                    className="rounded-lg border border-[#c9a24b] bg-[#fff8e6] px-3.5 py-2 text-xs font-semibold text-[#5c3e06] hover:bg-[#ffefc2]"
                  >
                    Show summary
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

            {/* Timer & Match Setup */}
            <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#5f5f59]">
                <Clock size={14} className="text-[#9e761e]" />
                <span>Game timer</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TIME_CONTROLS.map((tc) => {
                  const active = timeControlSec === tc.seconds;
                  return (
                    <button
                      key={tc.seconds}
                      type="button"
                      onClick={() => {
                        setTimeControlSec(tc.seconds);
                        startNewGame(mode, colorChoice, tc.seconds);
                      }}
                      className={`whitespace-nowrap rounded-lg border px-2 py-1.5 text-center font-[family-name:var(--font-jetbrains-mono)] text-[11px] font-semibold tabular-nums transition-colors ${
                        active
                          ? "border-[#244634] bg-[#244634] text-white"
                          : "border-[#e2e2da] bg-[#fafaf7] text-[#151515] hover:border-[#c9a24b]"
                      }`}
                    >
                      {tc.label}
                    </button>
                  );
                })}
              </div>

              {mode === "ai" && (
                <>
                  <h3 className="mb-2.5 mt-5 text-xs font-semibold text-[#5f5f59]">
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
                          startNewGame("ai", c, timeControlSec);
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
                </>
              )}
            </div>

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
                      className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-xs transition-colors ${
                        scrubberStep === idx + 1
                          ? "bg-[#244634] font-semibold text-white"
                          : "text-[#151515] hover:bg-[#f4f4ee]"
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
                        className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-[#f4f4ee]"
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

            {/* Dedicated ad slot below move history & stats — never over the board */}
            <div className="pt-1">
              <AdSlot placement="gameplaySidebar" />
            </div>
          </aside>
        </div>
      </div>

      {showResultModal && gameState.status !== GAME_STATUS.ACTIVE && (
        <GameResultModal
          outcome={
            gameState.status === GAME_STATUS.DRAW
              ? "draw"
              : mode === "local"
              ? "local-win"
              : gameState.winner === playerColor
              ? "win"
              : "loss"
          }
          winnerLabel={gameState.winner === PLAYERS.WHITE ? "White" : "Black"}
          opponentLabel={mode === "ai" ? `Align It AI (${diffCfg.label})` : "Opponent"}
          reason={gameState.resultReason || ""}
          movesCount={gameState.moveHistory.length}
          millsCount={
            gameState.moveHistory.filter(
              (m) =>
                m.formedMill &&
                (mode === "local" ? m.player === gameState.winner : m.player === playerColor)
            ).length
          }
          onPlayAgain={() => startNewGame(mode, colorChoice, timeControlSec)}
          onReviewReplay={
            gameState.moveHistory.length > 0
              ? () => {
                  setShowResultModal(false);
                  setReplayGame({
                    difficulty: diffCfg.label,
                    moveHistory: gameState.moveHistory,
                  });
                }
              : undefined
          }
          onClose={() => setShowResultModal(false)}
        />
      )}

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
