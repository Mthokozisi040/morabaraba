const express = require("express");
const { pool, isMockDatabase } = require("../config/database");
const { requireAuth } = require("../middleware/clerk");
const { getOrCreateUser } = require("../services/user.service");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const router = express.Router();

// Platform community catalogs
const TOURNAMENTS = [
  {
    id: "tourn-savanna-open",
    name: "Savanna Open Championship",
    format: "Swiss · 5 rounds",
    timeControl: "10 min",
    startDate: "2027-01-09T14:00:00Z",
    status: "Open",
    maxPlayers: 64,
    registeredIds: new Set(["u-seed-1", "u-seed-2", "u-seed-3"]),
  },
  {
    id: "tourn-weekend-blitz",
    name: "Weekend Blitz Arena",
    format: "Arena · 60 min",
    timeControl: "3 min",
    startDate: "2027-01-03T18:00:00Z",
    status: "Open",
    maxPlayers: 128,
    registeredIds: new Set(["u-seed-2", "u-seed-4"]),
  },
  {
    id: "tourn-grand-align",
    name: "Southern Africa Masters",
    format: "Knockout · 16 players",
    timeControl: "15 min",
    startDate: "2027-01-18T16:00:00Z",
    status: "Upcoming",
    maxPlayers: 16,
    registeredIds: new Set(["u-seed-1", "u-seed-3", "u-seed-5"]),
  },
];

const CLUBS = [
  {
    id: "club-jozi-tacticians",
    name: "Johannesburg Tacticians",
    region: "South Africa",
    description: "Weekly strategy sessions, double-mill study, and friendly ladders.",
    memberIds: new Set(["u-seed-1", "u-seed-3", "u-seed-4"]),
  },
  {
    id: "club-gaborone-guild",
    name: "Gaborone Board Guild",
    region: "Botswana",
    description: "Dedicated to classic diagonal Morabaraba and endgame precision.",
    memberIds: new Set(["u-seed-2", "u-seed-5"]),
  },
  {
    id: "club-maseru-masters",
    name: "Maseru Heritage Club",
    region: "Lesotho",
    description: "Teaching new players traditional rules and hosting monthly opens.",
    memberIds: new Set(["u-seed-1", "u-seed-2", "u-seed-6"]),
  },
  {
    id: "club-world-endgame",
    name: "Flying Phase Specialists",
    region: "International",
    description: "Focused on three-piece flying escapes and zugzwang traps.",
    memberIds: new Set(["u-seed-4", "u-seed-6"]),
  },
];

const ACHIEVEMENTS = [
  {
    id: "first-mill",
    title: "First Alignment",
    category: "Gameplay",
    description: "Form your first mill of three connected pieces.",
    requirement: "1 mill formed",
  },
  {
    id: "diagonal-strike",
    title: "Diagonal Tactician",
    category: "Strategy",
    description: "Complete a mill along one of the four corner diagonal rays.",
    requirement: "1 diagonal mill",
  },
  {
    id: "flying-save",
    title: "Sky Escape",
    category: "Endgame",
    description: "Win or draw a match after entering the three-piece flying phase.",
    requirement: "Survive flying phase",
  },
  {
    id: "puzzle-solver",
    title: "Sharp Eye",
    category: "Training",
    description: "Solve 3 tactical Morabaraba puzzles in the Puzzle arena.",
    requirement: "3 puzzles solved",
  },
  {
    id: "beat-hard",
    title: "Iron Discipline",
    category: "AI Challenge",
    description: "Defeat the Align It AI on Hard difficulty or higher.",
    requirement: "Win vs Hard+",
  },
  {
    id: "ten-games",
    title: "Seasoned Competitor",
    category: "Milestone",
    description: "Complete 10 rated or casual matches on Align It.",
    requirement: "10 matches played",
  },
];

