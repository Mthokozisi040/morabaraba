const {
  clerkMiddleware,
  getAuth,
} = require("@clerk/express");

const env = require("../config/env");

const hasClerkKeys = Boolean(env.clerkSecretKey && env.clerkPublishableKey);

function parseLocalUserId(req) {
  const header = req.headers?.authorization || "";
  if (header.startsWith("Bearer local:")) {
    const id = header.slice("Bearer local:".length).trim();
    if (id) return id;
  }
  return "user_local_demo";
}

const clerkAuthMiddleware = hasClerkKeys
  ? clerkMiddleware({
      secretKey: env.clerkSecretKey,
      publishableKey: env.clerkPublishableKey,
    })
  : (req, res, next) => {
      const userId = parseLocalUserId(req);
      req.auth = {
        isAuthenticated: true,
        userId,
        localMode: true,
      };
      next();
    };

function requireAuth(req, res, next) {
  try {
    if (!hasClerkKeys) {
      const userId = parseLocalUserId(req);
      req.clerkUserId = userId;
      req.userId = userId;
      req.auth = {
        isAuthenticated: true,
        userId,
        localMode: true,
      };
      return next();
    }

    const auth = getAuth(req);

    if (!auth || !auth.isAuthenticated || !auth.userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication is required.",
        },
      });
    }

    req.clerkUserId = auth.userId;
    req.userId = auth.userId;
    req.auth = auth;

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  clerkAuthMiddleware,
  requireAuth,
};