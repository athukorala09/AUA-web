require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const Admin = require("./models/Admin");

const authRoutes = require("./routes/authRoutes");
const readerAuthRoutes = require("./routes/readerAuthRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const poemRoutes = require("./routes/poemRoutes");
const novelRoutes = require("./routes/novelRoutes");
const commentRoutes = require("./routes/commentRoutes");
const { createImageRouter } = require("./routes/imageRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const quoteRoutes = require("./routes/quoteRoutes");
const reactionRoutes = require("./routes/reactionRoutes");

const app = express();

// MIDDLEWARE
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "8mb" }));
app.use(cookieParser());

// HOME ROUTE
app.get("/", (req, res) => {
  res.send("AUA Poetry Website API is running!");
});

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/reader", readerAuthRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/poems", poemRoutes);
app.use("/api/novels", novelRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/images", createImageRouter());
app.use("/api/feedback", feedbackRoutes);
app.use("/api/quotes", quoteRoutes);
app.use("/api/reactions", reactionRoutes);

// CREATE INITIAL ADMIN
const createInitialAdmin = async () => {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      "Admin configuration is missing from the .env file."
    );
  }

  if (password.length < 12) {
    throw new Error(
      "Admin password must contain at least 12 characters."
    );
  }

  const existingAdmin = await Admin.findOne({ email });

  if (existingAdmin) {
    console.log("Admin account already exists.");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await Admin.create({
    name,
    email,
    password: hashedPassword,
    role: "admin",
  });

  console.log("Initial admin account created successfully!");
};

const initializeDatabase = async () => {
  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await connectDB();
      await createInitialAdmin();
      return;
    } catch (error) {
      await mongoose.disconnect().catch(() => {});

      if (attempt === maxAttempts) {
        throw error;
      }

      console.warn(
        `Database initialization attempt ${attempt} failed, retrying...`
      );

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
};

// START SERVER
const startServer = async () => {
  try {
    if (
      !process.env.JWT_SECRET ||
      process.env.JWT_SECRET.length < 32
    ) {
      throw new Error("Please configure a secure JWT_SECRET.");
    }

    await initializeDatabase();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup error:", error.message);
    process.exit(1);
  }
};

startServer();
