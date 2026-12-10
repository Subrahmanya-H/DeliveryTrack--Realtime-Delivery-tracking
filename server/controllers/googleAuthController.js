const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");

const googleClient = new OAuth2Client();

const serializeUser = (user) => ({
  id: user._id,
  firstName: user.firstName,
  lastName: user.lastName,
  username: user.username,
  email: user.email,
  role: user.role,
  address1: user.address1,
  address2: user.address2,
  address3: user.address3,
  city: user.city,
  state: user.state,
  country: user.country,
  zipCode: user.zipCode,
});

const googleLogin = async (req, res) => {
  const credential = req.body?.credential;
  if (typeof credential !== "string" || !credential) {
    return res.status(400).json({ message: "A Google sign-in credential is required." });
  }
  const requestedRole = req.body?.requestedRole ?? "Customer";
  if (!["Customer", "Agent"].includes(requestedRole)) {
    return res.status(400).json({
      message: "Google sign-in accounts can only be Customer or Agent.",
    });
  }
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({ message: "Google sign-in is not configured." });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ message: "Authentication is not configured." });
  }

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const googleProfile = ticket.getPayload();
    if (
      !googleProfile?.sub ||
      typeof googleProfile.email !== "string" ||
      googleProfile.email_verified !== true
    ) {
      return res.status(401).json({ message: "Google did not verify this account." });
    }

    const email = googleProfile.email.trim().toLowerCase();
    let user = await User.findOne({ googleSub: googleProfile.sub }).select(
      "+googleSub"
    );
    if (!user) {
      user = await User.findOne({ email }).select("+googleSub");
      if (user?.googleSub && user.googleSub !== googleProfile.sub) {
        return res.status(409).json({
          message: "This email is already linked to a different Google account.",
        });
      }
      if (user) {
        user.googleSub = googleProfile.sub;
        await user.save();
      }
    }

    if (!user) {
      const emailName = email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
      const username = `${emailName || "customer"}-${crypto
        .randomBytes(4)
        .toString("hex")}`;
      const randomPassword = crypto.randomBytes(32).toString("hex");
      user = await User.create({
        firstName: googleProfile.given_name || googleProfile.name || "Google",
        lastName: googleProfile.family_name || "User",
        email,
        username,
        password: await bcrypt.hash(randomPassword, 12),
        googleSub: googleProfile.sub,
        role: requestedRole,
        gpsConsent: false,
      });
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        role: user.role,
        tokenVersion: user.tokenVersion || 0,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );
    return res.status(200).json({
      message: "Google sign-in successful.",
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This account conflicts with an existing user. Contact support.",
      });
    }
    console.error("Google sign-in failed:", error.message);
    return res.status(401).json({ message: "Unable to verify Google sign-in." });
  }
};

module.exports = { googleLogin };
