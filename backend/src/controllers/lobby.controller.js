const lobbyService = require("../services/lobby.service");

const {
  successResponse,
  errorResponse,
} = require("../utils/apiResponse");

function handleError(res, error) {
  const statusMap = {
    VALIDATION_ERROR: 400,
    SELF_CHALLENGE: 400,
    CHALLENGE_EXISTS: 409,
    CHALLENGE_NOT_FOUND: 404,
    CHALLENGE_NOT_PENDING: 409,
    CLERK_USER_NOT_FOUND: 404,
    OPPONENT_NOT_FOUND: 404,
    FORBIDDEN: 403,
  };

  const status = statusMap[error.code] || 500;

  return errorResponse(
    res,
    error.code || "LOBBY_ERROR",
    error.message || "Lobby request failed.",
    status
  );
}

async function getLobby(req, res, next) {
  try {
    const data = await lobbyService.getLobbyData(req.clerkUserId);
    return successResponse(res, data);
  } catch (error) {
    next(error);
  }
}

async function searchPlayers(req, res, next) {
  try {
    const players = await lobbyService.searchPlayers(
      req.clerkUserId,
      req.query.q
    );
    return successResponse(res, { players });
  } catch (error) {
    next(error);
  }
}

const { notifyUser } = require("../socket/lobby.socket");

async function createChallenge(req, res) {
  try {
    const challenge = await lobbyService.createChallenge({
      challengerClerkUserId: req.clerkUserId,
      challengedClerkUserId: req.body?.opponentClerkUserId,
      opponentUsername: req.body?.opponentUsername,
      colorPreference: req.body?.colorPreference || "random",
      timeControlSeconds: req.body?.timeControlSeconds ?? null,
    });

    const io = req.app.get("io");
    const targetClerkId =
      challenge.challenged_clerk_user_id || req.body?.opponentClerkUserId;
    if (io && targetClerkId) {
      notifyUser(io, targetClerkId, "lobby:challenge", { challenge });
    }

    return successResponse(res, { challenge }, 201);
  } catch (error) {
    return handleError(res, error);
  }
}

async function acceptChallenge(req, res) {
  try {
    const result = await lobbyService.acceptChallenge(
      req.params.challengeId,
      req.clerkUserId
    );

    const io = req.app.get("io");
    if (io && result?.challenger?.clerk_user_id) {
      notifyUser(io, result.challenger.clerk_user_id, "lobby:challenge:accepted", result);
      notifyUser(io, result.challenged.clerk_user_id, "lobby:challenge:accepted", result);
    }

    return successResponse(res, result);
  } catch (error) {
    return handleError(res, error);
  }
}

async function declineChallenge(req, res) {
  try {
    const challenge = await lobbyService.declineChallenge(
      req.params.challengeId,
      req.clerkUserId
    );

    const io = req.app.get("io");
    if (io) {
      const payload = {
        challengeId: req.params.challengeId,
        status: "declined",
      };
      if (challenge.challengerClerkUserId) {
        notifyUser(io, challenge.challengerClerkUserId, "lobby:challenge:updated", payload);
      }
      if (challenge.challengedClerkUserId) {
        notifyUser(io, challenge.challengedClerkUserId, "lobby:challenge:updated", payload);
      }
    }

    return successResponse(res, { challenge });
  } catch (error) {
    return handleError(res, error);
  }
}

async function cancelChallenge(req, res) {
  try {
    const challenge = await lobbyService.cancelChallenge(
      req.params.challengeId,
      req.clerkUserId
    );

    const io = req.app.get("io");
    if (io) {
      const payload = {
        challengeId: req.params.challengeId,
        status: "cancelled",
      };
      if (challenge.challengerClerkUserId) {
        notifyUser(io, challenge.challengerClerkUserId, "lobby:challenge:updated", payload);
      }
      if (challenge.challengedClerkUserId) {
        notifyUser(io, challenge.challengedClerkUserId, "lobby:challenge:updated", payload);
      }
    }

    return successResponse(res, { challenge });
  } catch (error) {
    return handleError(res, error);
  }
}

async function joinMatchmaking(req, res) {
  try {
    const result = await lobbyService.joinMatchmaking({
      clerkUserId: req.clerkUserId,
      timeControlSeconds: req.body.timeControlSeconds ?? null,
      colorPreference: req.body.colorPreference || "random",
    });

    const io = req.app.get("io");
    if (io && result?.match?.game) {
      const { firstUser, secondUser, game } = result.match;
      if (firstUser?.clerk_user_id) {
        notifyUser(io, firstUser.clerk_user_id, "lobby:match-found", { game });
      }
      if (secondUser?.clerk_user_id) {
        notifyUser(io, secondUser.clerk_user_id, "lobby:match-found", { game });
      }
    }

    return successResponse(res, result, 201);
  } catch (error) {
    return handleError(res, error);
  }
}

async function leaveMatchmaking(req, res) {
  try {
    const result =
      await lobbyService.leaveMatchmaking(
        req.clerkUserId
      );

    return successResponse(
      res,
      result
    );
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = {
  getLobby,
  searchPlayers,
  createChallenge,
  acceptChallenge,
  declineChallenge,
  cancelChallenge,
  joinMatchmaking,
  leaveMatchmaking,
};