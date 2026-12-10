
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const { createServer } = require("http");
const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const connectDB = require("./config/db");
const User = require("./models/User");
const { registerDeliverySocket } = require("./sockets/deliverySocket");
const userRoutes = require("./routes/userRoutes");

const app = express();
const allowedOrigins = [
  process.env.CLIENT_URL,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
].filter(Boolean);
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

// Middleware
app.use(cors({ origin: allowedOrigins }));

app.use(express.json({ limit: "1mb" }));
app.set("io", io);
app.use("/api/users", userRoutes);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/deliveries", require("./routes/deliveryRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/agent", require("./routes/agentRoutes"));

// Test API
app.get("/", (req, res) => {
  res.json({
    message: "Delivery Tracking Backend is running!"
  });
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || !process.env.JWT_SECRET) {
      throw new Error("Missing socket authentication.");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId)
      .select("role tokenVersion agentDetails.approvalStatus")
      .lean();
    if (!user) throw new Error("Socket user not found.");
    if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0)) {
      throw new Error("Socket session is no longer valid.");
    }

    socket.data.user = {
      id: user._id.toString(),
      role: user.role,
      approvedAgent: user.agentDetails?.approvalStatus === "Approved",
    };
    next();
  } catch {
    next(new Error("Authentication required."));
  }
});

registerDeliverySocket(io);

// Start server only after MongoDB connects
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    httpServer.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
