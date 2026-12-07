const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const Novel = require("../models/Novel");
const Reaction = require("../models/Reaction");
const protectAdmin = require("../middleware/authMiddleware");
const protectPdfAccess = require("../middleware/pdfAccessMiddleware");
const { saveImageDocument, removeImage } = require("../services/imageDocuments");
const { coverStorage } = require("../services/imageStorage");
const pdfStorage = require("../services/pdfStorage");
const { sendImage } = require("./imageRoutes");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: pdfStorage.MAX_PDF_SIZE, files: 1 },
  fileFilter: (req, file, callback) => {
    const isPdf =
      file.fieldname === "pdf" &&
      (file.mimetype === "application/pdf" ||
        path.extname(file.originalname || "").toLowerCase() === ".pdf");

    if (!isPdf) {
      return callback(new Error("Only PDF files are allowed."));
    }

    callback(null, true);
  },
});

const uploadPdf = (req, res, next) => {
  upload.single("pdf")(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "PDF files must be 50MB or smaller."
            : error.message || "Invalid PDF upload.",
      });
    }

    next();
  });
};

const normalizeBody = (body = {}) => {
  const changes = { ...body };

  if (typeof changes.chapters === "string") {
    try {
      changes.chapters = JSON.parse(changes.chapters);
    } catch {
      delete changes.chapters;
    }
  }

  delete changes.pdfFile;
  delete changes.pdfName;
  delete changes.pdfSize;

  return changes;
};

const saveNovelWithPdf = async (document, body, file) => {
  const previousPdf = document.pdfFile || "";
  const changes = normalizeBody(body);
  let prepared = null;

  if (file) {
    prepared = await pdfStorage.prepare(file);
    changes.pdfFile = prepared.id;
    changes.pdfName = prepared.name;
    changes.pdfSize = prepared.size;
  }

  try {
    await saveImageDocument(document, changes, "coverImage", coverStorage);
  } catch (error) {
    if (prepared) await pdfStorage.remove(prepared.id);
    throw error;
  }

  if (prepared && previousPdf && previousPdf !== prepared.id) {
    await pdfStorage.remove(previousPdf);
  }

  return document;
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

    const sortByReactions = req.query.sort === "reactions";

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
          hasPdf: { $ne: [{ $ifNull: ["$pdfFile", ""] }, ""] },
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
          hasPdf: 1,
          chapterCount: 1,
          createdAt: 1,
          updatedAt: 1,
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
      {
        $lookup: {
          from: "reactions",
          let: { novelId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$targetType", "novel"] },
                    { $eq: ["$targetId", "$$novelId"] },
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
          hasPdf: { $ne: [{ $ifNull: ["$pdfFile", ""] }, ""] },
          pdfName: { $ifNull: ["$pdfName", ""] },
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

    return sendImage(res, novel.coverImage);
  } catch (error) {
    res.status(500).json({ message: "Unable to load cover." });
  }
});

// AUTHENTICATED: STREAM NOVEL PDF WITHOUT EXPOSING A DIRECT FILE URL
router.get("/:id/pdf", protectPdfAccess, async (req, res) => {
  try {
    if (req.get("x-novel-pdf-request") !== "1") {
      return res.status(403).json({ message: "Invalid PDF request." });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findById(req.params.id)
      .select("pdfFile")
      .lean();

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    if (!novel.pdfFile) {
      return res.status(404).json({ message: "This novel does not have a PDF." });
    }

    const sent = await pdfStorage.sendPdf(res, novel.pdfFile);

    if (!sent) {
      return res.status(404).json({ message: "PDF not found." });
    }
  } catch (error) {
    if (!res.headersSent) {
      res.status(500).json({ message: "Unable to load PDF." });
    }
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

    const reactionCount = await Reaction.countDocuments({
      targetType: "novel",
      targetId: novel._id,
    });

    const response = {
      ...novel,
      reactionCount,
      hasPdf: Boolean(novel.pdfFile),
    };

    delete response.pdfFile;

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: "Unable to load novel." });
  }
});

// ADMIN: ADD NOVEL
router.post("/", protectAdmin, uploadPdf, async (req, res) => {
  try {
    const novel = await saveNovelWithPdf(new Novel(), req.body, req.file);
    res.status(201).json(novel);
  } catch (error) {
    res.status(400).json({
      message: error.message || "Unable to create novel.",
    });
  }
});

// ADMIN: UPDATE NOVEL
router.put("/:id", protectAdmin, uploadPdf, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid novel ID." });
    }

    const novel = await Novel.findById(req.params.id);

    if (!novel) {
      return res.status(404).json({ message: "Novel not found." });
    }

    await saveNovelWithPdf(novel, req.body, req.file);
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

    await removeImage(novel.coverImage, coverStorage);
    await pdfStorage.remove(novel.pdfFile);
    res.json({ message: "Novel deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Unable to delete novel." });
  }
});

module.exports = router;
