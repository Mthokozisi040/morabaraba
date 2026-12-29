// backend/src/config/database.js
const crypto = require("crypto");
const { Pool } = require("pg");
const env = require("./env");

const isMockDatabase = !env.databaseUrl;

const DEFAULT_TOURNAMENTS = [
  {
    id: "tourn-savanna-open",
    name: "Savanna Open Championship",
    format: "Swiss · 5 rounds",
    time_control: "10 min",
    start_date: "2027-01-09T14:00:00Z",
    status: "Open",
    max_players: 64,
    description: "Open championship welcoming players across Southern Africa and worldwide.",
    seedMembers: ["seed-thabo", "seed-kagiso", "seed-naledi"],
  },
  {
    id: "tourn-weekend-blitz",
    name: "Weekend Blitz Arena",
    format: "Arena · 60 min",
    time_control: "3 min",
    start_date: "2027-01-03T18:00:00Z",
    status: "Open",
    max_players: 128,
    description: "Fast-paced 3-minute blitz battles for quick tactical sharpening.",
    seedMembers: ["seed-kagiso", "seed-lerato"],
  },
  {
    id: "tourn-grand-align",
    name: "Southern Africa Masters",
    format: "Knockout · 16 players",
    time_control: "15 min",
    start_date: "2027-01-18T16:00:00Z",
    status: "Upcoming",
    max_players: 16,
    description: "Invitational bracket featuring top rated Morabaraba tacticians.",
    seedMembers: ["seed-thabo", "seed-naledi", "seed-sipho"],
  },
];

const DEFAULT_CLUBS = [
  {
    id: "club-jozi-tacticians",
    name: "Johannesburg Tacticians",
    region: "South Africa",
    description: "Weekly strategy sessions, double-mill study, and friendly ladders.",
    seedMembers: ["seed-thabo", "seed-naledi", "seed-lerato"],
  },
  {
    id: "club-gaborone-guild",
    name: "Gaborone Board Guild",
    region: "Botswana",
    description: "Dedicated to classic diagonal Morabaraba and endgame precision.",
    seedMembers: ["seed-kagiso", "seed-sipho"],
  },
  {
    id: "club-maseru-masters",
    name: "Maseru Heritage Club",
    region: "Lesotho",
    description: "Teaching new players traditional rules and hosting monthly opens.",
    seedMembers: ["seed-thabo", "seed-kagiso", "seed-amara"],
  },
  {
    id: "club-world-endgame",
    name: "Flying Phase Specialists",
    region: "International",
    description: "Focused on three-piece flying escapes and zugzwang traps.",
    seedMembers: ["seed-lerato", "seed-amara"],
  },
];

