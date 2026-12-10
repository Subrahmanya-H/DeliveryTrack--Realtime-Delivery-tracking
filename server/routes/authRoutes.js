
const express = require("express");
const router = express.Router();

const { loginUser } = require("../controllers/authController");
const { googleLogin } = require("../controllers/googleAuthController");
const {
  requestPasswordReset,
  resetPassword,
} = require("../controllers/passwordResetController");
const { rateLimit } = require("express-rate-limit");

router.post("/login", loginUser);
router.post("/google", googleLogin);
router.post(
  "/forgot-password",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  requestPasswordReset
);
router.post(
  "/reset-password",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  resetPassword
);

module.exports = router;
