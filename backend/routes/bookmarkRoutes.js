const express = require("express");
const mongoose = require("mongoose");

const Bookmark = require("../models/Bookmark");
const Novel = require("../models/Novel");
const protectReader = require("../middleware/readerAuthMiddleware");

const router = express.Router();

router.use(protectReader);

const normalizeNumber = (value, max, fallback = 0) => {
  const number = Number(value);

  if (!Number.isFinite(number)) return fallback;

  return Math.min(max, Math.max(0, Math.floor(number)));
};

const formatBookmark = (bookmark, novel = null) => {
  const novelId = bookmark.novel?._id || bookmark.novel;

  return {
    id: bookmark._id,
    novelId: novelId,
    pageIndex: bookmark.pageIndex || 0,
    scrollTop: bookmark.scrollTop || 0,
    chapterIndex: bookmark.chapterIndex || 0,
    chapterTitle: bookmark.chapterTitle || "",
    updatedAt: bookmark.updatedAt,
    novel,
  };
};

const NOVEL_PROJECTION = {
  $project: {
    title: 1,
    author: 1,
    category: 1,
    synopsis: 1,
    description: 1,
    chapterCount: { $size: { $ifNull: ["$chapters", []] } },
    hasCover: { $ne: ["$coverImage", ""] },
  },
};

// LIST MY BOOKMARKS
router.get("/", async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ reader: req.reader._id })
      .sort({ updatedAt: -1 })
      .lean();
    const ids = bookmarks.map((bookmark) => bookmark.novel);

    const novels = ids.length
      ? await Novel.aggregate([
          { $match: { _id: { $in: ids } } },
          NOVEL_PROJECTION,
        ])
      : [];

    const novelMap = new Map(
      novels.map((novel) => [String(novel._id), novel])
    );

    res.status(200).json({
      bookmarks: bookmarks.map((bookmark) =>
        formatBookmark(bookmark, novelMap.get(String(bookmark.novel)) || null)
      ),
    });
  } catch (error) {
    console.error("Bookmark list error:", error);

    res.status(500).json({
      message: "Unable to load bookmarks.",
    });
  }
});

// GET ONE BOOKMARK
router.get("/:novelId", async (req, res) => {
  try {
    const { novelId } = req.params;

    if (!mongoose.isValidObjectId(novelId)) {
      return res.status(400).json({
        message: "Invalid novel id.",
      });
    }

    const bookmark = await Bookmark.findOne({
      reader: req.reader._id,
      novel: novelId,
    }).lean();

    res.status(200).json({
      bookmark: bookmark ? formatBookmark(bookmark) : null,
    });
  } catch (error) {
    console.error("Bookmark lookup error:", error);

    res.status(500).json({
      message: "Unable to load bookmark.",
    });
  }
});

// SAVE OR UPDATE A BOOKMARK
router.put("/:novelId", async (req, res) => {
  try {
    const { novelId } = req.params;

    if (!mongoose.isValidObjectId(novelId)) {
      return res.status(400).json({
        message: "Invalid novel id.",
      });
    }

    const novelExists = await Novel.exists({ _id: novelId });

    if (!novelExists) {
      return res.status(404).json({
        message: "Novel not found.",
      });
    }

    const { pageIndex, scrollTop, chapterIndex, chapterTitle } = req.body || {};
    const cleanChapterTitle =
      typeof chapterTitle === "string" ? chapterTitle.trim().slice(0, 200) : "";

    const bookmark = await Bookmark.findOneAndUpdate(
      { reader: req.reader._id, novel: novelId },
      {
        $set: {
          pageIndex: normalizeNumber(pageIndex, 100000),
          scrollTop: normalizeNumber(scrollTop, 10000000),
          chapterIndex: normalizeNumber(chapterIndex, 100000),
          chapterTitle: cleanChapterTitle,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      }
    ).lean();

    res.status(200).json({
      bookmark: formatBookmark(bookmark),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "Bookmark was updated elsewhere. Please try again.",
      });
    }

    console.error("Bookmark save error:", error);

    res.status(500).json({
      message: "Unable to save bookmark.",
    });
  }
});

// REMOVE A BOOKMARK
router.delete("/:novelId", async (req, res) => {
  try {
    const { novelId } = req.params;

    if (!mongoose.isValidObjectId(novelId)) {
      return res.status(400).json({
        message: "Invalid novel id.",
      });
    }

    await Bookmark.findOneAndDelete({
      reader: req.reader._id,
      novel: novelId,
    });

    res.status(200).json({
      message: "Bookmark removed.",
    });
  } catch (error) {
    console.error("Bookmark delete error:", error);

    res.status(500).json({
      message: "Unable to remove bookmark.",
    });
  }
});

module.exports = router;
