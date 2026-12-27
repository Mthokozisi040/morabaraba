const {
  getLobbyData,
} = require("../services/lobby.service");
const {
  getOrCreateUser,
  sanitizePublicUser,
} = require("../services/user.service");

// Real connected sockets keyed by Clerk userId (no simulated users)
const onlineUsers = new Map();

function getOnlineClerkUserIds() {
  return Array.from(onlineUsers.keys());
}

async function getOnlinePlayers(excludeClerkUserId = null) {
  const clerkIds = getOnlineClerkUserIds().filter(
    (id) => !excludeClerkUserId || id !== excludeClerkUserId
  );

  const players = [];
  for (const clerkId of clerkIds) {
    try {
      const user = await getOrCreateUser(clerkId);
      if (user) {
        players.push(sanitizePublicUser(user));
      }
    } catch {
      // skip users that fail to hydrate
    }
  }

  return players.sort((a, b) => (b.rating ?? 1200) - (a.rating ?? 1200));
}

async function broadcastOnlineUsers(io) {
  const onlineIds = getOnlineClerkUserIds();
  const entries = [];

  for (const clerkId of onlineIds) {
    try {
      const user = await getOrCreateUser(clerkId);
      if (user) {
        entries.push({ clerkId, profile: sanitizePublicUser(user) });
      }
    } catch {
      // skip
    }
  }

  for (const clerkId of onlineIds) {
    const visiblePlayers = entries
      .filter((entry) => entry.clerkId !== clerkId)
      .map((entry) => entry.profile)
      .sort((a, b) => (b.rating ?? 1200) - (a.rating ?? 1200));

    io.to(`user:${clerkId}`).emit("lobby:online-users", {
      onlinePlayers: visiblePlayers,
      totalOnline: entries.length,
    });
  }
}

async function emitLobbyState(io, socket) {
  try {
    const [data, onlinePlayers] = await Promise.all([
      getLobbyData(socket.userId),
      getOnlinePlayers(socket.userId),
    ]);

    socket.emit("lobby:state", {
      ...data,
      onlinePlayers,
      totalOnline: onlineUsers.size,
    });
  } catch (error) {
    socket.emit("lobby:error", {
      code: error.code || "LOBBY_STATE_ERROR",
      message: error.message || "Unable to load lobby.",
    });
  }
}

function registerLobbySocket(io, socket) {
  const userId = socket.userId;
  socket.join(`user:${userId}`);

  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  onlineUsers.get(userId).add(socket.id);

  socket.on("lobby:refresh", async () => {
    await emitLobbyState(io, socket);
  });

  socket.on("lobby:watch", async () => {
    await emitLobbyState(io, socket);
  });

  socket.emit("lobby:connected", {
    userId,
    totalOnline: onlineUsers.size,
  });

  // Notify everyone in the lobby of real presence change
  broadcastOnlineUsers(io).catch(() => {});
}

function unregisterLobbySocket(io, socket) {
  const userId = socket.userId;
  if (!userId) return;
  const set = onlineUsers.get(userId);
  if (set) {
    set.delete(socket.id);
    if (set.size === 0) {
      onlineUsers.delete(userId);
    }
  }
  broadcastOnlineUsers(io).catch(() => {});
}

function notifyUser(io, clerkUserId, event, payload) {
  io.to(`user:${clerkUserId}`).emit(event, payload);
}

module.exports = {
  registerLobbySocket,
  unregisterLobbySocket,
  emitLobbyState,
  notifyUser,
  getOnlineClerkUserIds,
  getOnlinePlayers,
  broadcastOnlineUsers,
};