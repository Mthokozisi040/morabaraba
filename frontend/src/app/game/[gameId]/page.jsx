"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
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
import { createSocket } from "../../../lib/socket";
import { playSound } from "../../../lib/sound";
import AlignItShell from "../../../components/AlignItShell";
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
  const [scrubberStep, setScrubberStep] = useState(null);
  const socketRef = useRef(null);
  const soundEnabledRef = useRef(true);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !gameId) return;
    let mounted = true;
    let socket;

    async function connect() {
      socket = await createSocket(getToken);
      if (!mounted) {
        socket.disconnect();
        return;
      }
      socketRef.current = socket;

      socket.on("connect", () => {
        setSocketReady(true);
        socket.emit("game:join", { gameId });
      });

      socket.on("disconnect", () => {
        setSocketReady(false);
      });

      socket.on("game:state", (payload) => {
        if (payload?.game) {
          setGame(payload.game);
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
          playSound("win", soundEnabledRef.current);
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
    if (!socketRef.current) return;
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
      setSelectedPos(pos === selectedPos ? null : pos);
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
      <AlignItShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="animate-spin text-[#244634]" size={28} />
        </div>
      </AlignItShell>
    );
  }

  if (!isSignedIn) {
    return (
      <AlignItShell>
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
      <AlignItShell>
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

  return (
    <AlignItShell>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-8 lg:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e2da] pb-4 sm:mb-6 sm:gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:gap-4">
            <Link
              href="/lobby"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-[#5f5f59] hover:text-[#151515]"
            >
              <ArrowLeft size={16} />
              Lobby
            </Link>
            <div className="min-w-0">
              <h1 className="truncate font-[family-name:var(--font-plus-jakarta)] text-lg font-bold sm:text-xl">
                Online Match {gameId}
              </h1>
              <p className="text-xs text-[#5f5f59]">
                {socketReady ? "Real-time connected" : "Reconnecting…"} ·{" "}
                {connectedPlayers} player{connectedPlayers === 1 ? "" : "s"} in room · Playing as{" "}
                <span className="capitalize font-semibold">{playerColor}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              aria-label="Flip board"
              className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#5f5f59] hover:text-[#151515]"
            >
              <RefreshCw size={15} />
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label="Toggle sound"
              className="rounded-lg border border-[#e2e2da] bg-white p-2 text-[#5f5f59] hover:text-[#151515]"
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              type="button"
              onClick={handleResign}
              disabled={game.status !== GAME_STATUS.ACTIVE}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e2da] bg-white px-3 py-2 text-xs font-semibold text-[#151515] disabled:opacity-40"
            >
              <Flag size={14} />
              Resign
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
          <div className="min-w-0">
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
              onNodeClick={handleNodeClick}
            />
          </div>

          <aside className="min-w-0 space-y-4">
            <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <p className="text-xs font-semibold text-[#9e761e]">
                {game.status === GAME_STATUS.ACTIVE
                  ? game.pendingCapture
                    ? "Capture required"
                    : canPlayerFly(game, game.currentPlayer)
                    ? "Flying phase"
                    : `${game.phase} phase`
                  : "Match ended"}
              </p>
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
                  <button
                    type="button"
                    onClick={() => setShowReplay(true)}
                    className="w-full rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1c3829]"
                  >
                    Review replay
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e2e2da] bg-white p-5">
              <h3 className="mb-3 text-xs font-semibold text-[#5f5f59]">
                Pieces count
              </h3>
              <div className="space-y-2 text-xs font-[family-name:var(--font-jetbrains-mono)] tabular-nums">
                <div className="flex justify-between">
                  <span>White</span>
                  <span>
                    Hand {displayGame.piecesRemaining?.white ?? 0} · Board{" "}
                    {displayGame.piecesOnBoard?.white ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Black</span>
                  <span>
                    Hand {displayGame.piecesRemaining?.black ?? 0} · Board{" "}
                    {displayGame.piecesOnBoard?.black ?? 0}
                  </span>
                </div>
              </div>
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
                          : "text-[#151515] hover:bg-[#f5f5f0]"
                      }`}
                    >
                      <span className={scrubberStep === idx + 1 ? "text-white/75" : "text-[#5f5f59]"}>
                        {idx + 1}. {m.player === "white" ? "W" : "B"}
                      </span>
                      <span>{formatMoveNotation(m)}</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {showReplay && (
        <ReplayModal game={game} onClose={() => setShowReplay(false)} />
      )}
    </AlignItShell>
  );
}
