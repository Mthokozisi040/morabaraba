const crypto = require("crypto");
const {
  createInitialState,
  applyAction,
  getLegalMoves,
  getAvailableCaptureTargets,
  getGameSummary,
  ACTIONS,
} = require("morabaraba-game-engine");

const repository =
  require("./game.repository");

const {
  getOrCreateUser,
} = require("./user.service");

const {
  recordFinishedGameResult,
} = require("./rating.service");

const {
  createNotification,
} = require("./notification.service");

const { pool } = require("../config/database");

const ALLOWED_GAME_TYPES = new Set(["casual", "rated", "friend", "custom"]);

function parseTimeControlSeconds(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  }
  const str = String(value).trim().toLowerCase();
  if (!str) return null;
  // Format like "5+3" (minutes + increment)
  const plusMatch = str.match(/^(\d+(?:\.\d+)?)\s*\+\s*(\d+(?:\.\d+)?)$/);
  if (plusMatch) {
    const secs = Math.round(Number(plusMatch[1]) * 60);
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  }
  // Format like "10 min" / "10m"
  const minMatch = str.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)$/);
  if (minMatch) {
    const secs = Math.round(Number(minMatch[1]) * 60);
    return Number.isFinite(secs) && secs > 0 ? secs : null;
  }
  const num = Number(str);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

/*
 * Create a new game.
 *
 * The authenticated creator can choose
 * whether they want White or Black.
 *
 * The opponent is verified through Clerk
 * inside getOrCreateUser().
 */
async function createGame({
  gameId,
  creatorClerkUserId,
  opponentClerkUserId,
  playerColor,
  creatorColor,
  timeControl = null,
  gameType = "casual",
}) {
  const resolvedGameId =
    gameId && String(gameId).trim()
      ? String(gameId).trim()
      : crypto.randomBytes(4).toString("hex").toUpperCase();

  if (!creatorClerkUserId) {
    throw new Error("creatorClerkUserId is required");
  }

  if (!opponentClerkUserId) {
    throw new Error("opponentClerkUserId is required");
  }

  if (creatorClerkUserId === opponentClerkUserId) {
    throw new Error("A player cannot play against themselves.");
  }

  const rawColor = playerColor || creatorColor || "white";
  let resolvedColor = rawColor;
  if (rawColor === "random") {
    resolvedColor = Math.random() >= 0.5 ? "white" : "black";
  }

  if (resolvedColor !== "white" && resolvedColor !== "black") {
    throw new Error("playerColor must be white, black, or random.");
  }

  const existingGame = await repository.findGameByPublicId(resolvedGameId);
  if (existingGame) {
    throw new Error("Game already exists.");
  }

  const creatorUser = await getOrCreateUser(creatorClerkUserId);
  const opponentUser = await getOrCreateUser(opponentClerkUserId);

  let whitePlayerId;
  let blackPlayerId;
  let whiteUserId;
  let blackUserId;

  if (resolvedColor === "white") {
    whitePlayerId = creatorClerkUserId;
    blackPlayerId = opponentClerkUserId;
    whiteUserId = creatorUser.id;
    blackUserId = opponentUser.id;
  } else {
    whitePlayerId = opponentClerkUserId;
    blackPlayerId = creatorClerkUserId;
    whiteUserId = opponentUser.id;
    blackUserId = creatorUser.id;
  }

  const normalizedType = ALLOWED_GAME_TYPES.has(gameType) ? gameType : "casual";
  const timeControlSeconds = parseTimeControlSeconds(timeControl);

  const clocks = timeControlSeconds
    ? {
        whiteMs: timeControlSeconds * 1000,
        blackMs: timeControlSeconds * 1000,
        lastTickAt: Date.now(),
      }
    : null;

  const state = createInitialState({
    gameId: resolvedGameId,
    whitePlayerId,
    blackPlayerId,
    timeControl: timeControlSeconds,
    clocks,
  });

  state.gameType = normalizedType;

  await repository.createGame(state, {
    whiteUserId,
    blackUserId,
  });

  return state;
}

/*
 * Get game from Neon.
 */
async function getGame(
  gameId
) {
  const record =
    await repository.findGameByPublicId(
      gameId
    );

  if (!record) {
    const error =
      new Error(
        "Game not found."
      );

    error.code =
      "GAME_NOT_FOUND";

    throw error;
  }

  const state = {
    ...(record.game_state || {}),
    gameType: record.game_state?.gameType || record.game_type || "casual",
    timeControl:
      record.game_state?.timeControl ?? record.time_control_seconds ?? null,
    resultReason:
      record.game_state?.resultReason || record.result_reason || null,
  };

  return state;
}

