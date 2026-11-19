const express = require("express");
const mongoose = require("mongoose");
const Quote = require("../models/Quote");
const protectAdmin = require("../middleware/authMiddleware");
const { saveImageDocument, removeImage } = require("../services/imageDocuments");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 });
    res.json(quotes);
  } catch (error) {
    res.status(500).json({ message: "Unable to load quotes." });
  }
});

router.post("/", protectAdmin, async (req, res) => {
  try {
    const quote = await saveImageDocument(new Quote(), req.body, "imageUrl");
    res.status(201).json(quote);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to create quote.",
    });
  }
});

router.put("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quote ID." });
    }

    const quote = await Quote.findById(req.params.id);

    if (!quote) {
      return res.status(404).json({ message: "Quote not found." });
    }

    await saveImageDocument(quote, req.body, "imageUrl");
    res.json(quote);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to update quote.",
    });
  }
});

router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quote ID." });
    }

    const quote = await Quote.findByIdAndDelete(req.params.id);

    if (!quote) {
      return res.status(404).json({ message: "Quote not found." });
    }

    await removeImage(quote.imageUrl);
    res.json({ message: "Quote deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Unable to delete quote." });
  }
});

module.exports = router;
