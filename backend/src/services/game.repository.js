const {
  pool,
} = require("../config/database");

/*
 * Convert engine state into
 * database columns.
 */
function stateToDatabase(
  game
) {
  return {
    publicId:
      game.gameId,

    status:
      game.status,

    phase:
      game.phase,

    currentPlayer:
      game.currentPlayer,

    boardState:
      game.board,

    gameState:
      game,

    moveNumber:
      game.moveNumber,

    startedAt:
      game.createdAt || null,

    finishedAt:
      game.status ===
        "finished" ||
      game.status ===
        "draw"
        ? game.updatedAt ||
          new Date().toISOString()
        : null,
  };
}

/*
 * Create game + players
 * in one transaction.
 */
async function createGame(
  game,
  {
    whiteUserId,
    blackUserId,
  }
) {
  const client =
    await pool.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const data =
      stateToDatabase(game);

    const gameResult =
      await client.query(
        `
          INSERT INTO games (
            public_id,
            game_type,
            status,
            phase,
            current_player,
            board_state,
            game_state,
            move_number,
            started_at,
            time_control_seconds,
            player_one_time_ms,
            player_two_time_ms
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6::jsonb,
            $7::jsonb,
            $8,
            $9,
            $10,
            $11,
            $12
          )
          RETURNING *;
        `,
        [
          data.publicId,
          game.gameType || "casual",
          data.status,
          data.phase,
          data.currentPlayer,
          JSON.stringify(
            data.boardState
          ),
          JSON.stringify(
            data.gameState
          ),
          data.moveNumber,
          data.startedAt,
          game.timeControl ?? null,
          game.clocks?.whiteMs ?? null,
          game.clocks?.blackMs ?? null,
        ]
      );

    const gameRow =
      gameResult.rows[0];

    await client.query(
      `
        INSERT INTO game_players (
          game_id,
          user_id,
          player_number,
          color
        )
        VALUES
          ($1, $2, 1, 'white'),
          ($1, $3, 2, 'black');
      `,
      [
        gameRow.id,
        whiteUserId,
        blackUserId,
      ]
    );

    await client.query(
      "COMMIT"
    );

    return gameRow;
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    throw error;
  } finally {
    client.release();
  }
}

/*
 * Find game by public ID.
 */
async function findGameByPublicId(
  gameId
) {
  const result =
    await pool.query(
      `
        SELECT *
        FROM games
        WHERE public_id = $1
        LIMIT 1;
      `,
      [gameId]
    );

  return (
    result.rows[0] ||
    null
  );
}

/*
 * Update authoritative game state.
 */
async function updateGame(game, meta = {}) {
  const data = stateToDatabase(game);

  const result = await pool.query(
    `
      UPDATE games
      SET
        status = $2,
        phase = $3,
        current_player = $4,
        board_state = $5::jsonb,
        game_state = $6::jsonb,
        move_number = $7,
        finished_at = $8,
        winner_user_id = COALESCE($9, winner_user_id),
        result_reason = COALESCE($10, result_reason),
        player_one_time_ms = COALESCE($11, player_one_time_ms),
        player_two_time_ms = COALESCE($12, player_two_time_ms),
        updated_at = NOW()
      WHERE public_id = $1
      RETURNING *;
    `,
    [
      data.publicId,
      data.status,
      data.phase,
      data.currentPlayer,
      JSON.stringify(data.boardState),
      JSON.stringify(data.gameState),
      data.moveNumber,
      data.finishedAt,
      meta.winnerUserId ?? null,
      game.resultReason ?? null,
      game.clocks?.whiteMs ?? null,
      game.clocks?.blackMs ?? null,
    ]
  );

  if (!result.rows[0]) {
    throw new Error("Game could not be updated.");
  }

  return result.rows[0];
}

async function recordGameMove({
  gameDbId,
  moveNumber,
  userId,
  actionType,
  actionData,
  elapsedMs = null,
}) {
  if (!gameDbId || !userId || !actionType) return null;
  try {
    const res = await pool.query(
      `
        INSERT INTO game_moves (
          game_id, move_number, user_id, action_type, action_data, elapsed_ms
        )
        VALUES ($1, $2, $3, $4, $5::jsonb, $6)
        ON CONFLICT (game_id, move_number) DO NOTHING
        RETURNING *;
      `,
      [
        gameDbId,
        moveNumber,
        userId,
        actionType,
        JSON.stringify(actionData || {}),
        elapsedMs,
      ]
    );
    return res.rows[0] || null;
  } catch (error) {
    console.warn("[GAME] Move log insert skipped:", error.message);
    return null;
  }
}

async function listMovesForGame(gameDbId) {
  try {
    const res = await pool.query(
      `SELECT id, move_number, user_id, action_type, action_data, elapsed_ms, created_at FROM game_moves WHERE game_id = $1 ORDER BY move_number ASC`,
      [gameDbId]
    );
    return res.rows || [];
  } catch {
    return [];
  }
}

async function listGamesForUser(userId) {
  const res = await pool.query(
    `
      SELECT
        g.id, g.public_id, g.game_type, g.status, g.phase, g.current_player,
        g.move_number, g.time_control_seconds, g.player_one_time_ms,
        g.player_two_time_ms, g.winner_user_id, g.result_reason,
        g.created_at, g.updated_at, g.finished_at, g.game_state,
        me.player_number AS my_player_number,
        me.color AS my_color,
        opponent.id AS opponent_id,
        opponent.username AS opponent_username,
        opponent.display_name AS opponent_display_name,
        opponent.avatar_url AS opponent_avatar_url,
        opponent_rating.rating AS opponent_rating
      FROM games g
      JOIN game_players me ON me.game_id = g.id AND me.user_id = $1
      JOIN game_players other_player ON other_player.game_id = g.id AND other_player.user_id <> $1
      JOIN users opponent ON opponent.id = other_player.user_id
      LEFT JOIN ratings opponent_rating ON opponent_rating.user_id = opponent.id
      ORDER BY g.updated_at DESC
      LIMIT 50
    `,
    [userId]
  );
  return res.rows || [];
}

async function deleteGame(gameId) {
  const result = await pool.query(
    `
      DELETE FROM games
      WHERE public_id = $1
      RETURNING public_id;
    `,
    [gameId]
  );

  return result.rowCount > 0;
}

async function getAllGames() {
  const result = await pool.query(
    `
      SELECT *
      FROM games
      ORDER BY created_at DESC;
    `
  );

  return result.rows;
}

module.exports = {
  createGame,
  findGameByPublicId,
  updateGame,
  recordGameMove,
  listMovesForGame,
  listGamesForUser,
  deleteGame,
  getAllGames,
};