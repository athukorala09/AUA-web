const mongoose = require("mongoose");

const reactionSchema = new mongoose.Schema(
  {
    targetType: {
      type: String,
      required: true,
      enum: ["poem", "novel"],
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    clientId: {
      type: String,
      required: true,
      trim: true,
    },
    reaction: {
      type: String,
      required: true,
      enum: ["heart", "smile", "frown", "sparkles"],
    },
  },
  { timestamps: true }
);

reactionSchema.index({ targetType: 1, targetId: 1, clientId: 1 }, { unique: true });
reactionSchema.index({ targetType: 1, targetId: 1 });

module.exports = mongoose.model("Reaction", reactionSchema);
