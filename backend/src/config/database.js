// backend/src/config/database.js
const crypto = require("crypto");
const { Pool } = require("pg");
const env = require("./env");

const isMockDatabase = !env.databaseUrl;

function createInMemoryPool() {
  console.warn(
    "[DATABASE] DATABASE_URL is not configured — using in-memory store (data resets on restart)."
  );

  const tables = {
    users: new Map(),
    profiles: new Map(),
    ratings: new Map(),
    games: new Map(),
    game_players: [],
    game_moves: [],
    rating_history: [],
    game_challenges: new Map(),
    matchmaking_queue: new Map(),
  };

  // Seed realistic community opponents for immediate discovery & challenges
  const seedPlayers = [
    { id: "seed-thabo", clerk: "user_seed_thabo", username: "thabo_m", display_name: "Thabo Mokoena", country: "South Africa", rating: 1842, wins: 49, losses: 14, draws: 5 },
    { id: "seed-kagiso", clerk: "user_seed_kagiso", username: "kagiso_k", display_name: "Kagiso Kgosi", country: "Botswana", rating: 1795, wins: 37, losses: 13, draws: 4 },
    { id: "seed-naledi", clerk: "user_seed_naledi", username: "naledi_s", display_name: "Naledi Sithole", country: "South Africa", rating: 1730, wins: 39, losses: 18, draws: 4 },
    { id: "seed-lerato", clerk: "user_seed_lerato", username: "lerato_p", display_name: "Lerato Phiri", country: "Lesotho", rating: 1684, wins: 26, losses: 14, draws: 3 },
  ];

  const initTs = new Date().toISOString();
  for (const sp of seedPlayers) {
    const gp = sp.wins + sp.losses + sp.draws;
    tables.users.set(sp.id, {
      id: sp.id,
      clerk_user_id: sp.clerk,
      username: sp.username,
      display_name: sp.display_name,
      country: sp.country,
      avatar_url: null,
      is_active: true,
      created_at: initTs,
      updated_at: initTs,
    });
    tables.profiles.set(sp.id, {
      user_id: sp.id,
      bio: `Competitive Morabaraba player from ${sp.country}.`,
      current_streak: 2,
      best_streak: 6,
      games_played: gp,
      wins: sp.wins,
      losses: sp.losses,
      draws: sp.draws,
      created_at: initTs,
      updated_at: initTs,
    });
    tables.ratings.set(sp.id, {
      user_id: sp.id,
      rating: sp.rating,
      highest_rating: sp.rating + 35,
      games_played: gp,
      wins: sp.wins,
      losses: sp.losses,
      draws: sp.draws,
      updated_at: initTs,
    });
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function uuid() {
    return crypto.randomUUID();
  }

  function hydrateUser(user) {
    if (!user) return null;
    const profile = tables.profiles.get(user.id) || {};
    const rating = tables.ratings.get(user.id) || {};
    return {
      ...user,
      bio: profile.bio ?? null,
      current_streak: profile.current_streak ?? 0,
      best_streak: profile.best_streak ?? 0,
      games_played: profile.games_played ?? 0,
      wins: profile.wins ?? 0,
      losses: profile.losses ?? 0,
      draws: profile.draws ?? 0,
      rating: rating.rating ?? 1200,
      highest_rating: rating.highest_rating ?? 1200,
      rating_games_played: rating.games_played ?? 0,
      rating_wins: rating.wins ?? 0,
      rating_losses: rating.losses ?? 0,
      rating_draws: rating.draws ?? 0,
    };
  }

  async function query(rawSql, params = []) {
    const sql = String(rawSql || "").replace(/\s+/g, " ").trim();
    const upper = sql.toUpperCase();

    // Transaction control
    if (
      upper === "BEGIN" ||
      upper === "COMMIT" ||
      upper === "ROLLBACK"
    ) {
      return { rows: [], rowCount: 0 };
    }

    // Health check
    if (upper.includes("SELECT NOW()")) {
      return { rows: [{ current_time: nowIso() }], rowCount: 1 };
    }

    // USERS queries
    if (
      upper.includes("FROM USERS U") &&
      upper.includes("WHERE U.CLERK_USER_ID = $1")
    ) {
      const clerkId = params[0];
      const user = Array.from(tables.users.values()).find(
        (u) => u.clerk_user_id === clerkId
      );
      const hydrated = hydrateUser(user);
      return { rows: hydrated ? [hydrated] : [], rowCount: hydrated ? 1 : 0 };
    }

    if (
      upper.includes("FROM USERS U") &&
      upper.includes("LOWER(U.USERNAME) = LOWER($1)")
    ) {
      const target = String(params[0] || "").toLowerCase();
      const user = Array.from(tables.users.values()).find(
        (u) => String(u.username || "").toLowerCase() === target
      );
      const hydrated = hydrateUser(user);
      return { rows: hydrated ? [hydrated] : [], rowCount: hydrated ? 1 : 0 };
    }

    if (
      upper.includes("FROM USERS U") &&
      upper.includes("ILIKE $2")
    ) {
      const currentUserId = params[0];
      const pattern = String(params[1] || "").replace(/%/g, "").toLowerCase();
      const exact = String(params[2] || "").toLowerCase();
      const matches = Array.from(tables.users.values())
        .filter((u) => {
          if (u.id === currentUserId) return false;
          return (
            String(u.username || "").toLowerCase().includes(pattern) ||
            String(u.display_name || "").toLowerCase().includes(pattern)
          );
        })
        .sort((a, b) => {
          const aExact = String(a.username || "").toLowerCase() === exact ? 0 : 1;
          const bExact = String(b.username || "").toLowerCase() === exact ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
          return String(a.username || "").localeCompare(String(b.username || ""));
        })
        .slice(0, 20)
        .map((u) => {
          const r = tables.ratings.get(u.id) || {};
          return {
            id: u.id,
            clerk_user_id: u.clerk_user_id,
            username: u.username,
            display_name: u.display_name,
            country: u.country,
            avatar_url: u.avatar_url,
            rating: r.rating ?? 1200,
            games_played: r.games_played ?? 0,
            wins: r.wins ?? 0,
            losses: r.losses ?? 0,
            draws: r.draws ?? 0,
          };
        });
      return { rows: matches, rowCount: matches.length };
    }

    if (upper.startsWith("SELECT * FROM USERS WHERE ID = $1")) {
      const u = tables.users.get(params[0]);
      return { rows: u ? [u] : [], rowCount: u ? 1 : 0 };
    }

    if (
      upper.startsWith("SELECT * FROM USERS WHERE LOWER(USERNAME) = LOWER($1)")
    ) {
      const target = String(params[0] || "").toLowerCase();
      const u = Array.from(tables.users.values()).find(
        (item) => String(item.username || "").toLowerCase() === target
      );
      return { rows: u ? [u] : [], rowCount: u ? 1 : 0 };
    }

    if (upper.startsWith("INSERT INTO USERS")) {
      const ts = nowIso();
      const user = {
        id: uuid(),
        clerk_user_id: params[0],
        username: params[1],
        display_name: params[2],
        country: params[3] ?? null,
        avatar_url: params[4] ?? null,
        is_active: true,
        created_at: ts,
        updated_at: ts,
      };
      tables.users.set(user.id, user);
      return { rows: [user], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE USERS SET")) {
      const userId = params[params.length - 1];
      const user = tables.users.get(userId);
      if (!user) return { rows: [], rowCount: 0 };
      const setPart = sql.slice(
        sql.toUpperCase().indexOf("SET ") + 4,
        sql.toUpperCase().indexOf(" WHERE ")
      );
      const assignments = setPart.split(",").map((s) => s.trim());
      for (const assign of assignments) {
        const match = assign.match(/^(\w+)\s*=\s*\$(\d+)$/);
        if (match) {
          user[match[1]] = params[Number(match[2]) - 1];
        }
      }
      user.updated_at = nowIso();
      return { rows: [user], rowCount: 1 };
    }

    // PROFILES & RATINGS
    if (upper.startsWith("INSERT INTO PROFILES")) {
      const userId = params[0];
      if (!tables.profiles.has(userId)) {
        const ts = nowIso();
        tables.profiles.set(userId, {
          user_id: userId,
          bio: null,
          current_streak: 0,
          best_streak: 0,
          games_played: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          created_at: ts,
          updated_at: ts,
        });
      }
      return { rows: [], rowCount: 1 };
    }

    if (upper.startsWith("INSERT INTO RATINGS")) {
      const userId = params[0];
      if (!tables.ratings.has(userId)) {
        tables.ratings.set(userId, {
          user_id: userId,
          rating: 1200,
          highest_rating: 1200,
          games_played: 0,
          wins: 0,
          losses: 0,
          draws: 0,
          updated_at: nowIso(),
        });
      }
      return { rows: [], rowCount: 1 };
    }

    if (upper.startsWith("SELECT RATING FROM RATINGS WHERE USER_ID = $1")) {
      const r = tables.ratings.get(params[0]);
      return {
        rows: r ? [{ rating: r.rating }] : [],
        rowCount: r ? 1 : 0,
      };
    }

    if (upper.startsWith("SELECT * FROM RATINGS WHERE USER_ID = $1")) {
      const r = tables.ratings.get(params[0]);
      return { rows: r ? [r] : [], rowCount: r ? 1 : 0 };
    }

    if (upper.startsWith("UPDATE RATINGS SET")) {
      const r = tables.ratings.get(params[0]) || { user_id: params[0] };
      r.rating = params[1];
      r.highest_rating = params[2];
      r.games_played = params[3];
      r.wins = params[4];
      r.losses = params[5];
      r.draws = params[6];
      r.updated_at = nowIso();
      tables.ratings.set(params[0], r);
      return { rows: [r], rowCount: 1 };
    }

    if (upper.startsWith("SELECT * FROM PROFILES WHERE USER_ID = $1")) {
      const p = tables.profiles.get(params[0]);
      return { rows: p ? [p] : [], rowCount: p ? 1 : 0 };
    }

    if (upper.startsWith("UPDATE PROFILES SET")) {
      const p = tables.profiles.get(params[0]) || { user_id: params[0], bio: null, created_at: nowIso() };
      p.current_streak = params[1];
      p.best_streak = params[2];
      p.games_played = params[3];
      p.wins = params[4];
      p.losses = params[5];
      p.draws = params[6];
      p.updated_at = nowIso();
      tables.profiles.set(params[0], p);
      return { rows: [p], rowCount: 1 };
    }

    if (upper.startsWith("INSERT INTO RATING_HISTORY")) {
      const entry = {
        id: uuid(),
        user_id: params[0],
        game_id: params[1],
        previous_rating: params[2],
        rating_change: params[3],
        new_rating: params[4],
        created_at: nowIso(),
      };
      tables.rating_history.push(entry);
      return { rows: [entry], rowCount: 1 };
    }

    if (upper.includes("FROM RATING_HISTORY") && upper.includes("USER_ID = $1")) {
      const rows = tables.rating_history
        .filter((h) => h.user_id === params[0])
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 15);
      return { rows, rowCount: rows.length };
    }

    // CHALLENGES
    if (upper.startsWith("INSERT INTO GAME_CHALLENGES")) {
      const ts = nowIso();
      const challenge = {
        id: uuid(),
        challenger_user_id: params[0],
        challenged_user_id: params[1],
        game_id: null,
        status: "pending",
        color_preference: params[2] || "random",
        time_control_seconds: params[3] ?? null,
        created_at: ts,
        updated_at: ts,
      };
      tables.game_challenges.set(challenge.id, challenge);
      return { rows: [challenge], rowCount: 1 };
    }

    if (
      upper.includes("FROM GAME_CHALLENGES C") &&
      upper.includes("WHERE C.ID = $1")
    ) {
      const c = tables.game_challenges.get(params[0]);
      if (!c) return { rows: [], rowCount: 0 };
      const challenger = tables.users.get(c.challenger_user_id) || {};
      const challenged = tables.users.get(c.challenged_user_id) || {};
      const cr = tables.ratings.get(c.challenger_user_id) || {};
      const dr = tables.ratings.get(c.challenged_user_id) || {};
      return {
        rows: [
          {
            ...c,
            challenger_username: challenger.username,
            challenger_display_name: challenger.display_name,
            challenger_avatar_url: challenger.avatar_url,
            challenged_username: challenged.username,
            challenged_display_name: challenged.display_name,
            challenged_avatar_url: challenged.avatar_url,
            challenger_rating: cr.rating ?? 1200,
            challenged_rating: dr.rating ?? 1200,
          },
        ],
        rowCount: 1,
      };
    }

    if (
      upper.startsWith("SELECT * FROM GAME_CHALLENGES WHERE CHALLENGER_USER_ID = $1")
    ) {
      const found = Array.from(tables.game_challenges.values()).find(
        (c) =>
          c.challenger_user_id === params[0] &&
          c.challenged_user_id === params[1] &&
          c.status === "pending"
      );
      return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
    }

    if (upper.includes("WHERE C.CHALLENGED_USER_ID = $1")) {
      const rows = Array.from(tables.game_challenges.values())
        .filter((c) => c.challenged_user_id === params[0] && c.status === "pending")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((c) => {
          const u = tables.users.get(c.challenger_user_id) || {};
          const r = tables.ratings.get(c.challenger_user_id) || {};
          return {
            ...c,
            username: u.username,
            display_name: u.display_name,
            avatar_url: u.avatar_url,
            rating: r.rating ?? 1200,
          };
        });
      return { rows, rowCount: rows.length };
    }

    if (upper.includes("WHERE C.CHALLENGER_USER_ID = $1")) {
      const rows = Array.from(tables.game_challenges.values())
        .filter((c) => c.challenger_user_id === params[0] && c.status === "pending")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((c) => {
          const u = tables.users.get(c.challenged_user_id) || {};
          const r = tables.ratings.get(c.challenged_user_id) || {};
          return {
            ...c,
            username: u.username,
            display_name: u.display_name,
            avatar_url: u.avatar_url,
            rating: r.rating ?? 1200,
          };
        });
      return { rows, rowCount: rows.length };
    }

    if (
      upper.startsWith("UPDATE GAME_CHALLENGES SET") &&
      upper.includes("GAME_ID = $2")
    ) {
      const c = tables.game_challenges.get(params[0]);
      if (!c) return { rows: [], rowCount: 0 };
      c.game_id = params[1];
      c.status = "accepted";
      c.updated_at = nowIso();
      return { rows: [c], rowCount: 1 };
    }

    if (upper.startsWith("UPDATE GAME_CHALLENGES SET")) {
      const c = tables.game_challenges.get(params[0]);
      if (!c) return { rows: [], rowCount: 0 };
      c.status = params[1];
      c.updated_at = nowIso();
      return { rows: [c], rowCount: 1 };
    }

    // MATCHMAKING QUEUE
    if (upper.startsWith("INSERT INTO MATCHMAKING_QUEUE")) {
      const ts = nowIso();
      const entry = {
        user_id: params[0],
        rating: params[1],
        search_range: params[2],
        time_control_seconds: params[3] ?? null,
        color_preference: params[4] || "random",
        status: "searching",
        joined_at: ts,
        updated_at: ts,
      };
      tables.matchmaking_queue.set(entry.user_id, entry);
      return { rows: [entry], rowCount: 1 };
    }

    if (upper.startsWith("DELETE FROM MATCHMAKING_QUEUE WHERE USER_ID = $1")) {
      const deleted = tables.matchmaking_queue.delete(params[0]);
      return { rows: [], rowCount: deleted ? 1 : 0 };
    }

    if (
      upper.startsWith("DELETE FROM MATCHMAKING_QUEUE WHERE USER_ID IN ($1, $2)")
    ) {
      tables.matchmaking_queue.delete(params[0]);
      tables.matchmaking_queue.delete(params[1]);
      return { rows: [], rowCount: 2 };
    }

    if (upper.startsWith("SELECT * FROM MATCHMAKING_QUEUE WHERE USER_ID = $1")) {
      const e = tables.matchmaking_queue.get(params[0]);
      return { rows: e ? [e] : [], rowCount: e ? 1 : 0 };
    }

    if (upper.includes("FROM MATCHMAKING_QUEUE WHERE STATUS = 'SEARCHING'")) {
      const [userId, rating, searchRange, timeControl, colorPref] = params;
      const candidates = Array.from(tables.matchmaking_queue.values())
        .filter((e) => {
          if (e.status !== "searching" || e.user_id === userId) return false;
          if (Math.abs(e.rating - rating) > searchRange) return false;
          if (timeControl !== null && e.time_control_seconds !== timeControl) {
            return false;
          }
          if (
            e.color_preference !== "random" &&
            colorPref !== "random" &&
            e.color_preference === colorPref
          ) {
            return false;
          }
          return true;
        })
        .sort((a, b) => {
          const diff = Math.abs(a.rating - rating) - Math.abs(b.rating - rating);
          if (diff !== 0) return diff;
          return a.joined_at.localeCompare(b.joined_at);
        });
      return {
        rows: candidates[0] ? [candidates[0]] : [],
        rowCount: candidates[0] ? 1 : 0,
      };
    }

    if (upper.startsWith("UPDATE MATCHMAKING_QUEUE SET")) {
      for (const id of params) {
        const entry = tables.matchmaking_queue.get(id);
        if (entry) {
          entry.status = "matched";
          entry.updated_at = nowIso();
        }
      }
      return { rows: [], rowCount: 2 };
    }

    // GAMES
    if (upper.startsWith("INSERT INTO GAMES")) {
      const ts = nowIso();
      const game = {
        id: uuid(),
        public_id: params[0],
        game_type: params[1] || "casual",
        status: params[2],
        phase: params[3],
        current_player: params[4],
        board_state:
          typeof params[5] === "string" ? JSON.parse(params[5]) : params[5],
        game_state:
          typeof params[6] === "string" ? JSON.parse(params[6]) : params[6],
        time_control_seconds: params[9] ?? null,
        player_one_time_ms: params[10] ?? null,
        player_two_time_ms: params[11] ?? null,
        move_number: params[7] ?? 0,
        winner_user_id: null,
        result_reason: null,
        started_at: params[8] ?? ts,
        finished_at: null,
        created_at: ts,
        updated_at: ts,
      };
      tables.games.set(game.public_id, game);
      return { rows: [game], rowCount: 1 };
    }

    if (upper.startsWith("INSERT INTO GAME_PLAYERS")) {
      const ts = nowIso();
      tables.game_players.push(
        {
          game_id: params[0],
          user_id: params[1],
          player_number: 1,
          color: "white",
          joined_at: ts,
        },
        {
          game_id: params[0],
          user_id: params[2],
          player_number: 2,
          color: "black",
          joined_at: ts,
        }
      );
      return { rows: [], rowCount: 2 };
    }

    if (upper.startsWith("SELECT * FROM GAME_PLAYERS WHERE GAME_ID = $1")) {
      const rows = tables.game_players.filter((gp) => gp.game_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("SELECT * FROM GAMES WHERE PUBLIC_ID = $1")) {
      const g = tables.games.get(params[0]);
      return { rows: g ? [g] : [], rowCount: g ? 1 : 0 };
    }

    if (upper.startsWith("UPDATE GAMES SET")) {
      const g = tables.games.get(params[0]);
      if (!g) return { rows: [], rowCount: 0 };
      g.status = params[1];
      g.phase = params[2];
      g.current_player = params[3];
      g.board_state =
        typeof params[4] === "string" ? JSON.parse(params[4]) : params[4];
      g.game_state =
        typeof params[5] === "string" ? JSON.parse(params[5]) : params[5];
      g.move_number = params[6];
      g.finished_at = params[7];
      if (params.length > 8 && params[8] !== undefined) {
        g.winner_user_id = params[8];
      }
      if (params.length > 9 && params[9] !== undefined) {
        g.result_reason = params[9];
      }
      g.updated_at = nowIso();
      return { rows: [g], rowCount: 1 };
    }

    if (upper.startsWith("INSERT INTO GAME_MOVES")) {
      const move = {
        id: tables.game_moves.length + 1,
        game_id: params[0],
        move_number: params[1],
        user_id: params[2],
        action_type: params[3],
        action_data: params[4],
        created_at: nowIso(),
      };
      tables.game_moves.push(move);
      return { rows: [move], rowCount: 1 };
    }

    if (upper.startsWith("DELETE FROM GAMES WHERE PUBLIC_ID = $1")) {
      const g = tables.games.get(params[0]);
      if (!g) return { rows: [], rowCount: 0 };
      tables.games.delete(params[0]);
      tables.game_players = tables.game_players.filter(
        (gp) => gp.game_id !== g.id
      );
      return { rows: [{ public_id: params[0] }], rowCount: 1 };
    }

    if (upper.startsWith("SELECT * FROM GAMES ORDER BY CREATED_AT DESC")) {
      const rows = Array.from(tables.games.values()).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      return { rows, rowCount: rows.length };
    }

    if (
      upper.includes("FROM GAMES G") &&
      upper.includes("WHERE G.STATUS IN ('WAITING', 'ACTIVE')")
    ) {
      const userId = params[0];
      const rows = [];
      for (const g of tables.games.values()) {
        if (g.status !== "waiting" && g.status !== "active") continue;
        const me = tables.game_players.find(
          (gp) => gp.game_id === g.id && gp.user_id === userId
        );
        if (!me) continue;
        const other = tables.game_players.find(
          (gp) => gp.game_id === g.id && gp.user_id !== userId
        );
        const opp = other ? tables.users.get(other.user_id) || {} : {};
        const oppRating = other ? tables.ratings.get(other.user_id) || {} : {};
        rows.push({
          ...g,
          my_player_number: me.player_number,
          my_color: me.color,
          opponent_id: opp.id ?? null,
          opponent_username: opp.username ?? "opponent",
          opponent_display_name: opp.display_name ?? "Opponent",
          opponent_avatar_url: opp.avatar_url ?? null,
          opponent_rating: oppRating.rating ?? 1200,
        });
      }
      rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return { rows, rowCount: rows.length };
    }

    return { rows: [], rowCount: 0 };
  }

  return {
    query,
    connect: async () => ({
      query,
      release: () => {},
    }),
    end: async () => {},
    on: () => {},
  };
}

let pool;

if (isMockDatabase) {
  pool = createInMemoryPool();
} else {
  pool = new Pool({
    connectionString: env.databaseUrl,
    ssl: {
      rejectUnauthorized: false,
    },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on("connect", () => {
    console.log("[DATABASE] PostgreSQL client connected.");
  });

  pool.on("error", (error) => {
    console.error("[DATABASE] Unexpected PostgreSQL pool error:", error);
  });
}

async function testDatabaseConnection() {
  const result = await pool.query("SELECT NOW() AS current_time");
  return result.rows[0];
}

async function closeDatabaseConnection() {
  await pool.end();
  console.log("[DATABASE] Connection pool closed.");
}

module.exports = {
  pool,
  isMockDatabase,
  testDatabaseConnection,
  closeDatabaseConnection,
};