const express = require("express");
const { pool } = require("../config/database");
const { requireAuth } = require("../middleware/clerk");
const {
  getOrCreateUser,
  findUserByClerkId,
  sanitizePublicUser,
} = require("../services/user.service");
const {
  createNotification,
  listNotifications,
  markAllRead,
  markOneRead,
  deleteNotification,
} = require("../services/notification.service");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const router = express.Router();

async function getOptionalViewerUser(req) {
  const clerkId = req.auth?.userId || null;
  if (!clerkId) return null;
  try {
    return await findUserByClerkId(clerkId);
  } catch {
    return null;
  }
}

async function computeUnlockedAchievements(user) {
  if (!user) return new Set();
  const unlocked = new Set();

  // From stored user_achievements
  try {
    const stored = await pool.query(
      `SELECT achievement_id FROM user_achievements WHERE user_id = $1`,
      [user.id]
    );
    for (const row of stored.rows || []) {
      unlocked.add(row.achievement_id);
    }
  } catch {
    // ignore if table absent
  }

  // Compute live unlocks from real stats
  if ((user.games_played ?? 0) >= 10) unlocked.add("ten-games");

  // Check player's online game history for mills, diagonals, flying saves
  try {
    const gRes = await pool.query(
      `SELECT game_state, status FROM games ORDER BY created_at DESC`
    );
    for (const g of gRes.rows || []) {
      const state = g.game_state || {};
      const color =
        state.players?.white === user.clerk_user_id
          ? "white"
          : state.players?.black === user.clerk_user_id
          ? "black"
          : null;
      if (!color) continue;
      const moves = state.moveHistory || [];
      if (moves.some((m) => m.player === color && m.formedMill)) {
        unlocked.add("first-mill");
      }
      if (
        moves.some(
          (m) =>
            m.player === color &&
            Array.isArray(m.formedMill) &&
            [[0, 8, 16], [2, 10, 18], [4, 12, 20], [6, 14, 22]].some(
              (diag) => diag.every((p) => m.formedMill.includes(p))
            )
        )
      ) {
        unlocked.add("diagonal-strike");
      }
      if (
        (g.status === "draw" || state.winner === color) &&
        moves.some((m) => m.player === color && m.flying)
      ) {
        unlocked.add("flying-save");
      }
    }
  } catch {
    // ignore
  }

  return unlocked;
}

function buildGameSummaryForUser(g, viewerClerkId, usersByClerk = new Map()) {
  const state = g.game_state || {};
  const whiteClerk = state.players?.white || null;
  const blackClerk = state.players?.black || null;
  const playerColor =
    whiteClerk === viewerClerkId
      ? "white"
      : blackClerk === viewerClerkId
      ? "black"
      : null;
  const opponentClerk = playerColor === "white" ? blackClerk : whiteClerk;
  const opponent = opponentClerk ? usersByClerk.get(opponentClerk) : null;

  let outcome = null;
  if (g.status === "draw") outcome = "draw";
  else if (g.status === "finished" && state.winner && playerColor) {
    outcome = state.winner === playerColor ? "win" : "loss";
  }

  return {
    publicId: g.public_id,
    gameType: g.game_type || state.gameType || "casual",
    status: g.status,
    phase: g.phase,
    moveNumber: g.move_number ?? state.moveHistory?.length ?? 0,
    winner: state.winner || null,
    outcome,
    resultReason: g.result_reason || state.resultReason || null,
    timeControl: g.time_control_seconds ?? state.timeControl ?? null,
    playerColor,
    opponent: opponent
      ? {
          username: opponent.username,
          display_name: opponent.display_name || opponent.username,
          rating: Number(opponent.rating ?? 1200),
        }
      : null,
    ratingChange:
      playerColor && state.ratingChanges?.[playerColor]
        ? state.ratingChanges[playerColor]
        : null,
    createdAt: g.created_at,
    finishedAt: g.finished_at || null,
    moveHistory: state.moveHistory || [],
  };
}

