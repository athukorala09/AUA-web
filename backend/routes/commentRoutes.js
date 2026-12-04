const express = require("express");
const mongoose = require("mongoose");
const Comment = require("../models/Comment");
const Poem = require("../models/Poem");
const Novel = require("../models/Novel");
const protectReader = require("../middleware/readerAuthMiddleware");

const router = express.Router();

router.get("/novel/:novelId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.novelId)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const comments = await Comment.find({ novel: req.params.novelId }).sort({
      createdAt: 1,
    });

    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: "Unable to load comments." });
  }
});

router.post("/novel/:novelId", protectReader, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.novelId)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findById(req.params.novelId);

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    const userName = String(req.body.userName || "").trim();
    const text = String(req.body.text || "").trim();

    if (!userName || !text) {
      return res
        .status(400)
        .json({ message: "Name and comment text are required." });
    }

    const comment = await Comment.create({
      novel: novel._id,
      userName,
      text,
    });

    res.status(201).json(comment);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to add comment.",
    });
  }
});

// PUBLIC: GET ALL COMMENTS FOR A POEM
router.get("/:poemId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.poemId)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const comments = await Comment.find({ poem: req.params.poemId }).sort({
      createdAt: 1,
    });

    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: "Unable to load comments." });
  }
});

router.post("/:poemId", protectReader, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.poemId)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const poem = await Poem.findById(req.params.poemId);

    if (!poem) {
      return res.status(404).json({ message: "Poem not found." });
    }

    const userName = String(req.body.userName || "").trim();
    const text = String(req.body.text || "").trim();

    if (!userName || !text) {
      return res
        .status(400)
        .json({ message: "Name and comment text are required." });
    }

    const comment = await Comment.create({
      poem: poem._id,
      userName,
      text,
    });

    res.status(201).json(comment);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to add comment.",
    });
  }
});

module.exports = router;
