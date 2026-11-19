require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");
const { saveImageDocument } = require("../services/imageDocuments");

async function migrateImages() {
  await connectDB();
  let count = 0;
  for (const [Model, fields] of [
    [Novel, ["coverImage"]],
    [Poem, ["imageUrl"]],
    [Admin, ["profilePicture", "aboutStoryImage"]],
  ]) {
    for await (const document of Model.find({
      $or: fields.map((field) => ({ [field]: /^data:/ })),
    }).cursor()) {
      for (const field of fields) {
        const value = document[field];
        if (typeof value !== "string" || !value.startsWith("data:")) continue;
        await saveImageDocument(document, { [field]: value }, field);
        count += 1;
        console.log(`Migrated ${Model.modelName} ${document._id} ${field}`);
      }
    }
  }
  console.log(`Migrated ${count} image(s). Existing IDs and external URLs were left unchanged.`);
}

if (require.main === module) {
  migrateImages()
    .catch((error) => {
      console.error("Image migration failed:", error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = migrateImages;