// Public: Leaderboards (supports optional ?country= and ?limit=)
router.get("/leaderboards", async (req, res, next) => {
  try {
    const country = req.query.country ? String(req.query.country).trim() : null;
    const rawLimit = Number(req.query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;

    const result = await pool.query(
      `
        SELECT
          u.id, u.username, u.display_name, u.country, u.avatar_url,
          COALESCE(r.rating, 1200) AS rating,
          COALESCE(r.games_played, p.games_played, 0) AS games_played,
          COALESCE(r.wins, p.wins, 0) AS wins,
          COALESCE(r.losses, p.losses, 0) AS losses,
          COALESCE(r.draws, p.draws, 0) AS draws
        FROM users u
        LEFT JOIN ratings r ON r.user_id = u.id
        LEFT JOIN profiles p ON p.user_id = u.id
        WHERE ($1::text IS NULL OR LOWER(u.country) = LOWER($1))
        ORDER BY rating DESC, wins DESC
        LIMIT $2
      `,
      [country || null, limit]
    );

    const players = (result.rows || []).map((p, idx) => ({
      ...sanitizePublicUser(p),
      rank: idx + 1,
    }));

    return successResponse(res, { players });
  } catch (error) {
    next(error);
  }
});

// Public: Player directory search (?q=, ?country=)
router.get("/players", async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim().slice(0, 40);
    const country = req.query.country ? String(req.query.country).trim() : null;
    const result = await pool.query(
      `
        SELECT
          u.id, u.username, u.display_name, u.country, u.avatar_url,
          p.bio,
          COALESCE(p.current_streak, 0) AS current_streak,
          COALESCE(p.best_streak, 0) AS best_streak,
          COALESCE(r.rating, 1200) AS rating,
          COALESCE(r.highest_rating, r.rating, 1200) AS highest_rating,
          COALESCE(r.games_played, p.games_played, 0) AS games_played,
          COALESCE(r.wins, p.wins, 0) AS wins,
          COALESCE(r.losses, p.losses, 0) AS losses,
          COALESCE(r.draws, p.draws, 0) AS draws
        FROM users u
        LEFT JOIN profiles p ON p.user_id = u.id
        LEFT JOIN ratings r ON r.user_id = u.id
        WHERE u.id <> $1
          AND (u.username ILIKE $2 OR u.display_name ILIKE $2 OR COALESCE(u.country, '') ILIKE $2)
        ORDER BY
          CASE WHEN LOWER(u.username) = LOWER($3) THEN 0 ELSE 1 END,
          u.username
        LIMIT 50
      `,
      ["", `%${q}%`, q]
    );

    let players = (result.rows || []).map(sanitizePublicUser);
    if (country) {
      const target = country.toLowerCase();
      players = players.filter(
        (p) => String(p.country || "").toLowerCase() === target
      );
    }

    return successResponse(res, { players });
  } catch (error) {
    next(error);
  }
});

