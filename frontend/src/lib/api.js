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
export function getMyGames(getToken) {
  return request("/api/games", getToken);
}

export function getOnlineGame(getToken, gameId) {
  return request(`/api/games/${encodeURIComponent(gameId)}`, getToken);
}

export function getGameMoves(getToken, gameId) {
  return request(`/api/games/${encodeURIComponent(gameId)}/moves`, getToken);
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
export function getLeaderboards(getToken, params = {}) {
  const qs = new URLSearchParams();
  if (params.country) qs.set("country", params.country);
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request(`/api/platform/leaderboards${suffix}`, getToken);
}

export function searchPublicPlayers(query = "", country = "") {
  const qs = new URLSearchParams();
  if (query) qs.set("q", query);
  if (country) qs.set("country", country);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request(`/api/platform/players${suffix}`, null);
}

export function getTournaments(getToken) {
  return request("/api/platform/tournaments", getToken);
}

export function getTournament(getToken, id) {
  return request(`/api/platform/tournaments/${encodeURIComponent(id)}`, getToken);
}

export function toggleTournamentJoin(getToken, id) {
  return request(`/api/platform/tournaments/${encodeURIComponent(id)}/join`, getToken, {
    method: "POST",
  });
}

export function getClubs(getToken) {
  return request("/api/platform/clubs", getToken);
}

export function getClub(getToken, id) {
  return request(`/api/platform/clubs/${encodeURIComponent(id)}`, getToken);
}

export function toggleClubJoin(getToken, id) {
  return request(`/api/platform/clubs/${encodeURIComponent(id)}/join`, getToken, {
    method: "POST",
  });
}

export function getAchievements(getToken = null) {
  return request("/api/platform/achievements", getToken);
}

export function unlockAchievement(getToken, id) {
  return request(`/api/platform/achievements/${encodeURIComponent(id)}/unlock`, getToken, {
    method: "POST",
  });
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

export function markNotificationRead(getToken, id) {
  return request(`/api/platform/notifications/${encodeURIComponent(id)}/read`, getToken, {
    method: "POST",
  });
}

export function deleteNotification(getToken, id) {
  return request(`/api/platform/notifications/${encodeURIComponent(id)}`, getToken, {
    method: "DELETE",
  });
}