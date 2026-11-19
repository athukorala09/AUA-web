const { storage } = require("./imageStorage");
const { isTransientMongoError } = require("./mongoRetry");

async function removeImage(id, imageStorage = storage) {
  try {
    await imageStorage.remove(id);
  } catch (error) {
    // A cleanup failure must not turn a committed database write into an error.
    console.error("Unable to remove unused image:", id, error.message);
  }
}

async function saveImageDocument(document, changes, field, imageStorage = storage) {
  const previous = document[field] || "";
  const prepared = Object.hasOwn(changes, field)
    ? await imageStorage.prepare(changes[field], previous)
    : { value: previous, created: false };

  try {
    // Ignore transport metadata and prevent callers from changing document IDs.
    for (const key of Object.keys(document.constructor.schema.paths)) {
      if (!["_id", "__v", "createdAt", "updatedAt", field].includes(key) && Object.hasOwn(changes, key)) {
        document.set(key, changes[key]);
      }
    }
    document.set(field, prepared.value);
    await document.save();
  } catch (error) {
    if (prepared.created) {
      if (isTransientMongoError(error)) {
        // MongoDB may have committed before the connection dropped. Keep the file
        // so a successfully saved ID cannot point to an image we just deleted.
        console.warn(`Database save outcome uncertain for ${document.constructor.modelName} ${document._id} ${field}; retained image ${prepared.value}. Verify the database reference before removing this file.`);
      } else {
        await removeImage(prepared.value, imageStorage);
      }
    }
    throw error;
  }

  if (previous !== prepared.value) await removeImage(previous, imageStorage);
  return document;
}

module.exports = { saveImageDocument, removeImage };
