"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Gamepad2,
  Loader2,
  Search,
  Swords,
  Users,
  X,
} from "lucide-react";
import { SignInButton, SignUpButton, useAuth, useUser } from "../lib/auth";
import {
  acceptChallenge,
  cancelChallenge,
  createChallenge,
  declineChallenge,
  deleteNotification,
  getLobby,
  getNotifications,
  joinMatchmaking,
  leaveMatchmaking,
  markNotificationRead,
  markNotificationsRead,
  searchPlayers,
} from "../lib/api";
import { createSocket } from "../lib/socket";
import AlignItShell from "./AlignItShell";
import AdSlot from "./AdSlot";

export default function LobbyClient() {
  const router = useRouter();
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();

  const [lobby, setLobby] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [socketError, setSocketError] = useState("");
  const [onlinePlayers, setOnlinePlayers] = useState([]);
  const [totalOnline, setTotalOnline] = useState(1);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState(null);
  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState([]);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [colorPreference, setColorPreference] = useState("random");
  const [timeControl, setTimeControl] = useState(300);
  const [busy, setBusy] = useState(false);

  const loadLobby = useCallback(async () => {
    try {
      setError("");
      const [lobbyRes, notifRes] = await Promise.all([
        getLobby(getToken),
        getNotifications(getToken).catch(() => ({ data: { notifications: [] } })),
      ]);
      setLobby(lobbyRes.data);
      if (Array.isArray(lobbyRes.data?.onlinePlayers)) {
        setOnlinePlayers(lobbyRes.data.onlinePlayers);
      }
      if (typeof lobbyRes.data?.totalOnline === "number") {
        setTotalOnline(lobbyRes.data.totalOnline);
      }
      setNotifications(notifRes.data?.notifications || []);
    } catch (err) {
      setError(err.message || "Unable to load lobby.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      loadLobby();
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const target = params.get("challenge");
        if (target && target.trim().length >= 2) {
          setActivePanel("challenge");
          setSearch(target);
          try {
            const res = await searchPlayers(getToken, target);
            const list = res?.data?.players || [];
            if (active) {
              setPlayers(list);
              const exact = list.find(
                (p) => String(p.username || "").toLowerCase() === target.toLowerCase()
              );
              if (exact) setSelectedPlayer(exact);
            }
          } catch {
            // ignore search error on deep link
          }
        }
      }
    });
    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, loadLobby, getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let mounted = true;
    let socket;

    async function connect() {
      try {
        socket = await createSocket(getToken);
        if (!mounted) {
          socket.disconnect();
          return;
        }
        socket.on("connect", () => {
          setSocketConnected(true);
          setSocketError("");
          socket.emit("lobby:refresh");
        });
        socket.on("disconnect", () => setSocketConnected(false));
        socket.on("connect_error", (err) => {
          setSocketConnected(false);
          setSocketError(err?.message || "Real-time connection unavailable.");
        });
        socket.on("lobby:state", (data) => {
          setLobby(data);
          if (Array.isArray(data?.onlinePlayers)) {
            setOnlinePlayers(data.onlinePlayers);
          }
          if (typeof data?.totalOnline === "number") {
            setTotalOnline(data.totalOnline);
          }
        });
        socket.on("lobby:online-users", (payload) => {
          if (Array.isArray(payload?.onlinePlayers)) {
            setOnlinePlayers(payload.onlinePlayers);
          }
          if (typeof payload?.totalOnline === "number") {
            setTotalOnline(payload.totalOnline);
          }
        });
        socket.on("lobby:connected", (payload) => {
          if (typeof payload?.totalOnline === "number") {
            setTotalOnline(payload.totalOnline);
          }
          socket.emit("lobby:refresh");
        });
        socket.on("lobby:challenge", () => loadLobby());
        socket.on("lobby:challenge:updated", () => loadLobby());
        socket.on("lobby:challenge:accepted", (payload) => {
          loadLobby();
          if (payload?.game?.gameId) {
            router.push(`/game/${payload.game.gameId}`);
          }
        });
        socket.on("lobby:match-found", (payload) => {
          loadLobby();
          if (payload?.game?.gameId) {
            router.push(`/game/${payload.game.gameId}`);
          }
        });
      } catch (err) {
        setSocketConnected(false);
        setSocketError(err?.message || "Real-time connection unavailable.");
      }
    }

    connect();
    return () => {
      mounted = false;
      if (socket) socket.disconnect();
    };
  }, [isLoaded, isSignedIn, getToken, loadLobby, router]);

  async function handleSearch(value) {
    setSearch(value);
    if (value.trim().length < 2) {
      setPlayers([]);
      return;
    }
    try {
      const response = await searchPlayers(getToken, value);
      setPlayers(response.data?.players || []);
    } catch {
      setPlayers([]);
    }
  }

  async function handleChallenge() {
    if (!selectedPlayer?.username) return;
    try {
      setBusy(true);
      setError("");
      await createChallenge(getToken, {
        opponentUsername: selectedPlayer.username,
        colorPreference,
        timeControlSeconds: timeControl,
      });
      await loadLobby();
      setSelectedPlayer(null);
      setSearch("");
      setPlayers([]);
      setActivePanel(null);
    } catch (err) {
      setError(err.message || "Unable to send challenge.");
    } finally {
      setBusy(false);
    }
  }

  function openChallengeForPlayer(player) {
    setSelectedPlayer(player);
    setSearch(player.username || "");
    setPlayers([player]);
    setActivePanel("challenge");
  }

  async function handleAccept(challengeId) {
    try {
      setBusy(true);
      const response = await acceptChallenge(getToken, challengeId);
      const game = response.data?.game;
      if (game?.gameId) {
        router.push(`/game/${game.gameId}`);
        return;
      }
      await loadLobby();
    } catch (err) {
      setError(err.message || "Unable to accept challenge.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDecline(challengeId) {
    try {
      setBusy(true);
      await declineChallenge(getToken, challengeId);
      await loadLobby();
    } catch (err) {
      setError(err.message || "Unable to decline challenge.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(challengeId) {
    try {
      setBusy(true);
      await cancelChallenge(getToken, challengeId);
      await loadLobby();
    } catch (err) {
      setError(err.message || "Unable to cancel challenge.");
    } finally {
      setBusy(false);
    }
  }

  async function startQuickPlay() {
    try {
      setBusy(true);
      setError("");
      const response = await joinMatchmaking(getToken, {
        timeControlSeconds: timeControl,
        colorPreference: "random",
      });
      const game = response.data?.match?.game;
      if (game?.gameId) {
        router.push(`/game/${game.gameId}`);
        return;
      }
      setActivePanel("matchmaking");
      await loadLobby();
    } catch (err) {
      setError(err.message || "Unable to join matchmaking.");
    } finally {
      setBusy(false);
    }
  }

  async function stopQuickPlay() {
    try {
      setBusy(true);
      await leaveMatchmaking(getToken);
      setActivePanel(null);
      await loadLobby();
    } catch (err) {
      setError(err.message || "Unable to stop matchmaking.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReadNotifications() {
    try {
      const res = await markNotificationsRead(getToken);
      setNotifications(res.data?.notifications || []);
    } catch {
      // ignore
    }
  }

  async function handleReadSingleNotification(id) {
    try {
      await markNotificationRead(getToken, id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch {
      // ignore
    }
  }

  async function handleDeleteNotification(id) {
    try {
      await deleteNotification(getToken, id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // ignore
    }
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

  // Signed-out gate — clearly separates account-required online play from instant guest AI play
  if (!isSignedIn) {
    return (
      <AlignItShell>
        <section className="mx-auto max-w-2xl px-5 py-16 text-center lg:py-24">
          <p className="text-xs font-semibold text-[#9e761e]">
            Account required for online multiplayer
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-3xl font-bold tracking-tight text-[#151515] sm:text-4xl [text-wrap:balance]">
            Sign in to enter the competitive lobby.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#5f5f59]">
            Online matches, ratings, challenges, matchmaking, and match history
            are tied to your Align It account. Want to practise right now? You
            can play the computer anytime without signing up.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-lg bg-[#244634] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1b3628]"
              >
                Sign in
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button
                type="button"
                className="rounded-lg border border-[#d6d6cd] bg-white px-6 py-3 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7]"
              >
                Create account
              </button>
            </SignUpButton>
          </div>
          <div className="mt-8 border-t border-[#e2e2da] pt-6">
            <Link
              href="/play"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#244634] hover:underline"
            >
              Play against the computer without an account
              <ArrowRight size={15} />
            </Link>
          </div>
        </section>
      </AlignItShell>
    );
  }

  if (loading && !lobby) {
    return (
      <AlignItShell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="animate-spin text-[#244634]" size={28} />
        </div>
      </AlignItShell>
    );
  }

  const rating = lobby?.user?.rating || 1200;
  const incoming = lobby?.incomingChallenges || [];
  const outgoing = lobby?.outgoingChallenges || [];
  const activeGames = lobby?.activeGames || [];
  const isSearching = Boolean(lobby?.queue);
  const unreadCount = notifications.filter((n) => !n.read).length;
  const displayName =
    lobby?.user?.display_name || user?.firstName || user?.username || "Player";

  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {error && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span className="min-w-0">{error}</span>
            <button type="button" onClick={() => setError("")} aria-label="Dismiss error" className="shrink-0">
              <X size={16} />
            </button>
          </div>
        )}

        {/* Welcome header */}
        <section className="animate-enter mb-6 rounded-2xl bg-[#244634] p-5 text-white sm:mb-7 sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-medium text-[#e9c878]">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    socketConnected
                      ? "bg-[#6ee7b7] animate-pulse"
                      : socketError
                      ? "bg-red-400"
                      : "bg-[#e9c878]"
                  }`}
                />
                {socketConnected
                  ? `Live multiplayer connected · ${totalOnline} player${totalOnline === 1 ? "" : "s"} online`
                  : socketError
                  ? `Connection issue: ${socketError}`
                  : "Connecting to match server…"}
              </p>
              <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight sm:text-3xl">
                {displayName}
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">
                Start quick matchmaking, challenge another player, or resume an
                active match. All online moves and clocks are validated on the server.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="text-xs text-white/60">Rating</p>
                <p className="font-[family-name:var(--font-jetbrains-mono)] text-xl font-bold tabular-nums sm:text-2xl">
                  {rating}
                </p>
              </div>
              <label className="block">
                <span className="sr-only">Quick Play time control</span>
                <select
                  value={timeControl}
                  onChange={(e) => setTimeControl(Number(e.target.value))}
                  className="rounded-lg bg-white/10 px-3 py-2.5 text-sm font-medium text-white outline-none hover:bg-white/15 focus:ring-2 focus:ring-[#e9c878]"
                >
                  <option value={60} className="text-[#151515]">1 min</option>
                  <option value={180} className="text-[#151515]">3 min</option>
                  <option value={300} className="text-[#151515]">5 min</option>
                  <option value={600} className="text-[#151515]">10 min</option>
                  <option value={900} className="text-[#151515]">15 min</option>
                  <option value={1800} className="text-[#151515]">30 min</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  setActivePanel(activePanel === "notifications" ? null : "notifications")
                }
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/20"
              >
                <Bell size={16} />
                <span>Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Notifications panel */}
        {activePanel === "notifications" && (
          <section className="mb-8 rounded-2xl border border-[#e2e2da] bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold">
                Notifications
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleReadNotifications}
                  className="text-xs font-semibold text-[#244634] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="divide-y divide-[#efefea]">
              {notifications.length === 0 ? (
                <p className="py-2 text-sm text-[#5f5f59]">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#151515]">
                        {n.link ? (
                          <Link
                            href={n.link}
                            onClick={() => !n.read && handleReadSingleNotification(n.id)}
                            className="hover:text-[#244634] hover:underline"
                          >
                            {n.title}
                          </Link>
                        ) : (
                          n.title
                        )}
                        {!n.read && (
                          <span className="ml-2 text-xs font-medium text-[#9e761e]">
                            New
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5f5f59]">{n.body}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleReadSingleNotification(n.id)}
                          className="text-xs font-medium text-[#244634] hover:underline"
                        >
                          Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteNotification(n.id)}
                        aria-label="Dismiss notification"
                        className="rounded p-1 text-[#73736b] hover:bg-[#f5f5f0] hover:text-[#151515]"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* Primary actions */}
        <section className="mb-8 grid gap-4 md:grid-cols-3">
          <ActionCard
            icon={Swords}
            title="Quick Play"
            text="Find a rated opponent near your rating automatically."
            onClick={startQuickPlay}
            loading={busy && activePanel === "matchmaking"}
          />
          <ActionCard
            icon={Users}
            title="Challenge Player"
            text="Search members by username and send a match invite."
            onClick={() => setActivePanel("challenge")}
          />
          <ActionCard
            icon={Gamepad2}
            title="Practice vs AI"
            text="Warm up against six Minimax difficulty levels."
            href="/play"
          />
        </section>

        {isSearching && (
          <section className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-[#c9a24b] bg-white p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-[#9e761e]">Matchmaking</p>
              <h2 className="mt-0.5 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold">
                Searching for an opponent…
              </h2>
              <p className="mt-1 text-sm text-[#5f5f59]">
                Time control {timeControl / 60} min · matching near rating {rating}
              </p>
            </div>
            <button
              type="button"
              onClick={stopQuickPlay}
              disabled={busy}
              className="rounded-lg border border-[#e2e2da] px-5 py-2.5 text-sm font-semibold hover:bg-[#f5f5f0]"
            >
              Cancel search
            </button>
          </section>
        )}

        {incoming.length > 0 && (
          <section className="mb-8">
            <SectionTitle title="Incoming challenges" count={incoming.length} />
            <div className="grid gap-3">
              {incoming.map((challenge) => (
                <ChallengeCard
                  key={challenge.id}
                  challenge={challenge}
                  incoming
                  busy={busy}
                  onAccept={() => handleAccept(challenge.id)}
                  onDecline={() => handleDecline(challenge.id)}
                />
              ))}
            </div>
          </section>
        )}

        {outgoing.length > 0 && (
          <section className="mb-8">
            <SectionTitle title="Sent challenges" count={outgoing.length} />
            <div className="grid gap-3">
              {outgoing.map((challenge) => (
                <ChallengeCard
                  key={challenge.id}
                  challenge={challenge}
                  busy={busy}
                  onCancel={() => handleCancel(challenge.id)}
                />
              ))}
            </div>
          </section>
        )}

        <section className="mb-8">
          <SectionTitle title="Players online now" count={onlinePlayers.length} />
          {onlinePlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d4d4ca] bg-white/60 px-6 py-8 text-center">
              <p className="font-semibold text-[#151515]">
                No other players are in the lobby right now
              </p>
              <p className="mt-1 text-sm text-[#5f5f59]">
                Share your Align It link with a friend to play live, or search any member to send a challenge.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {onlinePlayers.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#e2e2da] bg-white p-4"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#151515]">
                      {player.display_name || player.username}
                    </p>
                    <p className="truncate text-xs text-[#5f5f59]">
                      @{player.username} · Rating {player.rating || 1200}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openChallengeForPlayer(player)}
                    className="shrink-0 rounded-lg bg-[#244634] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                  >
                    Challenge
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionTitle title="Active games" count={activeGames.length} />
          {activeGames.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d4d4ca] bg-white/60 px-6 py-10 text-center">
              <p className="font-semibold text-[#151515]">No active matches</p>
              <p className="mt-1 text-sm text-[#5f5f59]">
                Challenge a player or start Quick Play to begin a live game.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {activeGames.map((game) => (
                <Link
                  key={game.public_id}
                  href={`/game/${game.public_id}`}
                  className="group flex flex-col justify-between gap-4 rounded-xl border border-[#e2e2da] bg-white p-5 transition-colors hover:border-[#c9a24b] sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-[#151515]">
                      vs {game.opponent_display_name || game.opponent_username}
                    </p>
                    <p className="mt-1 text-xs text-[#5f5f59]">
                      Rating {game.opponent_rating || 1200} · Playing {game.my_color} · {game.status}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#244634]">
                    Open board
                    <ArrowRight size={15} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {activePanel === "challenge" && (
          <ChallengePanel
            search={search}
            players={players}
            selectedPlayer={selectedPlayer}
            colorPreference={colorPreference}
            timeControl={timeControl}
            busy={busy}
            onSearch={handleSearch}
            onSelect={setSelectedPlayer}
            onColorChange={setColorPreference}
            onTimeChange={setTimeControl}
            onChallenge={handleChallenge}
            onClose={() => setActivePanel(null)}
          />
        )}

        <div className="mt-10 border-t border-[#e2e2da] pt-6">
          <AdSlot placement="lobby" />
        </div>
      </div>
    </AlignItShell>
  );
}

function ActionCard({ icon: Icon, title, text, onClick, href, loading }) {
  const inner = (
    <>
      <div className="mb-5 flex items-center justify-between text-[#244634]">
        {loading ? <Loader2 size={20} className="animate-spin" /> : <Icon size={20} />}
        <ArrowRight size={16} className="text-[#8a8a82] transition-transform group-hover:translate-x-1 group-hover:text-[#244634]" />
      </div>
      <h3 className="font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
        {title}
      </h3>
      <p className="mt-1 text-sm leading-5 text-[#5f5f59]">{text}</p>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="card-interactive group rounded-2xl border border-[#e2e2da] bg-white p-6"
      >
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="card-interactive group rounded-2xl border border-[#e2e2da] bg-white p-6 text-left disabled:opacity-60"
    >
      {inner}
    </button>
  );
}

function SectionTitle({ title, count }) {
  return (
    <div className="mb-3 flex items-baseline gap-2.5">
      <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
        {title}
      </h2>
      <span className="font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
        {count}
      </span>
    </div>
  );
}

function ChallengeCard({ challenge, incoming, busy, onAccept, onDecline, onCancel }) {
  const name = challenge.display_name || challenge.username;
  return (
    <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#e2e2da] bg-white p-5 sm:flex-row sm:items-center">
      <div>
        <p className="font-semibold text-[#151515]">{name}</p>
        <p className="mt-1 text-xs text-[#5f5f59]">
          Rating {challenge.rating || 1200} · {challenge.color_preference} ·{" "}
          {challenge.time_control_seconds
            ? `${challenge.time_control_seconds / 60} min`
            : "Unlimited"}
        </p>
      </div>
      <div className="flex gap-2">
        {incoming ? (
          <>
            <button
              type="button"
              onClick={onAccept}
              disabled={busy}
              className="rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={onDecline}
              disabled={busy}
              className="rounded-lg border border-[#e2e2da] px-4 py-2 text-xs font-semibold text-[#151515]"
            >
              Decline
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-[#e2e2da] px-4 py-2 text-xs font-semibold text-[#151515]"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function ChallengePanel({
  search,
  players,
  selectedPlayer,
  colorPreference,
  timeControl,
  busy,
  onSearch,
  onSelect,
  onColorChange,
  onTimeChange,
  onChallenge,
  onClose,
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-5">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[#f5f5f0] p-6 sm:rounded-2xl sm:p-7">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#9e761e]">New challenge</p>
            <h2 className="font-[family-name:var(--font-plus-jakarta)] text-xl font-bold text-[#151515]">
              Find an opponent
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 hover:bg-[#e9e9e2]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5f5f59]"
          />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Try typing 'thabo', 'kagiso', or 'naledi'..."
            className="w-full rounded-xl border border-[#d6d6cd] bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-[#244634]"
          />
        </div>

        <div className="mt-3 space-y-2">
          {players.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() => onSelect(player)}
              className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                selectedPlayer?.id === player.id
                  ? "border-[#244634] bg-[#edf3ef]"
                  : "border-[#e2e2da] bg-white hover:border-[#c9a24b]"
              }`}
            >
              <div>
                <p className="text-sm font-semibold text-[#151515]">
                  {player.display_name || player.username}
                </p>
                <p className="mt-0.5 text-xs text-[#5f5f59]">
                  @{player.username} · Rating {player.rating || 1200}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#244634]">
                {selectedPlayer?.id === player.id ? "Selected" : "Select"}
              </span>
            </button>
          ))}
        </div>

        {selectedPlayer && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5f5f59]">
                Your color
              </span>
              <select
                value={colorPreference}
                onChange={(event) => onColorChange(event.target.value)}
                className="w-full rounded-lg border border-[#d6d6cd] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#244634]"
              >
                <option value="random">Random</option>
                <option value="white">White</option>
                <option value="black">Black</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#5f5f59]">
                Time control
              </span>
              <select
                value={timeControl}
                onChange={(event) => onTimeChange(Number(event.target.value))}
                className="w-full rounded-lg border border-[#d6d6cd] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#244634]"
              >
                <option value={60}>1 minute</option>
                <option value={180}>3 minutes</option>
                <option value={300}>5 minutes</option>
                <option value={600}>10 minutes</option>
                <option value={900}>15 minutes</option>
                <option value={1800}>30 minutes</option>
              </select>
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={onChallenge}
          disabled={!selectedPlayer || busy}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#244634] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1b3628] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          Send challenge
        </button>
      </div>
    </div>
  );
}