async function gameExists(
  gameId
) {
  const record =
    await repository.findGameByPublicId(
      gameId
    );

  return Boolean(record);
}

/*
 * Apply an engine action.
 *
 * This function is intentionally
 * internal to the game service.
 */
async function makeMove(
  gameId,
  action
) {
  const existingRecord =
    await repository.findGameByPublicId(gameId);

  if (!existingRecord) {
    const error = new Error("Game not found.");
    error.code = "GAME_NOT_FOUND";
    throw error;
  }

  const currentState = existingRecord.game_state;
  const wasActive = currentState.status === "active";
  const actingPlayer = action.player || currentState.currentPlayer;
  const now = Date.now();

  let elapsedMs = null;
  let nextClocks = currentState.clocks ? { ...currentState.clocks } : null;
  if (wasActive && nextClocks && action.type !== ACTIONS.RESIGN) {
    const lastTick = Number(nextClocks.lastTickAt || now);
    elapsedMs = Math.max(0, now - lastTick);
    const key = actingPlayer === "white" ? "whiteMs" : "blackMs";
    nextClocks[key] = Math.max(0, Number(nextClocks[key] ?? 0) - elapsedMs);
    nextClocks.lastTickAt = now;

    if (nextClocks[key] === 0) {
      const winner = actingPlayer === "white" ? "black" : "white";
      const timeoutState = {
        ...currentState,
        status: "finished",
        phase: "finished",
        winner,
        isDraw: false,
        resultReason: "timeout",
        clocks: nextClocks,
        updatedAt: new Date(now).toISOString(),
      };
      const resultInfo = await recordFinishedGameResult({
        gameRecord: existingRecord,
        state: timeoutState,
      });
      const meta = {};
      if (resultInfo) {
        meta.winnerUserId = resultInfo.winnerUserId;
        if (resultInfo.ratingChanges) {
          timeoutState.ratingChanges = resultInfo.ratingChanges;
        }
      }
      await repository.updateGame(timeoutState, meta);
      return timeoutState;
    }
  }

  const updatedState = applyAction(currentState, action);
  if (nextClocks) {
    updatedState.clocks = nextClocks;
  }

  const isNowOver =
    updatedState.status === "finished" || updatedState.status === "draw";

  let meta = {};
  let actingUserId = null;
  try {
    const gpRes = await pool.query(
      `SELECT * FROM game_players WHERE game_id = $1`,
      [existingRecord.id]
    );
    const actingLink = (gpRes.rows || []).find((p) => p.color === actingPlayer);
    actingUserId = actingLink?.user_id || null;

    if (wasActive && isNowOver) {
      const resultInfo = await recordFinishedGameResult({
        gameRecord: existingRecord,
        state: updatedState,
      });
      if (resultInfo) {
        meta.winnerUserId = resultInfo.winnerUserId;
        if (resultInfo.ratingChanges) {
          updatedState.ratingChanges = resultInfo.ratingChanges;
        }
      }

      // Notify both players of the finished match
      const whiteLink = (gpRes.rows || []).find((p) => p.color === "white");
      const blackLink = (gpRes.rows || []).find((p) => p.color === "black");
      const reason = updatedState.resultReason || "completed";
      if (whiteLink) {
        const whiteOutcome =
          updatedState.status === "draw"
            ? "Draw"
            : updatedState.winner === "white"
            ? "Victory"
            : "Defeat";
        await createNotification({
          userId: whiteLink.user_id,
          type: "match",
          title: `Match ${gameId}: ${whiteOutcome}`,
          body: `Finished by ${reason}.${
            updatedState.ratingChanges?.white
              ? ` Rating ${updatedState.ratingChanges.white.previousRating} → ${updatedState.ratingChanges.white.newRating}.`
              : ""
          }`,
          link: `/game/${gameId}`,
        });
      }
      if (blackLink) {
        const blackOutcome =
          updatedState.status === "draw"
            ? "Draw"
            : updatedState.winner === "black"
            ? "Victory"
            : "Defeat";
        await createNotification({
          userId: blackLink.user_id,
          type: "match",
          title: `Match ${gameId}: ${blackOutcome}`,
          body: `Finished by ${reason}.${
            updatedState.ratingChanges?.black
              ? ` Rating ${updatedState.ratingChanges.black.previousRating} → ${updatedState.ratingChanges.black.newRating}.`
              : ""
          }`,
          link: `/game/${gameId}`,
        });
      }
    }
  } catch (err) {
    console.warn("[GAME] Post-move side effect skipped:", err.message);
  }

  await repository.updateGame(updatedState, meta);

  if (actingUserId) {
    await repository.recordGameMove({
      gameDbId: existingRecord.id,
      moveNumber: updatedState.moveNumber || (updatedState.moveHistory?.length ?? 0),
      userId: actingUserId,
      actionType: action.type,
      actionData: action,
      elapsedMs,
    });
  }

  return updatedState;
}

