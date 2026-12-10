const jwt = require("jsonwebtoken");

const requireAdmin = (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Admin authentication is required." });
  }

  if (!process.env.JWT_SECRET) {
    console.error("Admin authentication failed: JWT_SECRET is not configured.");
    return res.status(500).json({ message: "Authentication is not configured." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== "Admin") {
      return res.status(403).json({ message: "Admin access is required." });
    }

    return next();
  } catch (error) {
    return res.status(401).json({ message: "Your session is invalid or has expired." });
  }
};

module.exports = requireAdmin;
