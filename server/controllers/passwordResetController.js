const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { createEmailTransport } = require("../utils/email");
const {
  createPasswordResetToken,
  hashPasswordResetToken,
} = require("../utils/passwordResetToken");

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const requestPasswordReset = async (req, res) => {
  const email =
    typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }

  let transport;
  try {
    transport = createEmailTransport();
  } catch (error) {
    console.error("Password reset email is not configured:", error.message);
    return res.status(503).json({
      message: "Password reset email is not configured. Contact the administrator.",
    });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(202).json({
        message: "If an account exists for that email, a reset link will be sent.",
      });
    }

    const { token, tokenHash } = createPasswordResetToken();
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    const clientUrl = (process.env.CLIENT_URL || "http://localhost:3000").replace(
      /\/$/,
      ""
    );
    const resetUrl = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await transport.sendMail({
      from: process.env.GMAIL_USER,
      to: user.email,
      subject: "Reset your DeliveryTrack password",
      text: `Use this one-time link to reset your password. It expires in 15 minutes:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    });

    return res.status(202).json({
      message: "If an account exists for that email, a reset link will be sent.",
    });
  } catch (error) {
    console.error("Send password reset email failed:", error.message);
    return res.status(503).json({
      message: "Unable to send a password reset email right now. Please try again later.",
    });
  }
};

const resetPassword = async (req, res) => {
  const { token, password } = req.body || {};
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    typeof password !== "string" ||
    password.length < 10 ||
    password.length > 128
  ) {
    return res.status(400).json({
      message: "Use a valid reset link and a password between 10 and 128 characters.",
    });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.findOneAndUpdate(
      {
        passwordResetTokenHash: hashPasswordResetToken(token),
        passwordResetExpires: { $gt: new Date() },
      },
      {
        $set: { password: hashedPassword },
        $unset: {
          passwordResetTokenHash: 1,
          passwordResetExpires: 1,
        },
        $inc: { tokenVersion: 1 },
      },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(400).json({
        message: "This password reset link is invalid or has expired.",
      });
    }

    return res.status(200).json({
      message: "Password updated. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("Reset password failed:", error.message);
    return res.status(500).json({
      message: "Unable to reset your password right now.",
    });
  }
};

module.exports = { requestPasswordReset, resetPassword };
