const express = require("express");
const { requireAuth } = require("../middleware/clerk");
const {
  validateBody,
  isNonEmptyString,
  isValidUsername,
} = require("../middleware/validateRequest");
const {
  getCurrentUser,
  createCurrentUser,
  updateCurrentUser,
  getUserByUsername,
} = require("../controllers/user.controller");

const router = express.Router();

router.use(requireAuth);

function isSafeHttpUrl(url) {
  if (!isNonEmptyString(url)) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function validateCreateUser(body = {}) {
  if (!isValidUsername(body.username)) {
    return {
      valid: false,
      message: "Username must be 3-20 letters, numbers, or underscores.",
    };
  }
  if (body.avatarUrl !== undefined && body.avatarUrl !== null && body.avatarUrl !== "" && !isSafeHttpUrl(body.avatarUrl)) {
    return {
      valid: false,
      message: "Avatar URL must be a valid http or https URL.",
    };
  }
  return {
    valid: true,
    data: {
      username: body.username.trim(),
      displayName: isNonEmptyString(body.displayName)
        ? body.displayName.trim().slice(0, 60)
        : body.username.trim(),
      country: isNonEmptyString(body.country)
        ? body.country.trim().slice(0, 60)
        : null,
      avatarUrl: isSafeHttpUrl(body.avatarUrl) ? body.avatarUrl.trim() : null,
    },
  };
}

function validateUpdateUser(body = {}) {
  const data = {};
  if (body.username !== undefined) {
    if (!isValidUsername(body.username)) {
      return {
        valid: false,
        message: "Username must be 3-20 letters, numbers, or underscores.",
      };
    }
    data.username = body.username.trim();
  }
  if (body.displayName !== undefined) {
    data.displayName = String(body.displayName).trim().slice(0, 60);
  }
  if (body.country !== undefined) {
    data.country = String(body.country).trim().slice(0, 60) || null;
  }
  if (body.bio !== undefined) {
    data.bio = String(body.bio).trim().slice(0, 300) || null;
  }
  if (body.avatarUrl !== undefined) {
    if (body.avatarUrl === null || body.avatarUrl === "") {
      data.avatarUrl = null;
    } else if (!isSafeHttpUrl(body.avatarUrl)) {
      return {
        valid: false,
        message: "Avatar URL must be a valid http or https URL.",
      };
    } else {
      data.avatarUrl = body.avatarUrl.trim();
    }
  }
  return { valid: true, data };
}

router.get("/me", getCurrentUser);
router.post("/me", validateBody(validateCreateUser), createCurrentUser);
router.patch("/me", validateBody(validateUpdateUser), updateCurrentUser);
router.get("/:username", getUserByUsername);

module.exports = router;