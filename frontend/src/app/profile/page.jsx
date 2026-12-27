"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Award, CheckCircle2, PlayCircle, Save, Shield, User } from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import ReplayModal from "../../components/ReplayModal";
import { useAuth, SignInButton } from "../../lib/auth";
import {
  getMyProfile,
  updateMyProfile,
  getLobby,
  getMatchHistory,
  getAchievements,
} from "../../lib/api";
import { loadGuestStats, loadSolvedPuzzles } from "../../lib/guestStore";

export default function ProfilePage() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const [profile, setProfile] = useState(null);
  const [onlineHistory, setOnlineHistory] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [guestStats, setGuestStats] = useState({ wins: 0, losses: 0, draws: 0, millsFormed: 0, diagonalMills: 0, history: [] });
  const [solvedCount, setSolvedCount] = useState(0);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [replayGame, setReplayGame] = useState(null);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      let userData = null;
      try {
        const profRes = await getMyProfile(getToken);
        userData = profRes?.data?.user || null;
      } catch (err) {
        if (err.code === "PROFILE_NOT_FOUND" || err.status === 404) {
          // Ensure account exists via lobby auto-sync, then reload profile
          await getLobby(getToken);
          const profRes = await getMyProfile(getToken);
          userData = profRes?.data?.user || null;
        } else {
          throw err;
        }
      }

      const [histRes, achRes] = await Promise.all([
        getMatchHistory(getToken).catch(() => ({ data: { games: [] } })),
        getAchievements(getToken).catch(() => ({ data: { achievements: [] } })),
      ]);

      setProfile(userData);
      setDisplayName(userData?.display_name || "");
      setUsername(userData?.username || "");
      setCountry(userData?.country || "");
      setBio(userData?.bio || "");
      setOnlineHistory(histRes?.data?.games || []);
      setAchievements(achRes?.data?.achievements || []);
    } catch (err) {
      setError(err.message || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    Promise.resolve().then(() => {
      setGuestStats(loadGuestStats());
      setSolvedCount(loadSolvedPuzzles().length);
      if (isSignedIn) {
        loadProfileData();
      }
    });
  }, [isSignedIn, loadProfileData]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        displayName: displayName.trim(),
        username: username.trim(),
        country: country.trim(),
        bio: bio.trim(),
      };
      const res = await updateMyProfile(getToken, payload);
      const updated = res?.data?.user;
      if (updated) {
        setProfile((prev) => ({ ...(prev || {}), ...updated }));
        setDisplayName(updated.display_name || "");
        setUsername(updated.username || "");
        setCountry(updated.country || "");
        setBio(updated.bio || "");
      }
      setNotice("Profile updated.");
    } catch (err) {
      setError(err.message || "Unable to save profile changes.");
    } finally {
      setSaving(false);
    }
  }

  function isAchievementUnlocked(ach) {
    if (ach?.unlocked) return true;
    const id = ach?.id;
    if (id === "first-mill") return (guestStats.millsFormed || 0) >= 1;
    if (id === "diagonal-strike") return (guestStats.diagonalMills || 0) >= 1;
    if (id === "puzzle-solver") return solvedCount >= 3;
    if (id === "beat-hard") {
      return (guestStats.history || []).some(
        (g) =>
          g.outcome === "win" &&
          ["hard", "expert", "master"].includes(String(g.difficulty).toLowerCase())
      );
    }
    if (id === "ten-games") {
      return (guestStats.history || []).length + onlineHistory.length >= 10;
    }
    return false;
  }

  if (!isLoaded) {
    return (
      <AlignItShell>
        <div className="mx-auto max-w-4xl px-5 py-16 text-sm text-[#5f5f59]">
          Loading account...
        </div>
      </AlignItShell>
    );
  }

  if (!isSignedIn) {
    return (
      <AlignItShell>
        <div className="mx-auto max-w-2xl px-5 py-16 text-center">
          <User size={32} className="mx-auto text-[#244634]" />
          <h1 className="mt-4 font-[family-name:var(--font-plus-jakarta)] text-3xl font-bold text-[#151515]">
            Your Align It profile
          </h1>
          <p className="mt-3 text-base text-[#5f5f59]">
            Sign in to save your online rating, edit your player identity, track achievements, and review full match replays. You can still play the computer without an account.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-lg bg-[#244634] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1c3829]"
              >
                Sign in or create account
              </button>
            </SignInButton>
            <Link
              href="/play"
              className="rounded-lg border border-[#d6d6cd] bg-white px-6 py-3 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7]"
            >
              Play computer as guest
            </Link>
          </div>
        </div>
      </AlignItShell>
    );
  }

  const combinedReplays = [
    ...onlineHistory.map((g) => {
      const oppLabel = g.opponent?.display_name || g.opponent?.username || g.publicId;
      const ratingDelta = g.ratingChange
        ? ` · ${g.ratingChange.change >= 0 ? "+" : ""}${g.ratingChange.change} Elo`
        : "";
      return {
        id: g.publicId,
        label: `vs ${oppLabel}${g.outcome ? ` · ${g.outcome}` : ""}`,
        sub: `${g.gameType || "online"}${g.resultReason ? ` · ${g.resultReason}` : ""} · ${g.moveHistory?.length || g.moveNumber || 0} moves${ratingDelta}`,
        date: g.createdAt,
        raw: g,
      };
    }),
    ...(guestStats.history || []).map((g) => ({
      id: g.id,
      label: `vs Computer (${g.difficulty}) · ${g.outcome}`,
      sub: `${g.resultReason || "Completed"} · ${g.moveHistory?.length || g.moves || 0} moves`,
      date: g.date,
      raw: g,
    })),
  ];

  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="animate-enter border-b border-[#e2e2da] pb-5">
          <p className="text-xs font-semibold text-[#9e761e]">
            Account & stats
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
            {profile?.display_name || profile?.username || "Player profile"}
          </h1>
          <p className="mt-1 text-sm text-[#5f5f59]">
            @{profile?.username || "player"}
            {profile?.country ? (
              <>
                <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                {profile.country}
              </>
            ) : null}
          </p>
        </div>

        {/* Stat Strip */}
        <section className="animate-enter animate-enter-delay-1 mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Online Elo rating</p>
            <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#244634]">
              {profile?.rating ?? 1200}
            </p>
          </div>
          <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Online record (W / L / D)</p>
            <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#151515]">
              {profile?.wins ?? 0} / {profile?.losses ?? 0} / {profile?.draws ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Guest AI wins</p>
            <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#151515]">
              {guestStats.wins ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
            <p className="text-xs font-medium text-[#5f5f59]">Puzzles solved</p>
            <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#151515]">
              {solvedCount}
            </p>
          </div>
        </section>

        {error && (
          <p className="mt-6 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-6 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">
            {notice}
          </p>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:gap-8">
          {/* Edit profile form */}
          <section className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-5 sm:p-6">
            <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
              Edit profile
            </h2>
            <p className="mt-1 text-xs text-[#5f5f59]">
              Changes appear on the lobby, challenges, and leaderboards.
            </p>

            {loading ? (
              <p className="mt-6 text-sm text-[#5f5f59]">Loading profile...</p>
            ) : (
              <form onSubmit={handleSave} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Display name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={60}
                    className="mt-1.5 w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2.5 text-sm text-[#151515] focus:border-[#244634] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Username
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    maxLength={20}
                    className="mt-1.5 w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2.5 text-sm text-[#151515] focus:border-[#244634] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Country or region
                  </label>
                  <input
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="e.g. South Africa"
                    maxLength={60}
                    className="mt-1.5 w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2.5 text-sm text-[#151515] focus:border-[#244634] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#151515]">
                    Bio
                  </label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Share your favourite Morabaraba opening or club."
                    maxLength={300}
                    rows={3}
                    className="mt-1.5 w-full resize-none rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2.5 text-sm text-[#151515] focus:border-[#244634] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#244634] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1c3829] disabled:opacity-50"
                >
                  <Save size={15} />
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </form>
            )}
          </section>

          {/* Match history & Achievements */}
          <div className="min-w-0 space-y-6 sm:space-y-8">
            <section className="rounded-xl border border-[#e2e2da] bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 border-b border-[#eeeee7] pb-4">
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                  Match history & replays
                </h2>
                <Link
                  href="/lobby"
                  className="text-xs font-semibold text-[#244634] hover:underline"
                >
                  New online match
                </Link>
              </div>
              <div className="mt-4 divide-y divide-[#eeeee7]">
                {combinedReplays.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-[family-name:var(--font-plus-jakarta)] text-sm font-semibold text-[#151515]">
                        {item.label}
                      </p>
                      <p className="text-xs text-[#5f5f59]">
                        {item.sub}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplayGame(item.raw)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                    >
                      <PlayCircle size={14} />
                      Replay
                    </button>
                  </div>
                ))}
                {combinedReplays.length === 0 && (
                  <p className="py-6 text-sm text-[#5f5f59]">
                    No completed matches yet. Play a computer game or join the online lobby to build your replay archive.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-[#e2e2da] bg-white p-6">
              <div className="flex items-center gap-2 border-b border-[#eeeee7] pb-4">
                <Award size={18} className="text-[#9e761e]" />
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                  Achievements
                </h2>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {achievements.map((a) => {
                  const unlocked = isAchievementUnlocked(a);
                  return (
                    <div
                      key={a.id}
                      className={`rounded-lg border p-3.5 ${
                        unlocked
                          ? "border-[#244634] bg-[#fafaf7]"
                          : "border-[#e2e2da] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[#151515]">
                          {a.title}
                        </p>
                        {unlocked ? (
                          <CheckCircle2 size={15} className="shrink-0 text-[#244634]" />
                        ) : (
                          <Shield size={14} className="shrink-0 text-[#a0a098]" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#5f5f59]">{a.requirement}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>

      {replayGame && (
        <ReplayModal game={replayGame} onClose={() => setReplayGame(null)} />
      )}
    </AlignItShell>
  );
}
