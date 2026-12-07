const mongoose = require("mongoose");

const chapterSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
  },
  { _id: true }
);

const novelSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    synopsis: {
      type: String,
      default: "",
    },
    coverImage: {
      type: String,
      default: "",
    },
    chapters: {
      type: [chapterSchema],
      default: [],
    },
    pdfFile: {
      type: String,
      default: "",
    },
    pdfName: {
      type: String,
      default: "",
    },
    pdfSize: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true, optimisticConcurrency: true }
);

novelSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Novel", novelSchema);