/*
 * Make a move for a specific
 * authenticated Clerk user.
 *
 * The caller cannot choose the player color.
 */
async function makePlayerMove(
  gameId,
  clerkUserId,
  action
) {
  const state =
    await getGame(gameId);

  const playerColor =
    getPlayerColor(
      state,
      clerkUserId
    );

  const serverAction = {
    ...action,
    player:
      playerColor,
  };

  return makeMove(
    gameId,
    serverAction
  );
}

/*
 * Get legal moves for a player.
 */
async function getPlayerLegalMoves(
  gameId,
  playerId
) {
  const state =
    await getGame(gameId);

  if (
    state.status !==
    "active"
  ) {
    return [];
  }

  const playerColor =
    getPlayerColor(
      state,
      playerId
    );

  if (
    state.currentPlayer !==
    playerColor
  ) {
    return [];
  }

  return getLegalMoves(
    state
  );
}

/*
 * Get capture targets.
 */
async function getCaptureTargets(
  gameId,
  playerId
) {
  const state =
    await getGame(gameId);

  const playerColor =
    getPlayerColor(
      state,
      playerId
    );

  if (
    state.currentPlayer !==
    playerColor
  ) {
    return [];
  }

  if (
    !state.pendingCapture
  ) {
    return [];
  }

  return getAvailableCaptureTargets(
    state,
    playerColor
  );
}

/*
 * Determine the player's color
 * from the authoritative game state.
 */
function getPlayerColor(
  state,
  playerId
) {
  if (
    state.players.white ===
    playerId
  ) {
    return "white";
  }

  if (
    state.players.black ===
    playerId
  ) {
    return "black";
  }

  const error =
    new Error(
      "Player is not part of this game."
    );

  error.code =
    "NOT_GAME_PLAYER";

  throw error;
}

/*
 * Resign a game.
 */
async function resignGame(
  gameId,
  playerId
) {
  const state =
    await getGame(gameId);

  const player =
    getPlayerColor(
      state,
      playerId
    );

  return makeMove(
    gameId,
    {
      type:
        ACTIONS.RESIGN,
      player,
    }
  );
}

async function getGameInfo(
  gameId
) {
  const state =
    await getGame(gameId);

  return getGameSummary(
    state
  );
}

async function getGameState(
  gameId
) {
  return getGame(gameId);
}

async function deleteGame(
  gameId
) {
  return repository.deleteGame(
    gameId
  );
}

async function getAllGames() {
  return repository.getAllGames();
}

async function listMyGames(clerkUserId) {
  const user = await getOrCreateUser(clerkUserId);
  const rows = await repository.listGamesForUser(user.id);
  return rows.map((g) => ({
    publicId: g.public_id,
    gameType: g.game_type || g.game_state?.gameType || "casual",
    status: g.status,
    phase: g.phase,
    currentPlayer: g.current_player,
    moveNumber: g.move_number ?? 0,
    myColor: g.my_color,
    winner: g.game_state?.winner || null,
    resultReason: g.result_reason || g.game_state?.resultReason || null,
    timeControl: g.time_control_seconds ?? null,
    opponent: {
      username: g.opponent_username,
      display_name: g.opponent_display_name || g.opponent_username,
      rating: Number(g.opponent_rating ?? 1200),
    },
    createdAt: g.created_at,
    updatedAt: g.updated_at,
    finishedAt: g.finished_at || null,
  }));
}

async function getGameMoves(gameId, clerkUserId) {
  const record = await repository.findGameByPublicId(gameId);
  if (!record) {
    const error = new Error("Game not found.");
    error.code = "GAME_NOT_FOUND";
    throw error;
  }
  getPlayerColor(record.game_state, clerkUserId);
  const dbMoves = await repository.listMovesForGame(record.id);
  if (dbMoves.length > 0) return dbMoves;
  return record.game_state?.moveHistory || [];
}

module.exports = {
  createGame,
  getGame,
  gameExists,
  makeMove,
  makePlayerMove,
  getPlayerLegalMoves,
  getCaptureTargets,
  getPlayerColor,
  resignGame,
  getGameInfo,
  getGameState,
  listMyGames,
  getGameMoves,
  deleteGame,
  getAllGames,
};