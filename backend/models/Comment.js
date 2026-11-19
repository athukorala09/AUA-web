const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
  {
    poem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Poem",
      index: true,
      default: null,
    },

    novel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Novel",
      index: true,
      default: null,
    },

    userName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

commentSchema.pre("validate", function (next) {
  if (!this.poem && !this.novel) {
    this.invalidate("poem", "A poem or novel is required.");
  }

  if (this.poem && this.novel) {
    this.invalidate("novel", "Only one of poem or novel is allowed.");
  }

  next();
});

module.exports = mongoose.model("Comment", commentSchema);
