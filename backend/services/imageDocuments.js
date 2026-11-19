const { storage } = require("./imageStorage");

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
    if (prepared.created) await removeImage(prepared.value, imageStorage);
    throw error;
  }

  if (previous !== prepared.value) await removeImage(previous, imageStorage);
  return document;
}

module.exports = { saveImageDocument, removeImage };