// Public: Tournaments list
router.get("/tournaments", async (req, res, next) => {
  try {
    const viewer = await getOptionalViewerUser(req);
    const tRes = await pool.query(
      `
        SELECT t.*, COUNT(tp.user_id)::int AS registered_count
        FROM tournaments t
        LEFT JOIN tournament_participants tp ON tp.tournament_id = t.id
        GROUP BY t.id
        ORDER BY t.start_date ASC
      `
    );

    let joinedSet = new Set();
    if (viewer) {
      const jRes = await pool.query(
        `SELECT * FROM tournament_participants WHERE user_id = $1`,
        [viewer.id]
      );
      joinedSet = new Set((jRes.rows || []).map((r) => r.tournament_id));
    }

    return successResponse(res, {
      tournaments: (tRes.rows || []).map((t) => ({
        id: t.id,
        name: t.name,
        format: t.format,
        timeControl: t.time_control,
        startDate: t.start_date,
        status: t.status,
        maxPlayers: Number(t.max_players ?? 64),
        description: t.description || null,
        registeredCount: Number(t.registered_count ?? 0),
        joined: joinedSet.has(t.id),
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Public: Tournament detail
router.get("/tournaments/:id", async (req, res, next) => {
  try {
    const viewer = await getOptionalViewerUser(req);
    const tRes = await pool.query(
      `
        SELECT t.*, COUNT(tp.user_id)::int AS registered_count
        FROM tournaments t
        LEFT JOIN tournament_participants tp ON tp.tournament_id = t.id
        WHERE t.id = $1
        GROUP BY t.id
      `,
      [req.params.id]
    );
    const t = tRes.rows[0];
    if (!t) {
      return errorResponse(res, "NOT_FOUND", "Tournament not found.", 404);
    }

    const pRes = await pool.query(
      `SELECT * FROM tournament_participants WHERE tournament_id = $1`,
      [t.id]
    );
    const joined = viewer
      ? (pRes.rows || []).some((row) => row.user_id === viewer.id)
      : false;

    return successResponse(res, {
      tournament: {
        id: t.id,
        name: t.name,
        format: t.format,
        timeControl: t.time_control,
        startDate: t.start_date,
        status: t.status,
        maxPlayers: Number(t.max_players ?? 64),
        description: t.description || null,
        registeredCount: Number(t.registered_count ?? pRes.rows.length ?? 0),
        joined,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Join/Leave tournament
router.post("/tournaments/:id/join", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const tRes = await pool.query(
      `SELECT * FROM tournaments WHERE id = $1`,
      [req.params.id]
    );
    const tournament = tRes.rows[0];
    if (!tournament) {
      return errorResponse(res, "NOT_FOUND", "Tournament not found.", 404);
    }

    const existing = await pool.query(
      `SELECT * FROM tournament_participants WHERE tournament_id = $1 AND user_id = $2`,
      [tournament.id, user.id]
    );

    let joined;
    if (existing.rows.length > 0) {
      await pool.query(
        `DELETE FROM tournament_participants WHERE tournament_id = $1 AND user_id = $2`,
        [tournament.id, user.id]
      );
      joined = false;
    } else {
      const currentCountRes = await pool.query(
        `SELECT * FROM tournament_participants WHERE tournament_id = $1`,
        [tournament.id]
      );
      if (currentCountRes.rows.length >= Number(tournament.max_players ?? 64)) {
        return errorResponse(res, "TOURNAMENT_FULL", "This tournament is full.", 409);
      }
      await pool.query(
        `INSERT INTO tournament_participants (tournament_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [tournament.id, user.id]
      );
      joined = true;
      await createNotification({
        userId: user.id,
        type: "tournament",
        title: `Registered: ${tournament.name}`,
        body: `You're signed up (${tournament.time_control}). Starts ${new Date(
          tournament.start_date
        ).toLocaleDateString()}.`,
        link: "/leaderboards",
      });
    }

    const countRes = await pool.query(
      `SELECT * FROM tournament_participants WHERE tournament_id = $1`,
      [tournament.id]
    );

    return successResponse(res, {
      id: tournament.id,
      joined,
      registeredCount: countRes.rows.length,
    });
  } catch (error) {
    next(error);
  }
});

// Public: Clubs list
router.get("/clubs", async (req, res, next) => {
  try {
    const viewer = await getOptionalViewerUser(req);
    const cRes = await pool.query(
      `
        SELECT c.*, COUNT(cm.user_id)::int AS member_count
        FROM clubs c
        LEFT JOIN club_members cm ON cm.club_id = c.id
        GROUP BY c.id
        ORDER BY c.name ASC
      `
    );

    let joinedSet = new Set();
    if (viewer) {
      const jRes = await pool.query(
        `SELECT * FROM club_members WHERE user_id = $1`,
        [viewer.id]
      );
      joinedSet = new Set((jRes.rows || []).map((r) => r.club_id));
    }

    return successResponse(res, {
      clubs: (cRes.rows || []).map((c) => ({
        id: c.id,
        name: c.name,
        region: c.region,
        description: c.description || null,
        memberCount: Number(c.member_count ?? 0),
        joined: joinedSet.has(c.id),
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Public: Club detail
router.get("/clubs/:id", async (req, res, next) => {
  try {
    const viewer = await getOptionalViewerUser(req);
    const cRes = await pool.query(
      `
        SELECT c.*, COUNT(cm.user_id)::int AS member_count
        FROM clubs c
        LEFT JOIN club_members cm ON cm.club_id = c.id
        WHERE c.id = $1
        GROUP BY c.id
      `,
      [req.params.id]
    );
    const club = cRes.rows[0];
    if (!club) {
      return errorResponse(res, "NOT_FOUND", "Club not found.", 404);
    }

    const mRes = await pool.query(
      `SELECT * FROM club_members WHERE club_id = $1`,
      [club.id]
    );
    const joined = viewer
      ? (mRes.rows || []).some((m) => m.user_id === viewer.id)
      : false;

    return successResponse(res, {
      club: {
        id: club.id,
        name: club.name,
        region: club.region,
        description: club.description || null,
        memberCount: Number(club.member_count ?? mRes.rows.length ?? 0),
        joined,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Join/Leave club
router.post("/clubs/:id/join", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const cRes = await pool.query(`SELECT * FROM clubs WHERE id = $1`, [
      req.params.id,
    ]);
    const club = cRes.rows[0];
    if (!club) {
      return errorResponse(res, "NOT_FOUND", "Club not found.", 404);
    }

    const existing = await pool.query(
      `SELECT * FROM club_members WHERE club_id = $1 AND user_id = $2`,
      [club.id, user.id]
    );

    let joined;
    if (existing.rows.length > 0) {
      await pool.query(
        `DELETE FROM club_members WHERE club_id = $1 AND user_id = $2`,
        [club.id, user.id]
      );
      joined = false;
    } else {
      await pool.query(
        `INSERT INTO club_members (club_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`,
        [club.id, user.id]
      );
      joined = true;
      await createNotification({
        userId: user.id,
        type: "club",
        title: `Joined ${club.name}`,
        body: `Welcome to the ${club.region} club community on Align It.`,
        link: "/leaderboards",
      });
    }

    const countRes = await pool.query(
      `SELECT * FROM club_members WHERE club_id = $1`,
      [club.id]
    );

    return successResponse(res, {
      id: club.id,
      joined,
      memberCount: countRes.rows.length,
    });
  } catch (error) {
    next(error);
  }
});

// Public (with optional user unlock enrichment): Achievements catalog
router.get("/achievements", async (req, res, next) => {
  try {
    const viewer = await getOptionalViewerUser(req);
    const aRes = await pool.query(`SELECT * FROM achievements`);
    const unlockedSet = viewer
      ? await computeUnlockedAchievements(viewer)
      : new Set();

    return successResponse(res, {
      achievements: (aRes.rows || []).map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        description: a.description,
        requirement: a.requirement,
        unlocked: unlockedSet.has(a.id),
      })),
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Persist an earned achievement id (allowlisted to catalog)
router.post("/achievements/:id/unlock", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const aRes = await pool.query(`SELECT * FROM achievements`);
    const achievement = (aRes.rows || []).find((a) => a.id === req.params.id);
    if (!achievement) {
      return errorResponse(res, "NOT_FOUND", "Achievement not found.", 404);
    }

    await pool.query(
      `INSERT INTO user_achievements (user_id, achievement_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [user.id, achievement.id]
    );

    return successResponse(res, { id: achievement.id, unlocked: true });
  } catch (error) {
    next(error);
  }
});

// Public: Player profile summary (no private identifiers)
router.get("/players/:username", async (req, res, next) => {
  try {
    const targetUsername = String(req.params.username || "").trim();
    if (!targetUsername) {
      return errorResponse(res, "INVALID_USERNAME", "Username is required.", 400);
    }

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

    const user = dbRes.rows[0] || null;
    if (!user) {
      return errorResponse(res, "PLAYER_NOT_FOUND", "Player not found.", 404);
    }

    let ratingHistory = [];
    let recentGames = [];
    let clubs = [];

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
        `SELECT public_id, game_type, status, phase, move_number, result_reason, time_control_seconds, created_at, finished_at, game_state FROM games ORDER BY created_at DESC`
      );
      const usersRes = await pool.query(
        `
          SELECT u.id, u.clerk_user_id, u.username, u.display_name, u.country, u.avatar_url,
                 COALESCE(r.rating, 1200) AS rating
          FROM users u
          LEFT JOIN ratings r ON r.user_id = u.id
          WHERE u.id <> $1 AND (u.username ILIKE $2 OR u.display_name ILIKE $2)
          ORDER BY CASE WHEN LOWER(u.username) = LOWER($3) THEN 0 ELSE 1 END, u.username
          LIMIT 50
        `,
        ["", "%%", ""]
      );
      const usersByClerk = new Map(
        (usersRes.rows || []).map((u) => [u.clerk_user_id, u])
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
        .map((g) =>
          buildGameSummaryForUser(g, user.clerk_user_id, usersByClerk)
        );
    } catch {
      recentGames = [];
    }

    try {
      const cmRes = await pool.query(
        `SELECT * FROM club_members WHERE user_id = $1`,
        [user.id]
      );
      const allClubsRes = await pool.query(`SELECT * FROM clubs`);
      const clubIds = new Set((cmRes.rows || []).map((m) => m.club_id));
      clubs = (allClubsRes.rows || [])
        .filter((c) => clubIds.has(c.id))
        .map((c) => ({ id: c.id, name: c.name, region: c.region }));
    } catch {
      clubs = [];
    }

    const unlockedSet = await computeUnlockedAchievements(user);

    return successResponse(res, {
      player: sanitizePublicUser(user),
      ratingHistory,
      recentGames,
      clubs,
      unlockedAchievements: Array.from(unlockedSet),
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
      `SELECT * FROM games ORDER BY created_at DESC`
    );

    const usersRes = await pool.query(
      `
        SELECT u.id, u.clerk_user_id, u.username, u.display_name, u.country, u.avatar_url,
               COALESCE(r.rating, 1200) AS rating
        FROM users u
        LEFT JOIN ratings r ON r.user_id = u.id
        WHERE u.id <> $1 AND (u.username ILIKE $2 OR u.display_name ILIKE $2)
        ORDER BY CASE WHEN LOWER(u.username) = LOWER($3) THEN 0 ELSE 1 END, u.username
        LIMIT 50
      `,
      ["", "%%", ""]
    );
    const usersByClerk = new Map(
      (usersRes.rows || []).map((u) => [u.clerk_user_id, u])
    );

    const mine = (result.rows || [])
      .filter((g) => {
        const players = g.game_state?.players || {};
        return (
          players.white === req.clerkUserId ||
          players.black === req.clerkUserId
        );
      })
      .map((g) => buildGameSummaryForUser(g, req.clerkUserId, usersByClerk));

    return successResponse(res, {
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        rating: Number(user.rating ?? 1200),
      },
      games: mine,
    });
  } catch (error) {
    next(error);
  }
});

// Auth required: Notifications
router.get("/notifications", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const notifications = await listNotifications(user.id);
    return successResponse(res, { notifications });
  } catch (error) {
    next(error);
  }
});

router.post("/notifications/read", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const notifications = await markAllRead(user.id);
    return successResponse(res, { notifications });
  } catch (error) {
    next(error);
  }
});

router.post("/notifications/:id/read", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const notification = await markOneRead(user.id, req.params.id);
    if (!notification) {
      return errorResponse(res, "NOT_FOUND", "Notification not found.", 404);
    }
    return successResponse(res, { notification });
  } catch (error) {
    next(error);
  }
});

router.delete("/notifications/:id", requireAuth, async (req, res, next) => {
  try {
    const user = await getOrCreateUser(req.clerkUserId);
    const deleted = await deleteNotification(user.id, req.params.id);
    if (!deleted) {
      return errorResponse(res, "NOT_FOUND", "Notification not found.", 404);
    }
    return successResponse(res, { id: req.params.id, deleted: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
