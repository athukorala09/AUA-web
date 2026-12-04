const express = require("express");
const mongoose = require("mongoose");
const Reaction = require("../models/Reaction");
const protectReader = require("../middleware/readerAuthMiddleware");

const router = express.Router();

const TARGET_TYPES = {
  poem: "poem",
  poems: "poem",
  novel: "novel",
  novels: "novel",
};

const REACTIONS = ["heart", "smile", "frown", "sparkles"];

const normalizeTargetType = (value) => TARGET_TYPES[String(value || "").toLowerCase()];

const buildSummary = (rows, clientId) => {
  const counts = {};
  const mine = {};

  rows.forEach((row) => {
    const id = String(row.targetId);
    counts[id] = (counts[id] || 0) + 1;

    if (clientId && row.clientId === clientId) {
      mine[id] = row.reaction;
    }
  });

  return { counts, mine };
};

router.get("/:targetType", async (req, res) => {
  try {
    const targetType = normalizeTargetType(req.params.targetType);

    if (!targetType) {
      return res.status(400).json({ message: "Invalid target type." });
    }

    const clientId = String(req.query.clientId || "").trim();
    const rows = await Reaction.find({ targetType })
      .select("targetId clientId reaction")
      .lean();

    res.json(buildSummary(rows, clientId));
  } catch (error) {
    res.status(500).json({ message: "Unable to load reactions." });
  }
});

router.put("/", protectReader, async (req, res) => {
  try {
    const targetType = normalizeTargetType(req.body?.targetType);

    if (!targetType) {
      return res.status(400).json({ message: "Invalid target type." });
    }

    if (!mongoose.isValidObjectId(req.body?.targetId)) {
      return res.status(400).json({ message: "Invalid target ID." });
    }

    const clientId = String(req.body?.clientId || "").trim();

    if (!clientId || clientId.length > 200) {
      return res.status(400).json({ message: "Invalid client ID." });
    }

    const reaction = String(req.body?.reaction || "").trim();

    if (reaction && !REACTIONS.includes(reaction)) {
      return res.status(400).json({ message: "Invalid reaction." });
    }

    const targetId = req.body.targetId;

    if (reaction) {
      await Reaction.findOneAndUpdate(
        { targetType, targetId, clientId },
        { $set: { reaction } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } else {
      await Reaction.deleteOne({ targetType, targetId, clientId });
    }

    const rows = await Reaction.find({ targetType, targetId })
      .select("targetId clientId reaction")
      .lean();

    res.json(buildSummary(rows, clientId));
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to save reaction.",
    });
  }
});

module.exports = router;
