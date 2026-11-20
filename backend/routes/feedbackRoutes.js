const express = require("express");
const mongoose = require("mongoose");

const Feedback = require("../models/Feedback");
const protectAdmin = require("../middleware/authMiddleware");

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const message = String(req.body.message || "").trim();

    if (!name || !email || !message) {
      return res.status(400).json({
        message: "Name, email and feedback message are required.",
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        message: "Please provide a valid email address.",
      });
    }

    const feedback = await Feedback.create({ name, email, message });

    res.status(201).json({
      message: "Thank you for your feedback.",
      feedback,
    });
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to save feedback.",
    });
  }
});

router.get("/", protectAdmin, async (req, res) => {
  try {
    const feedback = await Feedback.find().sort({ createdAt: -1 });
    const unreadCount = feedback.filter((item) => !item.isRead).length;

    res.status(200).json({
      count: unreadCount,
      feedback,
    });
  } catch (error) {
    console.error("Feedback fetch error:", error);

    res.status(500).json({
      message: "Unable to load feedback.",
    });
  }
});

router.put("/:id/read", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid feedback ID." });
    }

    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    if (!feedback) {
      return res.status(404).json({ message: "Feedback not found." });
    }

    res.status(200).json({ feedback });
  } catch (error) {
    console.error("Feedback update error:", error);

    res.status(500).json({
      message: "Unable to mark feedback as read.",
    });
  }
});

router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid feedback ID." });
    }

    const feedback = await Feedback.findByIdAndDelete(req.params.id);

    if (!feedback) {
      return res.status(404).json({ message: "Feedback not found." });
    }

    res.status(200).json({ message: "Feedback deleted." });
  } catch (error) {
    console.error("Feedback delete error:", error);

    res.status(500).json({
      message: "Unable to delete feedback.",
    });
  }
});

module.exports = router;
