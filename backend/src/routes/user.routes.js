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

function validateCreateUser(body = {}) {
  if (!isValidUsername(body.username)) {
    return {
      valid: false,
      message: "Username must be 3-20 letters, numbers, or underscores.",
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
      avatarUrl: isNonEmptyString(body.avatarUrl) ? body.avatarUrl.trim() : null,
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
  if (body.avatarUrl !== undefined) {
    data.avatarUrl = isNonEmptyString(body.avatarUrl) ? body.avatarUrl.trim() : null;
  }
  return { valid: true, data };
}

router.get("/me", getCurrentUser);
router.post("/me", validateBody(validateCreateUser), createCurrentUser);
router.patch("/me", validateBody(validateUpdateUser), updateCurrentUser);
router.get("/:username", getUserByUsername);

module.exports = router;