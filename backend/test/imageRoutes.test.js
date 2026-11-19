const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const { storage, createImageStorage } = require("../services/imageStorage");
const { createImageRouter } = require("../routes/imageRoutes");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Admin = require("../models/Admin");

const IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";

test("authenticated HTTP upload/edit/delete flows use file IDs for all image fields", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "aua-image-routes-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const files = createImageStorage(directory);
  t.mock.method(storage, "prepare", files.prepare.bind(files));
  t.mock.method(storage, "remove", files.remove.bind(files));
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-image-route-test-secret-with-32-characters";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  // In-memory persistence boundary; routes, auth, Mongoose validation and disk IO
  // run normally. No connection to the configured production database is made.
  const database = new Map();
  for (const Model of [Novel, Poem, Admin]) {
    const records = new Map();
    database.set(Model, records);
    t.mock.method(Model.prototype, "save", async function () {
      await this.validate();
      records.set(String(this._id), this.toObject());
      return this;
    });
    t.mock.method(Model, "findById", (id) => {
      const stored = records.get(String(id));
      const document = stored ? Model.hydrate(stored) : null;
      return {
        select() { return this; },
        lean() { return Promise.resolve(stored || null); },
        then(resolve, reject) { return Promise.resolve(document).then(resolve, reject); },
      };
    });
    if (Model !== Admin) {
      t.mock.method(Model, "findByIdAndDelete", async (id) => {
        const stored = records.get(String(id));
        records.delete(String(id));
        return stored ? Model.hydrate(stored) : null;
      });
    } else {
      t.mock.method(Model, "findOne", () => ({
        select: async () => records.values().next().value,
      }));
    }
  }
  const admin = new Admin({ name: "Admin", email: "admin@example.test", password: "hash" });
  await admin.save();
  const token = jwt.sign({ id: admin._id, role: "admin" }, process.env.JWT_SECRET);
  const app = express();
  app.use(express.json({ limit: "8mb" }));
  app.use(cookieParser());
  app.use("/api/images", createImageRouter(files));
  app.use("/api/novels", require("../routes/novelRoutes"));
  app.use("/api/poems", require("../routes/poemRoutes"));
  app.use("/api/auth", require("../routes/authRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.on("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (url, method = "GET", body, authenticated = true) => fetch(base + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(authenticated ? { Cookie: `adminToken=${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  for (const [Model, resource, field, imageRoute] of [
    [Novel, "novels", "coverImage", "cover"],
    [Poem, "poems", "imageUrl", "image"],
  ]) {
    const payload = { title: "Title", author: "Author", category: "Fiction", content: "Text", [field]: IMAGE };
    assert.equal((await request(`/api/${resource}`, "POST", payload, false)).status, 401);
    assert.equal((await request(`/api/${resource}`, "POST", { ...payload, title: "" })).status, 400);
    assert.deepEqual(await fs.readdir(directory), []);
    const created = await request(`/api/${resource}`, "POST", payload);
    assert.equal(created.status, 201);
    const document = await created.json();
    const id = document[field];
    assert.ok(files.isImageId(id));
    assert.equal(database.get(Model).get(document._id)[field], id);
    const url = `/api/${resource}/${document._id}`;
    assert.equal((await request(`${url}/${imageRoute}`)).status, 200);
    assert.equal((await request(url, "PUT", { title: "Edited" })).status, 200);
    assert.equal(database.get(Model).get(document._id)[field], id);
    const replaced = await request(url, "PUT", { [field]: IMAGE });
    assert.equal(replaced.status, 200);
    const nextId = (await replaced.json())[field];
    assert.notEqual(nextId, id);
    assert.equal((await request(`/api/images/${id}`)).status, 404);
    assert.equal((await request(`/api/images/${nextId}`)).status, 200);
    assert.equal((await request(url, "DELETE")).status, 200);
    assert.equal((await request(`/api/images/${nextId}`)).status, 404);
    assert.equal((await request(url, "PUT", { [field]: IMAGE })).status, 404);
    assert.deepEqual(await fs.readdir(directory), []);
  }

  assert.equal((await request("/api/auth/profile", "PUT", { profilePicture: IMAGE }, false)).status, 401);
  const profile = await request("/api/auth/profile", "PUT", { profilePicture: IMAGE });
  assert.equal(profile.status, 200);
  const profileId = (await profile.json()).admin.profilePicture;
  assert.ok(files.isImageId(profileId));
  assert.equal(database.get(Admin).get(String(admin._id)).profilePicture, profileId);
  assert.equal((await request(`/api/images/${profileId}`)).status, 200);

  const about = await request("/api/auth/about-image", "PUT", { image: IMAGE });
  assert.equal(about.status, 200);
  const aboutId = (await about.json()).image;
  assert.ok(files.isImageId(aboutId));
  assert.equal((await (await request("/api/auth/about-image")).json()).image, aboutId);
  assert.equal((await request(`/api/images/${aboutId}`)).status, 200);
  assert.equal((await request("/api/auth/profile", "PUT", { profilePicture: "" })).status, 200);
  assert.equal((await request("/api/auth/about-image", "PUT", { image: "" })).status, 200);
  assert.deepEqual(await fs.readdir(directory), []);
});
