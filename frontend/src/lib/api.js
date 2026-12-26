const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

async function request(path, getToken, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (typeof getToken === "function") {
    const token = await getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.error?.message || "API request failed.");
    error.code = data?.error?.code;
    error.status = response.status;
    throw error;
  }

  return data;
}

// Lobby & Matchmaking
export function getLobby(getToken) {
  return request("/api/lobby", getToken);
}

export function searchPlayers(getToken, query) {
  return request(
    `/api/lobby/players/search?q=${encodeURIComponent(query)}`,
    getToken
  );
}

export function createChallenge(getToken, body) {
  return request("/api/lobby/challenges", getToken, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function acceptChallenge(getToken, challengeId) {
  return request(`/api/lobby/challenges/${challengeId}/accept`, getToken, {
    method: "POST",
  });
}

export function declineChallenge(getToken, challengeId) {
  return request(`/api/lobby/challenges/${challengeId}/decline`, getToken, {
    method: "POST",
  });
}

export function cancelChallenge(getToken, challengeId) {
  return request(`/api/lobby/challenges/${challengeId}/cancel`, getToken, {
    method: "POST",
  });
}

export function joinMatchmaking(getToken, body) {
  return request("/api/lobby/matchmaking/join", getToken, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function leaveMatchmaking(getToken) {
  return request("/api/lobby/matchmaking/leave", getToken, {
    method: "POST",
  });
}

// Online Games
export function getOnlineGame(getToken, gameId) {
  return request(`/api/games/${encodeURIComponent(gameId)}`, getToken);
}

// Profile
export function getMyProfile(getToken) {
  return request("/api/users/me", getToken);
}

export function updateMyProfile(getToken, body) {
  return request("/api/users/me", getToken, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

// Platform & Community
export function getLeaderboards(getToken) {
  return request("/api/platform/leaderboards", getToken);
}

export function getTournaments(getToken) {
  return request("/api/platform/tournaments", getToken);
}

export function toggleTournamentJoin(getToken, id) {
  return request(`/api/platform/tournaments/${id}/join`, getToken, {
    method: "POST",
  });
}

export function getClubs(getToken) {
  return request("/api/platform/clubs", getToken);
}

export function toggleClubJoin(getToken, id) {
  return request(`/api/platform/clubs/${id}/join`, getToken, {
    method: "POST",
  });
}

export function getAchievements() {
  return request("/api/platform/achievements", null);
}

export function getPublicPlayerProfile(username) {
  return request(
    `/api/platform/players/${encodeURIComponent(username)}`,
    null
  );
}

export function getMatchHistory(getToken) {
  return request("/api/platform/history", getToken);
}

export function getNotifications(getToken) {
  return request("/api/platform/notifications", getToken);
}

export function markNotificationsRead(getToken) {
  return request("/api/platform/notifications/read", getToken, {
    method: "POST",
  });
}