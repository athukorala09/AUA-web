const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const express = require("express");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");
const { createImageStorage, MAX_IMAGE_SIZE } = require("../services/imageStorage");
const { saveImageDocument, removeImage } = require("../services/imageDocuments");
const { createImageRouter, sendImage } = require("../routes/imageRoutes");

const IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const bytes = Buffer.from(IMAGE.split(",")[1], "base64");

async function temporaryStorage(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "aua-images-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return createImageStorage(directory);
}

// Real Mongoose documents and validation; only database persistence is replaced.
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
  test(`${Model.modelName}.${field} stores an ID and preserves it during text edits`, async (t) => {
    const storage = await temporaryStorage(t);
    const document = documentWithLocalSave(Model);
    await saveImageDocument(document, { [field]: IMAGE }, field, storage);
    const id = document[field];
    assert.ok(storage.isImageId(id));
    assert.equal(document.persisted[field], id);
    assert.deepEqual(await fs.readFile(storage.getPath(id)), bytes);
    await saveImageDocument(document, {}, field, storage);
    await saveImageDocument(document, { [field]: id }, field, storage);
    assert.deepEqual(await fs.readdir(storage.directory), [id]);
  });
}

test("replacing, clearing, and deleting images remove only the old file", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  const first = document.coverImage;
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  const second = document.coverImage;
  assert.notEqual(first, second);
  await assert.rejects(fs.access(storage.getPath(first)), { code: "ENOENT" });
  await saveImageDocument(document, { coverImage: "" }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, "");
  assert.deepEqual(await fs.readdir(storage.directory), []);
  const other = await storage.prepare(IMAGE);
  await removeImage(other.value, storage);
  assert.deepEqual(await fs.readdir(storage.directory), []);
});

test("database failure keeps the old file and rolls back the new file", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  const previous = document.coverImage;
  document.save = async () => { throw new Error("Database write failed"); };
  await assert.rejects(saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage), /Database write failed/);
  assert.equal(document.persisted.coverImage, previous);
  assert.deepEqual(await fs.readdir(storage.directory), [previous]);
});

test("Mongoose validation failure leaves no uploaded file", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await assert.rejects(saveImageDocument(document, { title: "", coverImage: IMAGE }, "coverImage", storage), /title/);
  assert.deepEqual(await fs.readdir(storage.directory), []);
});

test("a legacy embedded image can be migrated and rerunning retains the same ID", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave(Novel, { coverImage: IMAGE });
  await saveImageDocument(document, { coverImage: document.coverImage }, "coverImage", storage);
  const id = document.coverImage;
  await saveImageDocument(document, { coverImage: id }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, id);
  assert.deepEqual(await fs.readdir(storage.directory), [id]);
});

test("external image URLs remain URLs and replacing a local file removes it", async (t) => {
  const storage = await temporaryStorage(t);
  const document = documentWithLocalSave();
  await saveImageDocument(document, { coverImage: IMAGE }, "coverImage", storage);
  await saveImageDocument(document, { coverImage: "https://example.test/cover.jpg" }, "coverImage", storage);
  assert.equal(document.persisted.coverImage, "https://example.test/cover.jpg");
  assert.deepEqual(await fs.readdir(storage.directory), []);
});

test("rejects malformed, oversized, unsafe images and other documents' IDs", async (t) => {
  const storage = await temporaryStorage(t);
  const other = await storage.prepare(IMAGE);
  for (const value of [
    null, {}, "../secrets", "javascript:alert(1)", "data:image/svg+xml;base64,PHN2Zz4=",
    "data:image/png;base64,aaaa", IMAGE.replace("image/png", "image/jpeg"),
    `data:image/png;base64,${Buffer.alloc(MAX_IMAGE_SIZE + 1).toString("base64")}`,
    other.value,
  ]) {
    await assert.rejects(storage.prepare(value), { status: 400 });
  }
  assert.throws(() => storage.getPath("../server.js"), { status: 400 });
  await storage.remove("../server.js");
  assert.deepEqual(await fs.readdir(storage.directory), [other.value]);
});

test("HTTP image serving returns bytes, caches unique IDs, and rejects invalid or missing files", async (t) => {
  const storage = await temporaryStorage(t);
  const image = await storage.prepare(IMAGE);
  const app = express();
  app.use("/api/images", createImageRouter(storage));
  app.get("/cover", (_req, res) => sendImage(res, image.value));
  app.get("/legacy", (_req, res) => sendImage(res, IMAGE));
  app.get("/external", (_req, res) => sendImage(res, "https://example.test/image.jpg"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.on("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${base}/api/images/${image.value}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("cache-control"), /immutable/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
  for (const route of ["/api/images/not-an-id", "/api/images/.gitkeep", "/api/images/00000000-0000-4000-8000-000000000000.png"]) {
    assert.equal((await fetch(base + route)).status, 404);
  }
  const redirect = await fetch(`${base}/cover`, { redirect: "manual" });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get("location"), `/api/images/${image.value}`);
  assert.equal(redirect.headers.get("cache-control"), "no-cache");
  const legacy = await fetch(`${base}/legacy`);
  assert.deepEqual(Buffer.from(await legacy.arrayBuffer()), bytes);
  const external = await fetch(`${base}/external`, { redirect: "manual" });
  assert.equal(external.headers.get("location"), "https://example.test/image.jpg");
});
