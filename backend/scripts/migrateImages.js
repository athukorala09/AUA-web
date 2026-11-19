require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");
const { saveImageDocument } = require("../services/imageDocuments");
const { storage } = require("../services/imageStorage");

const imageModels = [
  [Novel, ["coverImage"]],
  [Poem, ["imageUrl"]],
  [Admin, ["profilePicture", "aboutStoryImage"]],
];

async function migrateImageDocuments(models = imageModels, { imageStorage = storage, logger = console } = {}) {
  const result = { migrated: 0, failed: [] };
  for (const [Model, fields] of models) {
    for await (const document of Model.find({
      $or: fields.map((field) => ({ [field]: /^data:/ })),
    }).cursor()) {
      for (const field of fields) {
        const value = document[field];
        if (typeof value !== "string" || !value.startsWith("data:")) continue;
        const record = `${Model.modelName} ${document._id} ${field}`;
        try {
          await saveImageDocument(document, { [field]: value }, field, imageStorage);
          result.migrated += 1;
          logger.log(`Migrated ${record}`);
        } catch (error) {
          if (error.status !== 400) {
            throw new Error(`Unable to migrate ${record}: ${error.message}`, { cause: error });
          }
          result.failed.push({ model: Model.modelName, id: String(document._id), field, message: error.message });
          logger.error(`Skipped ${record}: ${error.message} Original database value retained.`);
        }
      }
    }
  }
  return result;
}

async function migrateImages() {
  await connectDB();
  const result = await migrateImageDocuments();
  console.log(`Migrated ${result.migrated} image(s); skipped ${result.failed.length}. Existing IDs and external URLs were left unchanged.`);
  if (result.failed.length) {
    throw new Error(`${result.failed.length} image(s) need replacement. See the skipped record IDs and fields above, replace those images in the dashboard, then rerun the migration.`);
  }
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
module.exports.migrateImageDocuments = migrateImageDocuments;
