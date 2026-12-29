"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Flag,
  Loader2,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  ACTIONS,
  GAME_STATUS,
  PHASES,
  PLAYERS,
  canPlayerFly,
  getAvailableCaptureTargets,
  getLegalMoves,
  getProtectedPositions,
  replayMoves,
} from "morabaraba-game-engine";
import { SignInButton, useAuth } from "../../../lib/auth";
import { getOnlineGame } from "../../../lib/api";
import { createSocket } from "../../../lib/socket";
import { playSound } from "../../../lib/sound";
import AlignItShell from "../../../components/AlignItShell";
import AdSlot from "../../../components/AdSlot";
import GameClock from "../../../components/GameClock";
import GameResultModal from "../../../components/GameResultModal";
import LastMoveBanner from "../../../components/LastMoveBanner";
import MorabarabaBoard from "../../../components/MorabarabaBoard";
import ReplayModal, { formatMoveNotation } from "../../../components/ReplayModal";

export default function OnlineGamePage() {
  const params = useParams();
  const gameId = params?.gameId;
  const { isLoaded, isSignedIn, getToken } = useAuth();

  const [game, setGame] = useState(null);
  const [playerColor, setPlayerColor] = useState(null);
  const [connectedPlayers, setConnectedPlayers] = useState(1);
  const [socketReady, setSocketReady] = useState(false);
  const [selectedPos, setSelectedPos] = useState(null);
  const [flipped, setFlipped] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [showReplay, setShowReplay] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [scrubberStep, setScrubberStep] = useState(null);
  const [nowMs, setNowMs] = useState(null);
  const [elapsedByColor, setElapsedByColor] = useState({ whiteMs: 0, blackMs: 0 });
  const socketRef = useRef(null);
  const soundEnabledRef = useRef(true);
  const playerColorRef = useRef(null);
  const lastElapsedTickRef = useRef(null);
  const lastUrgentSecRef = useRef(null);
  const resultShownRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    playerColorRef.current = playerColor;
  }, [playerColor]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !gameId) return;
    let mounted = true;
    let socket;

    async function loadInitialGame() {
      try {
        const res = await getOnlineGame(getToken, gameId);
        if (!mounted || !res?.game) return;
        setGame((prev) => prev || res.game);
        if (res.playerColor) {
          setPlayerColor((prev) => prev || res.playerColor);
          setFlipped(res.playerColor === PLAYERS.BLACK);
        }
      } catch (err) {
        if (mounted && (err.status === 403 || err.status === 404)) {
          setErrorMsg(err.message || "Unable to load match.");
        }
      }
    }

    async function connect() {
      loadInitialGame();
      socket = await createSocket(getToken);
      if (!mounted) {
        socket.disconnect();
        return;
      }
      socketRef.current = socket;

      socket.on("connect", () => {
        setSocketReady(true);
        setErrorMsg("");
        socket.emit("game:join", { gameId });
      });

      socket.on("disconnect", () => {
        setSocketReady(false);
      });

      socket.on("connect_error", (err) => {
        setSocketReady(false);
        setErrorMsg(err?.message || "Could not connect to live match server.");
      });

      socket.on("game:state", (payload) => {
        if (payload?.game) {
          setGame(payload.game);
          setNowMs(Date.now());
          setSelectedPos(null);
          setScrubberStep(null);
          setErrorMsg("");
        }
        if (payload?.playerColor) {
          setPlayerColor(payload.playerColor);
          setFlipped(payload.playerColor === PLAYERS.BLACK);
        }
      });

      socket.on("game:move", (payload) => {
        if (payload?.action?.type === ACTIONS.CAPTURE) {
          playSound("capture", soundEnabledRef.current);
        } else if (payload?.game?.pendingCapture) {
          playSound("mill", soundEnabledRef.current);
        } else if (payload?.action?.type === ACTIONS.PLACE) {
          playSound("place", soundEnabledRef.current);
        } else if (payload?.game?.lastMove?.flying) {
          playSound("fly", soundEnabledRef.current);
        } else {
          playSound("move", soundEnabledRef.current);
        }
      });

      socket.on("game:presence", (payload) => {
        if (typeof payload?.connectedPlayers === "number") {
          setConnectedPlayers(payload.connectedPlayers);
        }
      });

      socket.on("game:finished", (payload) => {
        if (payload?.game) {
          setGame(payload.game);
          setScrubberStep(null);
          if (payload.game.status === GAME_STATUS.DRAW) {
            playSound("draw", soundEnabledRef.current);
          } else if (
            playerColorRef.current &&
            payload.game.winner === playerColorRef.current
          ) {
            playSound("win", soundEnabledRef.current);
          } else {
            playSound("lose", soundEnabledRef.current);
          }
        }
      });

      socket.on("game:error", (payload) => {
        setErrorMsg(payload?.message || "Server rejected move.");
        playSound("error", soundEnabledRef.current);
      });
    }

    connect();
    return () => {
      mounted = false;
      if (socket) socket.disconnect();
    };
  }, [isLoaded, isSignedIn, gameId, getToken]);

  // Smooth client-side ticking synced to authoritative backend clocks
  useEffect(() => {
    if (!game || game.status !== GAME_STATUS.ACTIVE) {
      lastElapsedTickRef.current = null;
      return;
    }

    lastElapsedTickRef.current = Date.now();
    const activeTurn = game.currentPlayer;

    const timer = setInterval(() => {
      const now = Date.now();
      const prev = lastElapsedTickRef.current ?? now;
      const delta = Math.max(0, Math.min(now - prev, 1000));
      lastElapsedTickRef.current = now;
      setNowMs(now);
      setElapsedByColor((curr) =>
        activeTurn === PLAYERS.WHITE
          ? { ...curr, whiteMs: curr.whiteMs + delta }
          : { ...curr, blackMs: curr.blackMs + delta }
      );
    }, 200);

    return () => clearInterval(timer);
  }, [game]);

  // Subtle low-time urgency tick when under 10s
  useEffect(() => {
    if (!game || game.status !== GAME_STATUS.ACTIVE || !game.clocks || !nowMs) return;
    const activeTurn = game.currentPlayer;
    const baseMs = Number(
      activeTurn === PLAYERS.WHITE ? game.clocks.whiteMs : game.clocks.blackMs
    );
    const remaining = Math.max(0, baseMs - Math.max(0, nowMs - Number(game.clocks.lastTickAt || nowMs)));
    if (remaining > 0 && remaining <= 10_000) {
      const sec = Math.ceil(remaining / 1000);
      const token = `${activeTurn}-${sec}`;
      if (lastUrgentSecRef.current !== token) {
        lastUrgentSecRef.current = token;
        playSound("tick", soundEnabledRef.current);
      }
    }
  }, [game, nowMs]);

  // Open celebration / encouragement popup shortly after online game finishes
  useEffect(() => {
    if (!game || game.status === GAME_STATUS.ACTIVE) {
      resultShownRef.current = false;
      return;
    }
    if (resultShownRef.current) return;
    resultShownRef.current = true;
    const t = setTimeout(() => setShowResultModal(true), 420);
    return () => clearTimeout(t);
  }, [game]);

  const snapshots = useMemo(
    () => replayMoves(game?.moveHistory || []),
    [game]
  );

  const displayGame =
    scrubberStep !== null && snapshots[scrubberStep]
      ? snapshots[scrubberStep]
      : game;

  const isMyTurn = Boolean(
    game &&
      scrubberStep === null &&
      playerColor &&
      game.status === GAME_STATUS.ACTIVE &&
      game.currentPlayer === playerColor
  );

  const liveClocks = useMemo(() => {
    if (!game?.clocks) {
      return { untimed: true, whiteMs: 0, blackMs: 0 };
    }
    const baseWhite = Math.max(0, Number(game.clocks.whiteMs ?? 0));
    const baseBlack = Math.max(0, Number(game.clocks.blackMs ?? 0));
    if (game.status !== GAME_STATUS.ACTIVE || !nowMs) {
      return { untimed: false, whiteMs: baseWhite, blackMs: baseBlack };
    }
    const lastTick = Number(game.clocks.lastTickAt || nowMs);
    const delta = Math.max(0, nowMs - lastTick);
    return {
      untimed: false,
      whiteMs:
        game.currentPlayer === PLAYERS.WHITE
          ? Math.max(0, baseWhite - delta)
          : baseWhite,
      blackMs:
        game.currentPlayer === PLAYERS.BLACK
          ? Math.max(0, baseBlack - delta)
          : baseBlack,
    };
  }, [game, nowMs]);

  const legalMoves = useMemo(() => {
    if (!game || !isMyTurn) return [];
    return getLegalMoves(game);
  }, [game, isMyTurn]);

  const legalTargets = useMemo(() => {
    if (!game || !isMyTurn || game.pendingCapture) return [];
    if (game.phase === PHASES.PLACEMENT) return legalMoves.map((m) => m.position);
    if (selectedPos === null) return [];
    return legalMoves.filter((m) => m.from === selectedPos).map((m) => m.to);
  }, [game, isMyTurn, legalMoves, selectedPos]);

  const captureTargets = useMemo(() => {
    if (!game || !isMyTurn || !game.pendingCapture) return [];
    return getAvailableCaptureTargets(game);
  }, [game, isMyTurn]);

  const protectedPositions = useMemo(() => {
    if (!game || !game.pendingCapture) return [];
    return getProtectedPositions(game);
  }, [game]);

  function emitAction(action) {
    if (!socketRef.current || !socketRef.current.connected) {
      setErrorMsg("Still reconnecting to the match server. Please try again in a moment.");
      return;
    }
    // Never send board state — send ONLY the requested action to the authoritative server
    socketRef.current.emit("game:move", { gameId, action });
  }

  function handleNodeClick(pos) {
    if (!game || !isMyTurn) return;
    setErrorMsg("");

    if (game.pendingCapture) {
      if (!captureTargets.includes(pos)) {
        setErrorMsg(
          protectedPositions.includes(pos)
            ? "Cannot capture a protected mill while other pieces exist."
            : "Select a highlighted opponent piece."
        );
        return;
      }
      emitAction({ type: ACTIONS.CAPTURE, position: pos });
      return;
    }

    if (game.phase === PHASES.PLACEMENT) {
      if (game.board[pos] !== null) return;
      emitAction({ type: ACTIONS.PLACE, position: pos });
      return;
    }

    const occupant = game.board[pos];
    if (occupant === playerColor) {
      const nextSelected = pos === selectedPos ? null : pos;
      setSelectedPos(nextSelected);
      if (nextSelected !== null) playSound("select", soundEnabledRef.current);
      return;
    }
    if (selectedPos !== null && occupant === null && legalTargets.includes(pos)) {
      emitAction({ type: ACTIONS.MOVE, from: selectedPos, to: pos });
    }
  }

  function handleResign() {
    if (!socketRef.current || !game || game.status !== GAME_STATUS.ACTIVE) return;
    socketRef.current.emit("game:resign", { gameId });
  }

  if (!isLoaded) {
    return (
      <AlignItShell title="Online Board" subtitle="Live Match">
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="animate-spin text-[#244634]" size={28} />
        </div>
      </AlignItShell>
    );
  }

  if (!isSignedIn) {
    return (
      <AlignItShell title="Online Board" subtitle="Live Match">
        <section className="mx-auto max-w-xl px-5 py-20 text-center">
          <h1 className="font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold">
            Sign in to join this match
          </h1>
          <p className="mt-2 text-sm text-[#5f5f59]">
            Online multiplayer games require an authenticated Align It account.
          </p>
          <div className="mt-6">
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-lg bg-[#244634] px-6 py-2.5 text-sm font-semibold text-white"
              >
                Sign in
              </button>
            </SignInButton>
          </div>
        </section>
      </AlignItShell>
    );
  }

  if (!game) {
    return (
      <AlignItShell title="Online Board" subtitle="Live Match">
        <div className="mx-auto max-w-2xl px-5 py-20 text-center">
          {errorMsg ? (
            <>
              <h1 className="font-[family-name:var(--font-plus-jakarta)] text-xl font-bold text-[#151515]">
                Could not load match
              </h1>
              <p className="mt-2 text-sm text-[#5f5f59]">{errorMsg}</p>
              <Link
                href="/lobby"
                className="mt-6 inline-block rounded-lg bg-[#244634] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Back to lobby
              </Link>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="animate-spin text-[#244634]" size={28} />
              <p className="text-sm text-[#5f5f59]">Connecting to live match…</p>
            </div>
          )}
        </div>
      </AlignItShell>
    );
  }

  const topColor = flipped ? PLAYERS.WHITE : PLAYERS.BLACK;
  const bottomColor = flipped ? PLAYERS.BLACK : PLAYERS.WHITE;
  const clockActive = game.status === GAME_STATUS.ACTIVE && scrubberStep === null;
  const timeControlLabel = game.timeControl
    ? `${Math.round(game.timeControl / 60)} min`
    : "Untimed";

  const topClockProps = {
    label: topColor === playerColor ? "You" : "Opponent",
    subtitle: topColor,
    color: topColor,
    remainingMs:
      topColor === PLAYERS.WHITE ? liveClocks.whiteMs : liveClocks.blackMs,
    elapsedMs:
      topColor === PLAYERS.WHITE
        ? elapsedByColor.whiteMs
        : elapsedByColor.blackMs,
    untimed: liveClocks.untimed,
    isActive: clockActive && game.currentPlayer === topColor,
    isExpired:
      !liveClocks.untimed &&
      game.resultReason === "timeout" &&
      game.winner !== topColor,
    piecesRemaining: displayGame.piecesRemaining?.[topColor] ?? 0,
    piecesOnBoard: displayGame.piecesOnBoard?.[topColor] ?? 0,
    compact: true,
  };

  const bottomClockProps = {
    label: bottomColor === playerColor ? "You" : "Opponent",
    subtitle: bottomColor,
    color: bottomColor,
    remainingMs:
      bottomColor === PLAYERS.WHITE ? liveClocks.whiteMs : liveClocks.blackMs,
    elapsedMs:
      bottomColor === PLAYERS.WHITE
        ? elapsedByColor.whiteMs
        : elapsedByColor.blackMs,
    untimed: liveClocks.untimed,
    isActive: clockActive && game.currentPlayer === bottomColor,
    isExpired:
      !liveClocks.untimed &&
      game.resultReason === "timeout" &&
      game.winner !== bottomColor,
    piecesRemaining: displayGame.piecesRemaining?.[bottomColor] ?? 0,
    piecesOnBoard: displayGame.piecesOnBoard?.[bottomColor] ?? 0,
    compact: true,
  };

  const moveBannerNode = (
    <LastMoveBanner
      lastMove={displayGame.lastMove}
      isReviewing={scrubberStep !== null}
      playerNameFor={(color) =>
        playerColor
          ? color === playerColor
            ? "You"
            : "Opponent"
          : color === PLAYERS.WHITE
          ? "White"
          : "Black"
      }
    />
  );

  return (
    <AlignItShell title={`Match ${gameId}`} subtitle="Live Match" hideFooter>
      <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-5 lg:px-6 lg:py-3">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_364px] lg:items-start lg:gap-6">
          {/* Left: Full-height spacious Morabaraba Board */}
          <div className="animate-enter mx-auto flex w-full min-w-0 flex-col items-center justify-center gap-2.5 lg:min-h-[calc(100dvh-84px)]">
            <div className="w-full max-w-[min(580px,100%)] lg:hidden">
              <GameClock {...topClockProps} />
            </div>

            <MorabarabaBoard
              board={displayGame.board}
              currentPlayer={displayGame.currentPlayer}
              selectedPos={scrubberStep === null ? selectedPos : null}
              legalTargets={scrubberStep === null ? legalTargets : []}
              captureTargets={scrubberStep === null ? captureTargets : []}
              protectedPositions={scrubberStep === null ? protectedPositions : []}
              highlightedMill={displayGame.lastFormedMill}
              lastMove={displayGame.lastMove}
              interactive={isMyTurn}
              showCoords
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
          </div>

          {/* Right: Match header bar, Clocks, Last move & Move history */}
          <aside className="animate-enter animate-enter-delay-1 min-w-0 space-y-3 lg:max-h-[calc(100dvh-80px)] lg:overflow-y-auto lg:pr-1">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e2e2da] bg-white px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href="/lobby"
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#e2e2da] bg-[#fafaf7] px-2.5 py-1 text-xs font-semibold text-[#151515] hover:border-[#c9a24b]"
                >
                  <ArrowLeft size={13} />
                  Lobby
                </Link>
                <p className="truncate text-xs text-[#5f5f59]">
                  {socketReady ? "Live" : "Reconnecting…"}
                  <span className="mx-1 text-[#c5c5bc]" aria-hidden="true">·</span>
                  {connectedPlayers} in room
                  <span className="mx-1 text-[#c5c5bc]" aria-hidden="true">·</span>
                  <span className="font-semibold capitalize text-[#151515]">{playerColor || "spectator"}</span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label="Flip board"
                  className="rounded-lg border border-[#e2e2da] bg-white p-1.5 text-[#5f5f59] hover:text-[#151515]"
                >
                  <RefreshCw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  aria-label="Toggle sound"
                  className="rounded-lg border border-[#e2e2da] bg-white p-1.5 text-[#5f5f59] hover:text-[#151515]"
                >
                  {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
                <button
                  type="button"
                  onClick={handleResign}
                  disabled={game.status !== GAME_STATUS.ACTIVE}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e2e2da] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#151515] disabled:opacity-40"
                >
                  <Flag size={13} />
                  Resign
                </button>
              </div>
            </div>

            <div className="hidden space-y-2 lg:block">
              <GameClock {...topClockProps} />
              <GameClock {...bottomClockProps} />
              {moveBannerNode}
            </div>

            <div className="rounded-2xl border border-[#e2e2da] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#9e761e]">
                  {game.status === GAME_STATUS.ACTIVE
                    ? game.pendingCapture
                      ? "Capture required"
                      : canPlayerFly(game, game.currentPlayer)
                      ? "Flying phase"
                      : `${game.phase} phase`
                    : "Match ended"}
                </p>
                <span className="inline-flex items-center gap-1 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                  <Clock size={12} />
                  {timeControlLabel}
                </span>
              </div>
              <h2 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold">
                {game.status === GAME_STATUS.ACTIVE
                  ? isMyTurn
                    ? "Your turn"
                    : "Opponent's turn"
                  : game.status === GAME_STATUS.DRAW
                  ? "Game drawn"
                  : `${game.winner} wins`}
              </h2>
              {errorMsg && (
                <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                  {errorMsg}
                </p>
              )}
              {game.status !== GAME_STATUS.ACTIVE && (
                <div className="mt-3 space-y-2 border-t border-[#eeeee7] pt-3">
                  {game.resultReason && (
                    <p className="text-xs text-[#5f5f59]">
                      Reason: {game.resultReason}
                    </p>
                  )}
                  {game.ratingChanges?.[playerColor] && (
                    <p className="font-[family-name:var(--font-jetbrains-mono)] text-xs font-semibold tabular-nums text-[#244634]">
                      Rating: {game.ratingChanges[playerColor].previousRating} →{" "}
                      {game.ratingChanges[playerColor].newRating} (
                      {game.ratingChanges[playerColor].change >= 0
                        ? `+${game.ratingChanges[playerColor].change}`
                        : game.ratingChanges[playerColor].change}
                      )
                    </p>
                  )}
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResultModal(true)}
                      className="w-full rounded-lg border border-[#c9a24b] bg-[#fff8e6] px-4 py-2 text-xs font-semibold text-[#5c3e06] hover:bg-[#ffefc2]"
                    >
                      Show summary
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReplay(true)}
                      className="w-full rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c3829]"
                    >
                      Review replay
                    </button>
                  </div>
                </div>
              )}
            </div>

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
              <div className="max-h-60 space-y-1 overflow-y-auto">
                {(game.moveHistory || []).length === 0 ? (
                  <p className="text-xs text-[#5f5f59]">Waiting for first move.</p>
                ) : (
                  game.moveHistory.map((m, idx) => (
                    <button
                      key={`${idx}-${m.type}`}
                      type="button"
                      onClick={() => setScrubberStep(idx + 1)}
                      className={`flex w-full justify-between rounded px-2 py-1 text-xs font-[family-name:var(--font-jetbrains-mono)] tabular-nums transition-colors ${
                        scrubberStep === idx + 1
                          ? "bg-[#244634] font-semibold text-white"
                          : "text-[#151515] hover:bg-[#f4f4ee]"
                      }`}
                    >
                      <span
                        className={
                          scrubberStep === idx + 1
                            ? "text-white/75"
                            : "text-[#5f5f59]"
                        }
                      >
                        {idx + 1}. {m.player === "white" ? "W" : "B"}
                      </span>
                      <span>{formatMoveNotation(m)}</span>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Dedicated ad slot below move history — never over the board */}
            <div className="pt-1">
              <AdSlot placement="gameplaySidebar" />
            </div>
          </aside>
        </div>
      </div>

      {showResultModal && game.status !== GAME_STATUS.ACTIVE && (
        <GameResultModal
          outcome={
            game.status === GAME_STATUS.DRAW
              ? "draw"
              : playerColor && game.winner === playerColor
              ? "win"
              : playerColor
              ? "loss"
              : "local-win"
          }
          winnerLabel={game.winner === PLAYERS.WHITE ? "White" : "Black"}
          opponentLabel="your opponent"
          reason={game.resultReason || ""}
          movesCount={(game.moveHistory || []).length}
          millsCount={(game.moveHistory || []).filter(
            (m) =>
              m.formedMill &&
              (playerColor ? m.player === playerColor : m.player === game.winner)
          ).length}
          ratingChange={playerColor ? game.ratingChanges?.[playerColor] || null : null}
          onReviewReplay={
            (game.moveHistory || []).length > 0
              ? () => {
                  setShowResultModal(false);
                  setShowReplay(true);
                }
              : undefined
          }
          onClose={() => setShowResultModal(false)}
        />
      )}

      {showReplay && (
        <ReplayModal game={game} onClose={() => setShowReplay(false)} />
      )}
    </AlignItShell>
  );
}
