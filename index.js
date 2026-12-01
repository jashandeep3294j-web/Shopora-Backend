
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { createServer } from "http";
import { Server } from "socket.io";
import "dotenv/config";

import User from "./src/modules/user.model.js";
import connectDB from "./src/configs/db.config.js";

import userRouter from "./src/routes/user.route.js";
import productRouter from "./src/routes/product.route.js";
import orderRouter from "./src/routes/order.route.js";
import categoryRouter from "./src/routes/category.route.js";
import reviewRouter from "./src/routes/review.route.js";
import cartRouter from "./src/routes/cart.route.js";
import wishlistRouter from "./src/routes/wishlist.route.js";

const app = express();
const httpServer = createServer(app);

const PORT = process.env.PORT || 9000;

// Allowed frontend origins
const allowedOrigins = (process.env.CLIENT_URLS || "http://localhost:5173")
  .split(",")
  .map((url) => url.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use(helmet());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate Limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

app.use("/api", limiter);

// Socket.IO setup
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("io", io);

// Socket.IO Authentication: Admin + Customer
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ["HS256"] }
    );

    if (!decoded.userId) {
      return next(new Error("Invalid token"));
    }

    const user = await User.findById(decoded.userId).select("_id role");

    if (!user || !["admin", "user"].includes(user.role)) {
      return next(new Error("Unauthorized user"));
    }

    socket.data.userId = user._id.toString();
    socket.data.role = user.role;

    next();
  } catch (error) {
    console.error("Socket authentication error:", error.message);
    next(new Error("Invalid or expired token"));
  }
});

// Socket connection
io.on("connection", (socket) => {
  if (socket.data.role === "admin") {
    socket.join("admins");
    console.log("Admin connected:", socket.data.userId);
  } else {
    socket.join(`user:${socket.data.userId}`);
    console.log("Customer connected:", socket.data.userId);
  }

  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.data.userId);
  });
});

// API Routes
app.use("/api/v1/user", userRouter);
app.use("/api/v1/product", productRouter);
app.use("/api/v1/order", orderRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/review", reviewRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/wishlist", wishlistRouter);

// Health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Shopora server is running",
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Server Error:", err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

// Database + Server Start
const startServer = async () => {
  try {
    await connectDB();

    httpServer.listen(PORT, "0.0.0.0", () => {
      console.log(`Shopora server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();