const DEFAULT_ACHIEVEMENTS = [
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

const SEED_PLAYERS = [
  { id: "seed-thabo", clerk: "user_seed_thabo", username: "thabo_m", display_name: "Thabo Mokoena", country: "South Africa", rating: 1842, wins: 49, losses: 14, draws: 5, streak: 4, bestStreak: 9 },
  { id: "seed-kagiso", clerk: "user_seed_kagiso", username: "kagiso_k", display_name: "Kagiso Kgosi", country: "Botswana", rating: 1795, wins: 37, losses: 13, draws: 4, streak: 2, bestStreak: 7 },
  { id: "seed-naledi", clerk: "user_seed_naledi", username: "naledi_s", display_name: "Naledi Sithole", country: "South Africa", rating: 1730, wins: 39, losses: 18, draws: 4, streak: 1, bestStreak: 6 },
  { id: "seed-lerato", clerk: "user_seed_lerato", username: "lerato_p", display_name: "Lerato Phiri", country: "Lesotho", rating: 1684, wins: 26, losses: 14, draws: 3, streak: 3, bestStreak: 5 },
  { id: "seed-sipho", clerk: "user_seed_sipho", username: "sipho_n", display_name: "Sipho Nkosi", country: "Zimbabwe", rating: 1612, wins: 22, losses: 15, draws: 2, streak: 0, bestStreak: 4 },
  { id: "seed-amara", clerk: "user_seed_amara", username: "amara_d", display_name: "Amara Diallo", country: "Senegal", rating: 1558, wins: 18, losses: 12, draws: 2, streak: 1, bestStreak: 4 },
];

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
    tournaments: new Map(),
    tournament_participants: [],
    clubs: new Map(),
    club_members: [],
    achievements: new Map(),
    user_achievements: [],
    notifications: new Map(),
  };

  const initTs = new Date().toISOString();

  for (const sp of SEED_PLAYERS) {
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
      current_streak: sp.streak,
      best_streak: sp.bestStreak,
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

  for (const t of DEFAULT_TOURNAMENTS) {
    tables.tournaments.set(t.id, {
      id: t.id,
      name: t.name,
      format: t.format,
      time_control: t.time_control,
      start_date: t.start_date,
      status: t.status,
      max_players: t.max_players,
      description: t.description,
      created_at: initTs,
    });
    for (const userId of t.seedMembers) {
      tables.tournament_participants.push({
        tournament_id: t.id,
        user_id: userId,
        joined_at: initTs,
      });
    }
  }

  for (const c of DEFAULT_CLUBS) {
    tables.clubs.set(c.id, {
      id: c.id,
      name: c.name,
      region: c.region,
      description: c.description,
      created_at: initTs,
    });
    for (const userId of c.seedMembers) {
      tables.club_members.push({
        club_id: c.id,
        user_id: userId,
        role: "member",
        joined_at: initTs,
      });
    }
  }

  for (const a of DEFAULT_ACHIEVEMENTS) {
    tables.achievements.set(a.id, { ...a });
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
      games_played: profile.games_played ?? rating.games_played ?? 0,
      wins: profile.wins ?? rating.wins ?? 0,
      losses: profile.losses ?? rating.losses ?? 0,
      draws: profile.draws ?? rating.draws ?? 0,
      rating: rating.rating ?? 1200,
      highest_rating: rating.highest_rating ?? rating.rating ?? 1200,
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
    if (upper === "BEGIN" || upper === "COMMIT" || upper === "ROLLBACK") {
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

    if (upper.includes("FROM USERS U") && upper.includes("ILIKE $2")) {
      const currentUserId = params[0];
      const pattern = String(params[1] || "").replace(/%/g, "").toLowerCase();
      const exact = String(params[2] || "").toLowerCase();
      const matches = Array.from(tables.users.values())
        .filter((u) => {
          if (currentUserId && u.id === currentUserId) return false;
          if (!pattern) return true;
          return (
            String(u.username || "").toLowerCase().includes(pattern) ||
            String(u.display_name || "").toLowerCase().includes(pattern) ||
            String(u.country || "").toLowerCase().includes(pattern)
          );
        })
        .sort((a, b) => {
          const aExact = String(a.username || "").toLowerCase() === exact ? 0 : 1;
          const bExact = String(b.username || "").toLowerCase() === exact ? 0 : 1;
          if (aExact !== bExact) return aExact - bExact;
          return String(a.username || "").localeCompare(String(b.username || ""));
        })
        .slice(0, 50)
        .map((u) => hydrateUser(u));
      return { rows: matches, rowCount: matches.length };
    }

    // Leaderboards listing
    if (
      upper.includes("FROM USERS U") &&
      upper.includes("ORDER BY RATING DESC")
    ) {
      const countryFilter = params[0] ? String(params[0]).toLowerCase() : null;
      const limit = Number(params[1]) || 50;
      const rows = Array.from(tables.users.values())
        .map((u) => hydrateUser(u))
        .filter((u) => {
          if (!countryFilter) return true;
          return String(u.country || "").toLowerCase() === countryFilter;
        })
        .sort((a, b) => {
          const rDiff = (b.rating ?? 1200) - (a.rating ?? 1200);
          if (rDiff !== 0) return rDiff;
          return (b.wins ?? 0) - (a.wins ?? 0);
        })
        .slice(0, limit);
      return { rows, rowCount: rows.length };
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

    if (upper.startsWith("UPDATE PROFILES SET BIO = $2")) {
      const userId = params[0];
      const p = tables.profiles.get(userId) || {
        user_id: userId,
        bio: null,
        current_streak: 0,
        best_streak: 0,
        games_played: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        created_at: nowIso(),
      };
      p.bio = params[1];
      p.updated_at = nowIso();
      tables.profiles.set(userId, p);
      return { rows: [p], rowCount: 1 };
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
      return { rows: r ? [{ rating: r.rating }] : [], rowCount: r ? 1 : 0 };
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
      const p = tables.profiles.get(params[0]) || {
        user_id: params[0],
        bio: null,
        created_at: nowIso(),
      };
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

    // TOURNAMENTS
    if (upper.includes("FROM TOURNAMENTS") && upper.includes("WHERE ID = $1")) {
      const t = tables.tournaments.get(params[0]);
      if (!t) return { rows: [], rowCount: 0 };
      const members = tables.tournament_participants.filter(
        (tp) => tp.tournament_id === t.id
      );
      return {
        rows: [{ ...t, registered_count: members.length }],
        rowCount: 1,
      };
    }

    if (upper.includes("FROM TOURNAMENTS")) {
      const rows = Array.from(tables.tournaments.values()).map((t) => {
        const count = tables.tournament_participants.filter(
          (tp) => tp.tournament_id === t.id
        ).length;
        return { ...t, registered_count: count };
      });
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("SELECT * FROM TOURNAMENT_PARTICIPANTS")) {
      const rows = upper.includes("USER_ID = $2")
        ? tables.tournament_participants.filter(
            (tp) => tp.tournament_id === params[0] && tp.user_id === params[1]
          )
        : upper.includes("TOURNAMENT_ID = $1")
        ? tables.tournament_participants.filter(
            (tp) => tp.tournament_id === params[0]
          )
        : tables.tournament_participants.filter((tp) => tp.user_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("INSERT INTO TOURNAMENT_PARTICIPANTS")) {
      const exists = tables.tournament_participants.some(
        (tp) => tp.tournament_id === params[0] && tp.user_id === params[1]
      );
      if (!exists) {
        tables.tournament_participants.push({
          tournament_id: params[0],
          user_id: params[1],
          joined_at: nowIso(),
        });
      }
      return { rows: [], rowCount: 1 };
    }

    if (upper.startsWith("DELETE FROM TOURNAMENT_PARTICIPANTS")) {
      const before = tables.tournament_participants.length;
      tables.tournament_participants = tables.tournament_participants.filter(
        (tp) => !(tp.tournament_id === params[0] && tp.user_id === params[1])
      );
      return { rows: [], rowCount: before - tables.tournament_participants.length };
    }

    // CLUBS
    if (upper.includes("FROM CLUBS") && upper.includes("WHERE ID = $1")) {
      const c = tables.clubs.get(params[0]);
      if (!c) return { rows: [], rowCount: 0 };
      const count = tables.club_members.filter((m) => m.club_id === c.id).length;
      return { rows: [{ ...c, member_count: count }], rowCount: 1 };
    }

    if (upper.includes("FROM CLUBS")) {
      const rows = Array.from(tables.clubs.values()).map((c) => {
        const count = tables.club_members.filter((m) => m.club_id === c.id).length;
        return { ...c, member_count: count };
      });
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("SELECT * FROM CLUB_MEMBERS")) {
      const rows = upper.includes("USER_ID = $2")
        ? tables.club_members.filter(
            (m) => m.club_id === params[0] && m.user_id === params[1]
          )
        : upper.includes("CLUB_ID = $1")
        ? tables.club_members.filter((m) => m.club_id === params[0])
        : tables.club_members.filter((m) => m.user_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("INSERT INTO CLUB_MEMBERS")) {
      const exists = tables.club_members.some(
        (m) => m.club_id === params[0] && m.user_id === params[1]
      );
      if (!exists) {
        tables.club_members.push({
          club_id: params[0],
          user_id: params[1],
          role: "member",
          joined_at: nowIso(),
        });
      }
      return { rows: [], rowCount: 1 };
    }

    if (upper.startsWith("DELETE FROM CLUB_MEMBERS")) {
      const before = tables.club_members.length;
      tables.club_members = tables.club_members.filter(
        (m) => !(m.club_id === params[0] && m.user_id === params[1])
      );
      return { rows: [], rowCount: before - tables.club_members.length };
    }

    // ACHIEVEMENTS
    if (upper.startsWith("SELECT * FROM ACHIEVEMENTS")) {
      const rows = Array.from(tables.achievements.values());
      return { rows, rowCount: rows.length };
    }

    if (upper.includes("FROM USER_ACHIEVEMENTS WHERE USER_ID = $1")) {
      const rows = tables.user_achievements.filter((ua) => ua.user_id === params[0]);
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("INSERT INTO USER_ACHIEVEMENTS")) {
      const exists = tables.user_achievements.some(
        (ua) => ua.user_id === params[0] && ua.achievement_id === params[1]
      );
      if (!exists) {
        tables.user_achievements.push({
          user_id: params[0],
          achievement_id: params[1],
          unlocked_at: nowIso(),
        });
      }
      return { rows: [], rowCount: 1 };
    }

    // NOTIFICATIONS
    if (upper.startsWith("INSERT INTO NOTIFICATIONS")) {
      const n = {
        id: uuid(),
        user_id: params[0],
        type: params[1] || "system",
        title: params[2],
        body: params[3],
        link: params[4] || null,
        read: false,
        created_at: nowIso(),
      };
      tables.notifications.set(n.id, n);
      return { rows: [n], rowCount: 1 };
    }

    if (upper.includes("FROM NOTIFICATIONS WHERE USER_ID = $1")) {
      const rows = Array.from(tables.notifications.values())
        .filter((n) => n.user_id === params[0])
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 40);
      return { rows, rowCount: rows.length };
    }

    if (
      upper.startsWith("UPDATE NOTIFICATIONS SET READ = TRUE WHERE ID = $1")
    ) {
      const n = tables.notifications.get(params[0]);
      if (!n || n.user_id !== params[1]) return { rows: [], rowCount: 0 };
      n.read = true;
      return { rows: [n], rowCount: 1 };
    }

    if (
      upper.startsWith("UPDATE NOTIFICATIONS SET READ = TRUE WHERE USER_ID = $1")
    ) {
      for (const n of tables.notifications.values()) {
        if (n.user_id === params[0]) n.read = true;
      }
      return { rows: [], rowCount: 1 };
    }

    if (upper.startsWith("DELETE FROM NOTIFICATIONS WHERE ID = $1")) {
      const n = tables.notifications.get(params[0]);
      if (!n || n.user_id !== params[1]) return { rows: [], rowCount: 0 };
      tables.notifications.delete(params[0]);
      return { rows: [n], rowCount: 1 };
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
      upper.startsWith(
        "SELECT * FROM GAME_CHALLENGES WHERE CHALLENGER_USER_ID = $1"
      )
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
        move_number: params[7] ?? 0,
        started_at: params[8] ?? ts,
        time_control_seconds: params[9] ?? null,
        player_one_time_ms: params[10] ?? null,
        player_two_time_ms: params[11] ?? null,
        winner_user_id: null,
        result_reason: null,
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
      if (params.length > 8 && params[8] !== undefined && params[8] !== null) {
        g.winner_user_id = params[8];
      }
      if (params.length > 9 && params[9] !== undefined && params[9] !== null) {
        g.result_reason = params[9];
      }
      if (params.length > 10 && params[10] !== undefined) {
        g.player_one_time_ms = params[10];
      }
      if (params.length > 11 && params[11] !== undefined) {
        g.player_two_time_ms = params[11];
      }
      g.updated_at = nowIso();
      return { rows: [g], rowCount: 1 };
    }

    if (upper.startsWith("INSERT INTO GAME_MOVES")) {
      const existing = tables.game_moves.find(
        (m) => m.game_id === params[0] && m.move_number === params[1]
      );
      if (existing) return { rows: [existing], rowCount: 0 };
      const move = {
        id: tables.game_moves.length + 1,
        game_id: params[0],
        move_number: params[1],
        user_id: params[2],
        action_type: params[3],
        action_data:
          typeof params[4] === "string" ? JSON.parse(params[4]) : params[4],
        elapsed_ms: params[5] ?? null,
        created_at: nowIso(),
      };
      tables.game_moves.push(move);
      return { rows: [move], rowCount: 1 };
    }

    if (upper.includes("FROM GAME_MOVES WHERE GAME_ID = $1")) {
      const rows = tables.game_moves
        .filter((m) => m.game_id === params[0])
        .sort((a, b) => a.move_number - b.move_number);
      return { rows, rowCount: rows.length };
    }

    if (upper.startsWith("DELETE FROM GAMES WHERE PUBLIC_ID = $1")) {
      const g = tables.games.get(params[0]);
      if (!g) return { rows: [], rowCount: 0 };
      tables.games.delete(params[0]);
      tables.game_players = tables.game_players.filter(
        (gp) => gp.game_id !== g.id
      );
      tables.game_moves = tables.game_moves.filter((m) => m.game_id !== g.id);
      return { rows: [{ public_id: params[0] }], rowCount: 1 };
    }

    // Any SELECT ... FROM games ORDER BY created_at DESC (supports both SELECT * and explicit columns)
    if (
      upper.includes("FROM GAMES") &&
      upper.includes("ORDER BY CREATED_AT DESC") &&
      !upper.includes("FROM GAMES G JOIN") &&
      !upper.includes("WHERE G.STATUS IN")
    ) {
      const rows = Array.from(tables.games.values()).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      return { rows, rowCount: rows.length };
    }

    // List user's active or all games
    if (upper.includes("FROM GAMES G")) {
      const userId = params[0];
      const onlyActive = upper.includes("WHERE G.STATUS IN ('WAITING', 'ACTIVE')");
      const rows = [];
      for (const g of tables.games.values()) {
        if (onlyActive && g.status !== "waiting" && g.status !== "active") continue;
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

let activePool;
let pgPool = null;
let usingMemoryFallback = isMockDatabase;

const isLocalDatabaseUrl = /@(?:localhost|127\.0\.0\.1|\:\:1)(?::|\/|$)/i.test(
  env.databaseUrl || ""
);

if (isMockDatabase) {
  activePool = createInMemoryPool();
} else {
  pgPool = new Pool({
    connectionString: env.databaseUrl,
    ssl: isLocalDatabaseUrl
      ? false
      : {
          rejectUnauthorized: false,
        },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 25000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  pgPool.on("connect", () => {
    console.log("[DATABASE] PostgreSQL client connected.");
  });

  pgPool.on("error", (error) => {
    console.error("[DATABASE] Unexpected PostgreSQL pool error:", error.message || error);
  });

  activePool = pgPool;
}

const pool = {
  query: (...args) => activePool.query(...args),
  connect: (...args) => activePool.connect(...args),
  end: (...args) => activePool.end(...args),
  on: (...args) => activePool.on(...args),
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDatabaseMode() {
  if (isMockDatabase) return "memory";
  if (usingMemoryFallback) return "memory-fallback";
  return "postgres";
}

async function testDatabaseConnection() {
  if (isMockDatabase) {
    const result = await activePool.query("SELECT NOW() AS current_time");
    return result.rows[0];
  }

  const maxAttempts = Number(process.env.DB_CONNECT_RETRIES) || 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await pgPool.query("SELECT NOW() AS current_time");
      usingMemoryFallback = false;
      activePool = pgPool;
      return result.rows[0];
    } catch (error) {
      lastError = error;
      console.warn(
        `[DATABASE] Connection attempt ${attempt}/${maxAttempts} failed: ${error.message}`
      );
      if (attempt < maxAttempts) {
        await sleep(attempt * 1500);
      }
    }
  }

  const allowFallback =
    env.nodeEnv !== "production" ||
    String(process.env.ALLOW_MEMORY_FALLBACK || "").toLowerCase() === "true";

  if (allowFallback) {
    console.warn(
      "[DATABASE] Could not reach PostgreSQL after retries. Falling back to in-memory store for this session."
    );
    console.warn(
      "[DATABASE] Tip: Wake your Neon database in the Neon dashboard, check firewall/VPN access to port 5432, or use the pooled Neon URL (-pooler)."
    );
    if (pgPool) {
      pgPool.end().catch(() => {});
      pgPool = null;
    }
    usingMemoryFallback = true;
    activePool = createInMemoryPool();
    const fallbackResult = await activePool.query("SELECT NOW() AS current_time");
    return fallbackResult.rows[0];
  }

  throw lastError;
}

async function closeDatabaseConnection() {
  if (activePool && typeof activePool.end === "function") {
    await activePool.end();
  }
  console.log("[DATABASE] Connection pool closed.");
}

module.exports = {
  pool,
  isMockDatabase,
  getDatabaseMode,
  testDatabaseConnection,
  closeDatabaseConnection,
  DEFAULT_TOURNAMENTS,
  DEFAULT_CLUBS,
  DEFAULT_ACHIEVEMENTS,
  SEED_PLAYERS,
};