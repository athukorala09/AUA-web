const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");
const { createImageStorage, MAX_IMAGE_SIZE, parseDataUrl } = require("../services/imageStorage");
const { saveImageDocument, removeImage } = require("../services/imageDocuments");

const IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const IMAGE2 = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";

async function temporaryStorage(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "aua-images-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return createImageStorage(directory);
}

function documentWithLocalSave(Model = Novel, properties = {}) {
  const document = new Model({
    title: "Book", author: "Author", category: "Fiction", content: "Poem",
    name: "Admin", email: "admin@example.test", password: "hashed-password",
    ...properties,
  });
  document.save = async () => {
    await document.validate();
    document.persisted = document.toObject();
    return document;
  };
  return document;
}

for (const [Model, field] of [[Novel, "coverImage"], [Poem, "imageUrl"], [Admin, "profilePicture"], [Admin, "aboutStoryImage"]]) {
  test(`${Model.modelName}.${field} stores Base64 and preserves it during text edits`, async (t) => {
    const storage = await temporaryStorage(t);
    const document = documentWithLocalSave(Model);
    await saveImageDocument(document, { [field]: IMAGE }, field, storage);
    assert.equal(document[field], IMAGE);
    assert.equal(document.persisted[field], IMAGE);
    await saveImageDocument(document, {}, field, storage);
    await saveImageDocument(document, { [field]: IMAGE }, field, storage);
    assert.equal(document.persisted[field], IMAGE);
  });
}

test("replacing and clearing Base64 images works", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, IMAGE);
  await saveImageDocument(document, { coverImage: IMAGE2 }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, IMAGE2);
  await saveImageDocument(document, { coverImage: "" }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, "");
});

test("database failure leaves document unchanged", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  document.save = async () => { throw new Error("Database write failed"); };
  await assert.rejects(saveImageDocument(document, { coverImage: IMAGE2 }, "coverImage", storage), /Database write failed/);
});

test("Mongoose validation failure rejects invalid document", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await assert.rejects(saveImageDocument(document, { title: "", coverImage: IMAGE }, "coverImage", storage), /title/);
});

test("external image URLs remain URLs", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: "https://example.test/cover.jpg" }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, "https://example.test/cover.jpg");
});

test("rejects malformed, oversized, or unsafe images", async (t) => {
  const storage = await temporaryStorage(t);
  for (const value of [
    null, {}, "../secrets", "javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,aaaa",
    `data:image/png;base64,${Buffer.alloc(MAX_IMAGE_SIZE + 1).toString("base64")}`,
  ]) {
    await assert.rejects(storage.prepare(value), { status: 400 });
  }
  assert.throws(() => storage.getPath("../server.js"), { status: 400 });
  await removeImage("../server.js", storage);
});

test("parseDataUrl validates supported image data", async () => {
  const parsed = parseDataUrl(IMAGE);
  assert.equal(parsed.mime, "image/png");
  assert.ok(parsed.buffer.length > 0);
});
