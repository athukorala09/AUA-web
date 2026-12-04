const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema(
  {
    reader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Reader",
      required: true,
    },

    novel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Novel",
      required: true,
    },

    pageIndex: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    scrollTop: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    chapterIndex: {
      type: Number,
      default: 0,
      min: 0,
    },

    chapterTitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 200,
    },
  },
  {
    timestamps: true,
  }
);

bookmarkSchema.index({ reader: 1, novel: 1 }, { unique: true });
bookmarkSchema.index({ reader: 1, updatedAt: -1 });

module.exports = mongoose.model("Bookmark", bookmarkSchema);
