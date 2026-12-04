require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");
const { saveImageDocument } = require("../services/imageDocuments");
const { storage, coverStorage } = require("../services/imageStorage");
const { retryMongoRead, isTransientMongoError } = require("../services/mongoRetry");

const imageModels = [
  [Novel, ["coverImage"], coverStorage],
  [Poem, ["imageUrl"], coverStorage],
  [Admin, ["profilePicture", "aboutStoryImage"], storage],
];

async function* migrationDocuments(Model, fields, options) {
  let afterId;
  let cursor;
  let iterator;
  const closeCursor = async () => {
    try {
      await cursor?.close?.();
    } catch {
      // Preserve the original read error when closing an already broken cursor.
    } finally {
      cursor = null;
      iterator = null;
    }
  };
  try {
    while (true) {
      const next = await retryMongoRead(async () => {
        if (!cursor) {
          const query = { $or: fields.map((field) => ({ [field]: /^data:/ })) };
          if (afterId) query._id = { $gt: afterId };
          cursor = Model.find(query).sort({ _id: 1 }).cursor();
          iterator = cursor[Symbol.asyncIterator]();
        }
        return iterator.next();
      }, { ...options, description: `Reading ${Model.modelName} images`, onRetry: closeCursor });
      if (next.done) return;
      yield next.value;
      // Advance only after the caller has finished processing all image fields.
      afterId = next.value._id;
    }
  } finally {
    await closeCursor();
  }
}

async function migrateImageDocuments(models = imageModels, { imageStorage = storage, logger = console, retryOptions = {} } = {}) {
  const result = { migrated: 0, failed: [] };
  for (const [Model, fields, modelStorage = imageStorage] of models) {
    for await (const document of migrationDocuments(Model, fields, { ...retryOptions, logger })) {
      for (const field of fields) {
        const value = document[field];
        if (typeof value !== "string" || !value.startsWith("data:")) continue;
        const record = `${Model.modelName} ${document._id} ${field}`;
        try {
          await saveImageDocument(document, { [field]: value }, field, modelStorage);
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
  await retryMongoRead(async () => {
    await connectDB();
    await mongoose.connection.db.command({ ping: 1 });
  }, { description: "Connecting to Atlas", onRetry: () => mongoose.disconnect() });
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
      if (isTransientMongoError(error)) {
        console.error("Atlas connection attempts were exhausted or a write was interrupted. Check Atlas Network Access for this machine's current IP, cluster status, and firewall/VPN access to port 27017. Completed migrations are preserved; rerun once connectivity is stable.");
      }
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = migrateImages;
module.exports.migrateImageDocuments = migrateImageDocuments;