const SEED_LEADERBOARD = [
  { id: "u-seed-1", username: "thabo_m", display_name: "Thabo Mokoena", country: "South Africa", rating: 1842, games_played: 68, wins: 49, losses: 14, draws: 5 },
  { id: "u-seed-2", username: "kagiso_k", display_name: "Kagiso Kgosi", country: "Botswana", rating: 1795, games_played: 54, wins: 37, losses: 13, draws: 4 },
  { id: "u-seed-3", username: "naledi_s", display_name: "Naledi Sithole", country: "South Africa", rating: 1730, games_played: 61, wins: 39, losses: 18, draws: 4 },
  { id: "u-seed-4", username: "lerato_p", display_name: "Lerato Phiri", country: "Lesotho", rating: 1684, games_played: 43, wins: 26, losses: 14, draws: 3 },
  { id: "u-seed-5", username: "sipho_n", display_name: "Sipho Nkosi", country: "Zimbabwe", rating: 1612, games_played: 39, wins: 22, losses: 15, draws: 2 },
  { id: "u-seed-6", username: "amara_d", display_name: "Amara Diallo", country: "Senegal", rating: 1558, games_played: 32, wins: 18, losses: 12, draws: 2 },
];

const notificationsByUser = new Map();

function getUserNotifications(userId) {
  if (!notificationsByUser.has(userId)) {
    notificationsByUser.set(userId, [
      {
        id: "notif-welcome",
        title: "Welcome to Align It",
        body: "Challenge a player from the Lobby or explore the Savanna Open tournament.",
        createdAt: new Date().toISOString(),
        read: false,
      },
      {
        id: "notif-puzzle",
        title: "New Tactical Puzzles",
        body: "Sharpen your diagonal mills and double-mill forks in the Puzzle arena.",
        createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
        read: false,
      },
    ]);
  }
  return notificationsByUser.get(userId);
}

