const { pool } = require("../config/database");

async function ensureWelcomeNotifications(userId) {
  try {
    const existing = await pool.query(
      `SELECT id, user_id, type, title, body, link, read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40`,
      [userId]
    );
    if (existing.rows.length > 0) return existing.rows;

    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5)`,
      [
        userId,
        "system",
        "Welcome to Align It",
        "Challenge a player from the Lobby or register for the Savanna Open tournament.",
        "/leaderboards",
      ]
    );
    await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5)`,
      [
        userId,
        "training",
        "New Tactical Puzzles",
        "Sharpen your diagonal mills and flying escapes in the Puzzle arena.",
        "/puzzles",
      ]
    );

    const seeded = await pool.query(
      `SELECT id, user_id, type, title, body, link, read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 40`,
      [userId]
    );
    return seeded.rows;
  } catch (error) {
    console.error("[NOTIFICATIONS] Failed to load notifications:", error.message);
    return [];
  }
}

async function createNotification({ userId, type = "system", title, body, link = null }) {
  if (!userId || !title || !body) return null;
  try {
    const res = await pool.query(
      `INSERT INTO notifications (user_id, type, title, body, link) VALUES ($1, $2, $3, $4, $5) RETURNING id, user_id, type, title, body, link, read, created_at`,
      [userId, type, String(title).slice(0, 120), String(body).slice(0, 500), link]
    );
    return res.rows[0] || null;
  } catch (error) {
    console.error("[NOTIFICATIONS] Failed to create notification:", error.message);
    return null;
  }
}

function formatNotification(n) {
  return {
    id: n.id,
    type: n.type || "system",
    title: n.title,
    body: n.body,
    link: n.link || null,
    read: Boolean(n.read),
    createdAt: n.created_at,
  };
}

async function listNotifications(userId) {
  const rows = await ensureWelcomeNotifications(userId);
  return rows.map(formatNotification);
}

async function markAllRead(userId) {
  await pool.query(
    `UPDATE notifications SET read = TRUE WHERE user_id = $1`,
    [userId]
  );
  return listNotifications(userId);
}

async function markOneRead(userId, notificationId) {
  const res = await pool.query(
    `UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2 RETURNING id, user_id, type, title, body, link, read, created_at`,
    [notificationId, userId]
  );
  return res.rows[0] ? formatNotification(res.rows[0]) : null;
}

async function deleteNotification(userId, notificationId) {
  const res = await pool.query(
    `DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING id`,
    [notificationId, userId]
  );
  return res.rowCount > 0;
}

module.exports = {
  createNotification,
  listNotifications,
  markAllRead,
  markOneRead,
  deleteNotification,
};
