function errorHandler(error, req, res, next) {
  console.error("[ERROR]", {
    method: req.method,
    url: req.originalUrl,
    message: error.message,
    stack:
      process.env.NODE_ENV === "development"
        ? error.stack
        : undefined,
  });

  if (res.headersSent) {
    return next(error);
  }

  const CODE_STATUS_MAP = {
    GAME_NOT_FOUND: 404,
    NOT_GAME_PLAYER: 403,
    PLAYER_NOT_FOUND: 404,
    USER_NOT_FOUND: 404,
    PROFILE_NOT_FOUND: 404,
    NOT_FOUND: 404,
    CHALLENGE_NOT_FOUND: 404,
    OPPONENT_NOT_FOUND: 404,
    CLERK_USER_NOT_FOUND: 404,
    FORBIDDEN: 403,
    UNAUTHORIZED: 401,
    VALIDATION_ERROR: 400,
    INVALID_ACTION: 400,
    INVALID_MOVE: 400,
    INVALID_GAME_TYPE: 400,
    INVALID_PLAYER_COLOR: 400,
    SELF_CHALLENGE: 400,
    SELF_GAME: 400,
    CHALLENGE_EXISTS: 409,
    CHALLENGE_NOT_PENDING: 409,
    GAME_NOT_ACTIVE: 409,
    USERNAME_TAKEN: 409,
  };

  const ENGINE_BAD_REQUEST_CODES = new Set([
    "INVALID_PLAYER",
    "NOT_YOUR_TURN",
    "CAPTURE_REQUIRED",
    "PLACEMENT_PHASE_FINISHED",
    "INVALID_POSITION",
    "POSITION_OCCUPIED",
    "NO_PIECES_REMAINING",
    "MOVEMENT_PHASE_REQUIRED",
    "SOURCE_EMPTY",
    "NOT_YOUR_PIECE",
    "DESTINATION_OCCUPIED",
    "POSITIONS_NOT_CONNECTED",
    "CAPTURE_NOT_ALLOWED",
    "INVALID_CAPTURE_TARGET",
    "PROTECTED_MILL",
    "INVALID_ACTION",
    "UNKNOWN_ACTION",
  ]);

  let code = error.code || null;
  if (!code && typeof error.message === "string" && (ENGINE_BAD_REQUEST_CODES.has(error.message) || error.message === "GAME_NOT_ACTIVE")) {
    code = error.message;
  }

  let statusCode =
    error.statusCode ||
    error.status ||
    CODE_STATUS_MAP[code] ||
    (ENGINE_BAD_REQUEST_CODES.has(code) ? 400 : 500);

  // Treat deterministic engine validation rejections as HTTP 400
  if (
    statusCode === 500 &&
    typeof error.message === "string" &&
    /(not your turn|illegal|occupied|invalid|must capture|cannot capture|not active|already finished|already exists|out of bounds)/i.test(
      error.message
    )
  ) {
    statusCode = 400;
  }

  if (!code) {
    code = "INTERNAL_SERVER_ERROR";
    if (statusCode === 400) code = "BAD_REQUEST";
    if (statusCode === 401) code = "UNAUTHORIZED";
    if (statusCode === 403) code = "FORBIDDEN";
    if (statusCode === 404) code = "NOT_FOUND";
    if (statusCode === 409) code = "CONFLICT";
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message:
        statusCode >= 500
          ? "Something went wrong."
          : error.message,
    },
  });
}

module.exports = errorHandler;