// Public: Leaderboards
router.get("/leaderboards", async (req, res, next) => {
  try {
    let rows = [];
    if (!isMockDatabase) {
      const result = await pool.query(`
        SELECT u.id, u.username, u.display_name, u.country, u.avatar_url,
               COALESCE(r.rating, 1200) AS rating,
               COALESCE(r.games_played, 0) AS games_played,
               COALESCE(r.wins, 0) AS wins,
               COALESCE(r.losses, 0) AS losses,
               COALESCE(r.draws, 0) AS draws
        FROM users u
        LEFT JOIN ratings r ON r.user_id = u.id
        ORDER BY rating DESC, wins DESC
        LIMIT 50
      `);
      rows = result.rows;
    } else {
      const result = await pool.query(
        "SELECT u.id, u.clerk_user_id, u.username, u.display_name, u.country, u.avatar_url, r.rating, r.games_played, r.wins, r.losses, r.draws FROM users u LEFT JOIN ratings r ON r.user_id = u.id WHERE u.id <> $1 AND (u.username ILIKE $2 OR u.display_name ILIKE $2) ORDER BY CASE WHEN LOWER(u.username) = LOWER($3) THEN 0 ELSE 1 END, u.username LIMIT 20",
        ["", "%%", ""]
      );
      const seen = new Set(result.rows.map((u) => u.username));
      rows = [
        ...result.rows,
        ...SEED_LEADERBOARD.filter((p) => !seen.has(p.username)),
      ].sort((a, b) => (b.rating || 1200) - (a.rating || 1200));
    }

    return successResponse(res, {
      players: rows.map((p, idx) => ({
        id: p.id,
        username: p.username,
        display_name: p.display_name || p.username,
        country: p.country || null,
        avatar_url: p.avatar_url || null,
        rating: Number(p.rating ?? 1200),
        games_played: Number(p.games_played ?? 0),
        wins: Number(p.wins ?? 0),
        losses: Number(p.losses ?? 0),
        draws: Number(p.draws ?? 0),
        rank: idx + 1,
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Public: Tournaments
router.get("/tournaments", (req, res) => {
  const viewerId = req.auth?.userId || null;
  return successResponse(res, {
    tournaments: TOURNAMENTS.map((t) => ({
      id: t.id,
      name: t.name,
      format: t.format,
      timeControl: t.timeControl,
      startDate: t.startDate,
      status: t.status,
      maxPlayers: t.maxPlayers,
      registeredCount: t.registeredIds.size,
      joined: viewerId ? t.registeredIds.has(viewerId) : false,
    })),
  });
});

// Auth required: Join/Leave tournament
router.post("/tournaments/:id/join", requireAuth, async (req, res) => {
  const tournament = TOURNAMENTS.find((t) => t.id === req.params.id);
  if (!tournament) {
    return errorResponse(res, "NOT_FOUND", "Tournament not found.", 404);
  }
  const userId = req.clerkUserId;
  let joined;
  if (tournament.registeredIds.has(userId)) {
    tournament.registeredIds.delete(userId);
    joined = false;
  } else {
    tournament.registeredIds.add(userId);
    joined = true;
  }
  return successResponse(res, {
    id: tournament.id,
    joined,
    registeredCount: tournament.registeredIds.size,
  });
});

// Public: Clubs
router.get("/clubs", (req, res) => {
  const viewerId = req.auth?.userId || null;
  return successResponse(res, {
    clubs: CLUBS.map((c) => ({
      id: c.id,
      name: c.name,
      region: c.region,
      description: c.description,
      memberCount: c.memberIds.size,
      joined: viewerId ? c.memberIds.has(viewerId) : false,
    })),
  });
});

// Auth required: Join/Leave club
router.post("/clubs/:id/join", requireAuth, async (req, res) => {
  const club = CLUBS.find((c) => c.id === req.params.id);
  if (!club) {
    return errorResponse(res, "NOT_FOUND", "Club not found.", 404);
  }
  const userId = req.clerkUserId;
  let joined;
  if (club.memberIds.has(userId)) {
    club.memberIds.delete(userId);
    joined = false;
  } else {
    club.memberIds.add(userId);
    joined = true;
  }
  return successResponse(res, {
    id: club.id,
    joined,
    memberCount: club.memberIds.size,
  });
});

// Public: Achievements catalog
router.get("/achievements", (req, res) => {
  return successResponse(res, { achievements: ACHIEVEMENTS });
});

// Public: Player profile summary (no private identifiers)
router.get("/players/:username", async (req, res, next) => {
  try {
    const targetUsername = String(req.params.username || "").trim();
    if (!targetUsername) {
      return errorResponse(res, "INVALID_USERNAME", "Username is required.", 400);
    }

    let user = null;
    const dbRes = await pool.query(
      `
        SELECT
          u.id,
          u.clerk_user_id,
          u.username,
          u.display_name,
          u.country,
          u.avatar_url,
          u.created_at,
          p.bio,
          COALESCE(p.current_streak, 0) AS current_streak,
          COALESCE(p.best_streak, 0) AS best_streak,
          COALESCE(p.games_played, r.games_played, 0) AS games_played,
          COALESCE(p.wins, r.wins, 0) AS wins,
          COALESCE(p.losses, r.losses, 0) AS losses,
          COALESCE(p.draws, r.draws, 0) AS draws,
          COALESCE(r.rating, 1200) AS rating,
          COALESCE(r.highest_rating, r.rating, 1200) AS highest_rating
        FROM users u
        LEFT JOIN profiles p ON p.user_id = u.id
        LEFT JOIN ratings r ON r.user_id = u.id
        WHERE LOWER(u.username) = LOWER($1)
        LIMIT 1
      `,
      [targetUsername]
    );
    user = dbRes.rows[0] || null;

    if (!user) {
      const seed = SEED_LEADERBOARD.find(
        (p) => p.username.toLowerCase() === targetUsername.toLowerCase()
      );
      if (!seed) {
        return errorResponse(res, "PLAYER_NOT_FOUND", "Player not found.", 404);
      }
      return successResponse(res, {
        player: {
          username: seed.username,
          display_name: seed.display_name,
          country: seed.country,
          bio: `Competitive Morabaraba player from ${seed.country}.`,
          rating: seed.rating,
          highest_rating: seed.rating + 35,
          current_streak: 2,
          best_streak: 5,
          games_played: seed.games_played,
          wins: seed.wins,
          losses: seed.losses,
          draws: seed.draws,
          created_at: null,
        },
        ratingHistory: [],
        recentGames: [],
      });
    }

    let ratingHistory = [];
    let recentGames = [];

    try {
      const rh = await pool.query(
        `SELECT previous_rating, rating_change, new_rating, created_at FROM rating_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 15`,
        [user.id]
      );
      ratingHistory = rh.rows || [];
    } catch {
      ratingHistory = [];
    }

    try {
      const gamesRes = await pool.query(
        `SELECT public_id, game_type, status, phase, move_number, result_reason, created_at, game_state FROM games ORDER BY created_at DESC`
      );
      recentGames = (gamesRes.rows || [])
        .filter((g) => {
          const players = g.game_state?.players || {};
          return (
            players.white === user.clerk_user_id ||
            players.black === user.clerk_user_id
          );
        })
        .slice(0, 10)
        .map((g) => ({
          publicId: g.public_id,
          gameType: g.game_type || g.game_state?.gameType || "casual",
          status: g.status,
          moveNumber: g.move_number,
          winner: g.game_state?.winner || null,
          resultReason: g.result_reason || g.game_state?.resultReason || null,
          createdAt: g.created_at,
          playerColor:
            g.game_state?.players?.white === user.clerk_user_id
              ? "white"
              : "black",
          moveHistory: g.game_state?.moveHistory || [],
        }));
    } catch {
      recentGames = [];
    }

    return successResponse(res, {
      player: {
        username: user.username,
        display_name: user.display_name,
        country: user.country,
        avatar_url: user.avatar_url || null,
        bio: user.bio || null,
        rating: user.rating ?? 1200,
        highest_rating: user.highest_rating ?? user.rating ?? 1200,
        current_streak: user.current_streak ?? 0,
        best_streak: user.best_streak ?? 0,
        games_played: user.games_played ?? 0,
        wins: user.wins ?? 0,
        losses: user.losses ?? 0,
        draws: user.draws ?? 0,
        created_at: user.created_at || null,
      },
      ratingHistory,
      recentGames,
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Match history for replays
router.get("/history", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const result = await pool.query(
      "SELECT * FROM games ORDER BY created_at DESC"
    );
    const mine = (result.rows || []).filter((g) => {
      const state = g.game_state || {};
      return (
        state.players?.white === req.clerkUserId ||
        state.players?.black === req.clerkUserId
      );
    });
    return successResponse(res, {
      user: { id: user.id, username: user.username, rating: user.rating || 1200 },
      games: mine.map((g) => ({
        publicId: g.public_id,
        status: g.status,
        phase: g.phase,
        moveNumber: g.move_number,
        createdAt: g.created_at,
        winner: g.game_state?.winner || null,
        resultReason: g.game_state?.resultReason || null,
        players: g.game_state?.players || {},
        moveHistory: g.game_state?.moveHistory || [],
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Notifications
router.get("/notifications", requireAuth, (req, res) => {
  return successResponse(res, {
    notifications: getUserNotifications(req.clerkUserId),
  });
});

router.post("/notifications/read", requireAuth, (req, res) => {
  const list = getUserNotifications(req.clerkUserId).map((n) => ({
    ...n,
    read: true,
  }));
  notificationsByUser.set(req.clerkUserId, list);
  return successResponse(res, { notifications: list });
});

module.exports = router;
