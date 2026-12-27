const { Server } = require("socket.io");
const { verifyToken } = require("@clerk/backend");
const env = require("../config/env");
const registerGameSocket = require("./game.socket");
const {
  registerLobbySocket,
  unregisterLobbySocket,
} = require("./lobby.socket");

function isAllowedOrigin(origin, allowedOrigins) {
  if (!origin) return true;
  return (
    allowedOrigins.includes(origin) ||
    /^https?:\/\/localhost(:\d+)?$/.test(origin) ||
    /^https:\/\/[a-z0-9.-]+\.run\.app$/.test(origin)
  );
}

function createSocketServer(httpServer) {
  const allowedOrigins = env.corsOrigins
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (isAllowedOrigin(origin, allowedOrigins)) {
          return callback(null, true);
        }
        return callback(new Error("Origin is not allowed by CORS."));
      },
      credentials: true,
    },
    transports: ["polling", "websocket"],
  });

  const hasClerkSecret = Boolean(env.clerkSecretKey);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!hasClerkSecret) {
        if (typeof token === "string" && token.startsWith("local:")) {
          socket.userId = token.slice("local:".length).trim() || "user_local_demo";
        } else {
          socket.userId = "user_local_demo";
        }
        return next();
      }

      if (!token) {
        return next(new Error("Authentication required."));
      }

      const options = {
        secretKey: env.clerkSecretKey,
      };

      const socketOrigin = socket.handshake.headers?.origin || "";
      const authorizedParties = new Set(allowedOrigins);
      if (socketOrigin && isAllowedOrigin(socketOrigin, allowedOrigins)) {
        authorizedParties.add(socketOrigin);
      }
      if (authorizedParties.size > 0) {
        options.authorizedParties = Array.from(authorizedParties);
      }

      const verifiedToken = await verifyToken(token, options);

      if (!verifiedToken?.sub) {
        return next(new Error("Invalid authentication token."));
      }

      socket.userId = verifiedToken.sub;
      next();
    } catch (error) {
      console.error("[SOCKET] Authentication failed:", error.message);
      next(new Error("Socket authentication failed."));
    }
  });

  io.on("connection", (socket) => {
    console.log(`[SOCKET] Authenticated user connected: ${socket.userId}`);

    socket.emit("socket:connected", {
      socketId: socket.id,
      userId: socket.userId,
      message: "Connected to Align It real-time server.",
    });

    registerLobbySocket(io, socket);
    registerGameSocket(io, socket);

    socket.on("disconnect", () => {
      unregisterLobbySocket(io, socket);
    });
  });

  console.log("[SOCKET] Socket.IO server initialized.");
  return io;
}

module.exports = createSocketServer;