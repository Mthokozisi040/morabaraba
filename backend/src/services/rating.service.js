const { pool } = require("../config/database");

const K_FACTOR = 32;

function calculateExpectedScore(playerRating, opponentRating) {
  return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
}

function calculateEloChanges(whiteRating, blackRating, result) {
  // result: "white" | "black" | "draw"
  const whiteScore = result === "white" ? 1 : result === "draw" ? 0.5 : 0;
  const blackScore = 1 - whiteScore;

  const whiteExpected = calculateExpectedScore(whiteRating, blackRating);
  const blackExpected = calculateExpectedScore(blackRating, whiteRating);

  const whiteChange = Math.round(K_FACTOR * (whiteScore - whiteExpected));
  const blackChange = Math.round(K_FACTOR * (blackScore - blackExpected));

  return {
    white: {
      previousRating: whiteRating,
      change: whiteChange,
      newRating: Math.max(100, whiteRating + whiteChange),
    },
    black: {
      previousRating: blackRating,
      change: blackChange,
      newRating: Math.max(100, blackRating + blackChange),
    },
  };
}

async function getOrInitRatingRow(client, userId) {
  await client.query(
    `INSERT INTO ratings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await client.query(
    `SELECT * FROM ratings WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  return res.rows[0] || {
    user_id: userId,
    rating: 1200,
    highest_rating: 1200,
    games_played: 0,
    wins: 0,
    losses: 0,
    draws: 0,
  };
}

async function getOrInitProfileRow(client, userId) {
  await client.query(
    `INSERT INTO profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [userId]
  );
  const res = await client.query(
    `SELECT * FROM profiles WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  return res.rows[0] || {
    user_id: userId,
    current_streak: 0,
    best_streak: 0,
    games_played: 0,
    wins: 0,
    losses: 0,
    draws: 0,
  };
}

async function recordFinishedGameResult({ gameRecord, state }) {
  if (!gameRecord?.id) return null;
  if (state.status !== "finished" && state.status !== "draw") return null;

  const whiteClerk = state.players?.white;
  const blackClerk = state.players?.black;
  if (!whiteClerk || !blackClerk) return null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const playersRes = await client.query(
      `SELECT * FROM game_players WHERE game_id = $1`,
      [gameRecord.id]
    );
    const whiteLink = playersRes.rows.find((p) => p.color === "white");
    const blackLink = playersRes.rows.find((p) => p.color === "black");
    if (!whiteLink || !blackLink) {
      await client.query("ROLLBACK");
      return null;
    }

    const whiteUserId = whiteLink.user_id;
    const blackUserId = blackLink.user_id;
    const outcome = state.status === "draw" ? "draw" : state.winner;
    const winnerUserId =
      outcome === "white"
        ? whiteUserId
        : outcome === "black"
        ? blackUserId
        : null;

    const isRated = (state.gameType || gameRecord.game_type) === "rated";

    const whiteRatingRow = await getOrInitRatingRow(client, whiteUserId);
    const blackRatingRow = await getOrInitRatingRow(client, blackUserId);
    const whiteProfile = await getOrInitProfileRow(client, whiteUserId);
    const blackProfile = await getOrInitProfileRow(client, blackUserId);

    const whiteWin = outcome === "white" ? 1 : 0;
    const whiteLoss = outcome === "black" ? 1 : 0;
    const whiteDraw = outcome === "draw" ? 1 : 0;

    const blackWin = outcome === "black" ? 1 : 0;
    const blackLoss = outcome === "white" ? 1 : 0;
    const blackDraw = outcome === "draw" ? 1 : 0;

    const whiteStreak = whiteWin ? (whiteProfile.current_streak || 0) + 1 : 0;
    const whiteBestStreak = Math.max(whiteProfile.best_streak || 0, whiteStreak);
    const blackStreak = blackWin ? (blackProfile.current_streak || 0) + 1 : 0;
    const blackBestStreak = Math.max(blackProfile.best_streak || 0, blackStreak);

    // Update profile win/loss/draw totals and streaks for all completed games
    await client.query(
      `UPDATE profiles SET current_streak = $2, best_streak = $3, games_played = $4, wins = $5, losses = $6, draws = $7, updated_at = NOW() WHERE user_id = $1`,
      [
        whiteUserId,
        whiteStreak,
        whiteBestStreak,
        (whiteProfile.games_played || 0) + 1,
        (whiteProfile.wins || 0) + whiteWin,
        (whiteProfile.losses || 0) + whiteLoss,
        (whiteProfile.draws || 0) + whiteDraw,
      ]
    );
    await client.query(
      `UPDATE profiles SET current_streak = $2, best_streak = $3, games_played = $4, wins = $5, losses = $6, draws = $7, updated_at = NOW() WHERE user_id = $1`,
      [
        blackUserId,
        blackStreak,
        blackBestStreak,
        (blackProfile.games_played || 0) + 1,
        (blackProfile.wins || 0) + blackWin,
        (blackProfile.losses || 0) + blackLoss,
        (blackProfile.draws || 0) + blackDraw,
      ]
    );

    let ratingChanges = null;
    if (isRated) {
      ratingChanges = calculateEloChanges(
        whiteRatingRow.rating ?? 1200,
        blackRatingRow.rating ?? 1200,
        outcome
      );

      await client.query(
        `UPDATE ratings SET rating = $2, highest_rating = $3, games_played = $4, wins = $5, losses = $6, draws = $7, updated_at = NOW() WHERE user_id = $1`,
        [
          whiteUserId,
          ratingChanges.white.newRating,
          Math.max(whiteRatingRow.highest_rating ?? 1200, ratingChanges.white.newRating),
          (whiteRatingRow.games_played || 0) + 1,
          (whiteRatingRow.wins || 0) + whiteWin,
          (whiteRatingRow.losses || 0) + whiteLoss,
          (whiteRatingRow.draws || 0) + whiteDraw,
        ]
      );
      await client.query(
        `UPDATE ratings SET rating = $2, highest_rating = $3, games_played = $4, wins = $5, losses = $6, draws = $7, updated_at = NOW() WHERE user_id = $1`,
        [
          blackUserId,
          ratingChanges.black.newRating,
          Math.max(blackRatingRow.highest_rating ?? 1200, ratingChanges.black.newRating),
          (blackRatingRow.games_played || 0) + 1,
          (blackRatingRow.wins || 0) + blackWin,
          (blackRatingRow.losses || 0) + blackLoss,
          (blackRatingRow.draws || 0) + blackDraw,
        ]
      );

      await client.query(
        `INSERT INTO rating_history (user_id, game_id, previous_rating, rating_change, new_rating) VALUES ($1, $2, $3, $4, $5)`,
        [
          whiteUserId,
          gameRecord.id,
          ratingChanges.white.previousRating,
          ratingChanges.white.change,
          ratingChanges.white.newRating,
        ]
      );
      await client.query(
        `INSERT INTO rating_history (user_id, game_id, previous_rating, rating_change, new_rating) VALUES ($1, $2, $3, $4, $5)`,
        [
          blackUserId,
          gameRecord.id,
          ratingChanges.black.previousRating,
          ratingChanges.black.change,
          ratingChanges.black.newRating,
        ]
      );
    }

    await client.query("COMMIT");
    return { winnerUserId, ratingChanges };
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[RATING] Failed to update match results:", error.message);
    return null;
  } finally {
    client.release();
  }
}

module.exports = {
  calculateEloChanges,
  recordFinishedGameResult,
};
