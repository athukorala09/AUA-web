const express = require("express");
const mongoose = require("mongoose");
const Novel = require("../models/Novel");
const protectAdmin = require("../middleware/authMiddleware");

const router = express.Router();

const parseDataUrl = (value) => {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(String(value || ""));

  if (!match) return null;

  return { mime: match[1], buffer: Buffer.from(match[2], "base64") };
};

// PUBLIC: GET ALL NOVELS
router.get("/", async (req, res) => {
  try {
    const novels = await Novel.find().sort({ createdAt: -1 }).lean();
    res.json(novels);
  } catch (error) {
    res.status(500).json({ message: "Unable to load novels." });
  }
});

// PUBLIC: GET NOVEL PREVIEWS (lightweight, paginated)
router.get("/preview", async (req, res) => {
  try {
    const skip = Math.max(0, Number.parseInt(req.query.skip, 10) || 0);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit =
      requestedLimit === 0
        ? 0
        : Math.min(50, Math.max(1, requestedLimit || 5));

    const term = String(req.query.q || "")
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const match = term
      ? {
          $or: [
            { title: { $regex: term, $options: "i" } },
            { author: { $regex: term, $options: "i" } },
            { synopsis: { $regex: term, $options: "i" } },
            { description: { $regex: term, $options: "i" } },
          ],
        }
      : {};

    const [result] = await Novel.aggregate([
      { $match: match },
      {
        $addFields: {
          chapterCount: { $size: { $ifNull: ["$chapters", []] } },
          hasCover: { $ne: [{ $ifNull: ["$coverImage", ""] }, ""] },
        },
      },
      {
        $project: {
          title: 1,
          author: 1,
          category: 1,
          description: 1,
          synopsis: 1,
          hasCover: 1,
          chapterCount: 1,
          createdAt: 1,
        },
      },
      {
        $lookup: {
          from: "comments",
          localField: "_id",
          foreignField: "novel",
          pipeline: [{ $count: "count" }],
          as: "commentCountData",
        },
      },
      {
        $addFields: {
          commentCount: {
            $ifNull: [{ $arrayElemAt: ["$commentCountData.count", 0] }, 0],
          },
        },
      },
      { $project: { commentCountData: 0 } },
      { $sort: { commentCount: -1, createdAt: -1 } },
      {
        $facet: {
          novels: [
            ...(skip ? [{ $skip: skip }] : []),
            ...(limit ? [{ $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    res.json({
      novels: result?.novels || [],
      total: result?.total?.[0]?.count || 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to load novels." });
  }
});

// ADMIN: LIGHTWEIGHT PAGINATED LIST (no chapters, cover data, or full descriptions)
router.get("/admin/list", protectAdmin, async (req, res) => {
  try {
    const skip = Math.max(0, Number.parseInt(req.query.skip, 10) || 0);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const limit = Math.min(50, Math.max(1, requestedLimit || 10));

    const term = String(req.query.q || "")
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const match = term
      ? {
          $or: [
            { title: { $regex: term, $options: "i" } },
            { author: { $regex: term, $options: "i" } },
          ],
        }
      : {};

    const [result] = await Novel.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      {
        $project: {
          title: 1,
          author: 1,
          category: 1,
          preview: {
            $substrCP: [
              {
                $cond: [
                  { $gt: [{ $strLenCP: { $ifNull: ["$synopsis", ""] } }, 0] },
                  "$synopsis",
                  { $ifNull: ["$description", ""] },
                ],
              },
              0,
              160,
            ],
          },
          chapterCount: { $size: { $ifNull: ["$chapters", []] } },
          hasCover: { $ne: [{ $ifNull: ["$coverImage", ""] }, ""] },
        },
      },
      {
        $facet: {
          novels: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ]);

    res.json({
      novels: result?.novels || [],
      total: result?.total?.[0]?.count || 0,
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to load novels." });
  }
});

// PUBLIC: GET NOVEL COVER (kept out of list and reader responses)
router.get("/:id/cover", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findById(req.params.id).select("coverImage").lean();

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    const image = parseDataUrl(novel.coverImage);

    if (!image) {
      return res.status(404).json({ message: "Cover not found." });
    }

    res.set("Cache-Control", "public, max-age=31536000, immutable");
    res.type(image.mime).send(image.buffer);
  } catch (error) {
    res.status(500).json({ message: "Unable to load cover." });
  }
});

// PUBLIC: GET ONE NOVEL
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const omitCover = req.query.omitCover === "1";
    const novel = await Novel.findById(req.params.id)
      .select(omitCover ? "-coverImage" : "")
      .lean();

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    res.json(novel);
  } catch (error) {
    res.status(500).json({ message: "Unable to load novel." });
  }
});

// ADMIN: ADD NOVEL
router.post("/", protectAdmin, async (req, res) => {
  try {
    const novel = await Novel.create(req.body);
    res.status(201).json(novel);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to create novel.",
    });
  }
});

// ADMIN: UPDATE NOVEL
router.put("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    res.json(novel);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to update novel.",
    });
  }
});

// ADMIN: DELETE NOVEL
router.delete("/:id", protectAdmin, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findByIdAndDelete(req.params.id);

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    res.json({ message: "Novel deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Unable to delete novel." });
  }
});

module.exports = router;