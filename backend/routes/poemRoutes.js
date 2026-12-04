const express = require("express");
const mongoose = require("mongoose");
const Poem = require("../models/Poem");
const Reaction = require("../models/Reaction");
const protectAdmin = require("../middleware/authMiddleware");
const { saveImageDocument, removeImage } = require("../services/imageDocuments");
const { coverStorage } = require("../services/imageStorage");
const { sendImage } = require("./imageRoutes");

const router = express.Router();

// PUBLIC: GET LIGHTWEIGHT POEM PREVIEWS
router.get("/preview", async (req, res) => {
  try {
    const skip = Math.max(0, Number.parseInt(req.query.skip, 10) || 0);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit =
      requestedLimit === 0
        ? 0
        : Math.min(50, Math.max(1, requestedLimit || 5));

    const sortByReactions = req.query.sort === "reactions";

    const term = String(req.query.q || "")
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const match = term
      ? {
          $or: [
            { title: { $regex: term, $options: "i" } },
            { author: { $regex: term, $options: "i" } },
            { category: { $regex: term, $options: "i" } },
            { content: { $regex: term, $options: "i" } },
          ],
        }
      : {};

    const [result] = await Poem.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "comments",
          let: { poemId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$poem", "$$poemId"] },
              },
            },
            { $sort: { createdAt: -1 } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                latest: {
                  $push: {
                    _id: "$_id",
                    userName: "$userName",
                    text: "$text",
                    createdAt: "$createdAt",
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                count: 1,
                latest: { $slice: ["$latest", 2] },
              },
            },
          ],
          as: "commentData",
        },
      },
      {
        $addFields: {
          commentCount: {
            $ifNull: [{ $arrayElemAt: ["$commentData.count", 0] }, 0],
          },
          comments: {
            $ifNull: [{ $arrayElemAt: ["$commentData.latest", 0] }, []],
          },
          hasImage: { $ne: [{ $ifNull: ["$imageUrl", ""] }, ""] },
        },
      },
        { $project: { commentData: 0, imageUrl: 0 } },
        {
          $lookup: {
            from: "reactions",
            let: { poemId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$targetType", "poem"] },
                      { $eq: ["$targetId", "$$poemId"] },
                    ],
                  },
                },
              },
              { $count: "count" },
            ],
            as: "reactionData",
          },
        },
        {
          $addFields: {
            reactionCount: {
              $ifNull: [{ $arrayElemAt: ["$reactionData.count", 0] }, 0],
            },
          },
        },
        { $project: { reactionData: 0 } },
        sortByReactions
          ? { $sort: { reactionCount: -1, createdAt: -1 } }
          : { $sort: { commentCount: -1, createdAt: -1 } },
      {
        $facet: {
          poems: [
            ...(skip ? [{ $skip: skip }] : []),
            ...(limit ? [{ $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    res.json({
      poems: result?.poems || [],
      total: result?.total?.[0]?.count || 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to load poems." });
  }
});

// PUBLIC: GET POEM IMAGE (kept out of list responses)
router.get("/:id/image", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const poem = await Poem.findById(req.params.id).select("imageUrl").lean();

    if (!poem) {
      return res.status(404).json({ message: "Poem not found." });
    }

    return sendImage(res, poem.imageUrl);
  } catch (error) {
    res.status(500).json({ message: "Unable to load image." });
  }
});

// PUBLIC: GET ALL POEMS
router.get("/", async (req, res) => {
  try {
    const query = Poem.find().sort({ createdAt: -1 });
    if (req.query.omitImage === "1") query.select("-imageUrl");
    const poems = await query.lean();
    res.json(poems);
  } catch (error) {
    res.status(500).json({ message: "Unable to load poems." });
  }
});

// PUBLIC: GET ONE POEM
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const poem = await Poem.findById(req.params.id).lean();

    if (!poem) {
      return res.status(404).json({ message: "Poem not found." });
    }

    const reactionCount = await Reaction.countDocuments({
      targetType: "poem",
      targetId: poem._id,
    });

    res.json({ ...poem, reactionCount });
  } catch (error) {
    res.status(500).json({ message: "Unable to load poem." });
  }
});

// ADMIN: ADD POEM
router.post("/", protectAdmin, async (req, res) => {
  try {
    const poem = await saveImageDocument(new Poem(), req.body, "imageUrl", coverStorage);
    res.status(201).json(poem);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to create poem.",
    });
  }
});

// ADMIN: UPDATE POEM
router.put("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const poem = await Poem.findById(req.params.id);

    if (!poem) {
      return res.status(404).json({ message: "Poem not found." });
    }

    await saveImageDocument(poem, req.body, "imageUrl", coverStorage);
    res.json(poem);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to update poem.",
    });
  }
});

// ADMIN: DELETE POEM
router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poem ID." });
    }

    const poem = await Poem.findByIdAndDelete(req.params.id);

    if (!poem) {
      return res.status(404).json({ message: "Poem not found." });
    }

    await removeImage(poem.imageUrl, coverStorage);
    res.json({ message: "Poem deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Unable to delete poem." });
  }
});

module.exports = router;
