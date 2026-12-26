const GUEST_STATS_KEY = "align_it_guest_stats_v1";
const PUZZLE_PROGRESS_KEY = "align_it_puzzles_solved_v1";
const PREFS_KEY = "align_it_prefs_v1";

export const DEFAULT_GUEST_STATS = {
  wins: 0,
  losses: 0,
  draws: 0,
  streak: 0,
  bestStreak: 0,
  millsFormed: 0,
  diagonalMills: 0,
  history: [],
};

export function loadGuestStats() {
  if (typeof window === "undefined") return { ...DEFAULT_GUEST_STATS };
  try {
    const raw = window.localStorage.getItem(GUEST_STATS_KEY);
    if (!raw) return { ...DEFAULT_GUEST_STATS };
    return { ...DEFAULT_GUEST_STATS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_GUEST_STATS };
  }
}

export function saveGuestGameResult({
  outcome,
  difficulty,
  playerColor,
  moveHistory,
  resultReason,
  millsFormed = 0,
  diagonalMills = 0,
}) {
  const current = loadGuestStats();
  const next = {
    ...current,
    wins: current.wins + (outcome === "win" ? 1 : 0),
    losses: current.losses + (outcome === "loss" ? 1 : 0),
    draws: current.draws + (outcome === "draw" ? 1 : 0),
    streak: outcome === "win" ? current.streak + 1 : 0,
    bestStreak:
      outcome === "win"
        ? Math.max(current.bestStreak, current.streak + 1)
        : current.bestStreak,
    millsFormed: (current.millsFormed || 0) + millsFormed,
    diagonalMills: (current.diagonalMills || 0) + diagonalMills,
    history: [
      {
        id: `guest-${Date.now()}`,
        date: new Date().toISOString(),
        outcome,
        difficulty,
        playerColor,
        moves: moveHistory.length,
        resultReason,
        moveHistory,
      },
      ...(current.history || []),
    ].slice(0, 20),
  };

  try {
    window.localStorage.setItem(GUEST_STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function clearGuestStats() {
  const reset = { ...DEFAULT_GUEST_STATS };
  try {
    window.localStorage.setItem(GUEST_STATS_KEY, JSON.stringify(reset));
  } catch {
    // ignore
  }
  return reset;
}

export function loadSolvedPuzzles() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PUZZLE_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function markPuzzleSolved(puzzleId) {
  const current = loadSolvedPuzzles();
  if (current.includes(puzzleId)) return current;
  const next = [...current, puzzleId];
  try {
    window.localStorage.setItem(PUZZLE_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadPrefs() {
  if (typeof window === "undefined") {
    return { soundEnabled: true, showCoords: true };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    return raw
      ? { soundEnabled: true, showCoords: true, ...JSON.parse(raw) }
      : { soundEnabled: true, showCoords: true };
  } catch {
    return { soundEnabled: true, showCoords: true };
  }
}

export function savePrefs(prefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
