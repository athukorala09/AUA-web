const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Reader = require("../models/Reader");
const protectReader = require("../middleware/readerAuthMiddleware");

const router = express.Router();

const READER_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const readerResponse = (reader) => ({
  id: reader._id,
  name: reader.name,
  email: reader.email,
});

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

const signReaderToken = (reader) =>
  jwt.sign(
    {
      id: reader._id,
      role: "reader",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );

const setReaderCookie = (res, reader) => {
  res.cookie("readerToken", signReaderToken(reader), {
    ...cookieOptions(),
    maxAge: READER_TOKEN_MAX_AGE,
  });
};

// READER REGISTRATION
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!cleanName || cleanName.length > 80) {
      return res.status(400).json({
        message: "Please enter a name of 80 characters or fewer.",
      });
    }

    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 120) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    ) {
      return res.status(400).json({
        message: "Password must be between 8 and 128 characters.",
      });
    }

    const existing = await Reader.findOne({ email: cleanEmail });

    if (existing) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const reader = await Reader.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
    });

    setReaderCookie(res, reader);

    res.status(201).json({
      message: "Account created successfully.",
      reader: readerResponse(reader),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    console.error("Reader registration error:", error);

    res.status(500).json({
      message: "Server error. Please try again.",
    });
  }
});

// READER LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!cleanEmail || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Please enter email and password.",
      });
    }

    const reader = await Reader.findOne({ email: cleanEmail }).select("+password");

    if (!reader) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(password, reader.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    setReaderCookie(res, reader);

    res.status(200).json({
      message: "Login successful!",
      reader: readerResponse(reader),
    });
  } catch (error) {
    console.error("Reader login error:", error);

    res.status(500).json({
      message: "Server error. Please try again.",
    });
  }
});

// CHECK READER SESSION
router.get("/me", protectReader, (req, res) => {
  res.status(200).json({
    reader: readerResponse(req.reader),
  });
});

// READER LOGOUT
router.post("/logout", (req, res) => {
  res.clearCookie("readerToken", cookieOptions());

  res.json({
    message: "Logged out successfully.",
  });
});

module.exports = router;
