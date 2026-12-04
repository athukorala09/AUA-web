const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");

const Bookmark = require("../models/Bookmark");
const Novel = require("../models/Novel");
const Reader = require("../models/Reader");

test("reader accounts own bookmark save, resume, update, and remove flows", async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-reader-bookmark-test-secret-32chars";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const readers = new Map();
  const bookmarks = new Map();
  const novels = new Map();
  const bookmarkKey = (reader, novel) => `${String(reader)}:${String(novel)}`;

  t.mock.method(Reader, "findOne", (filter) => {
    const found =
      [...readers.values()].find((reader) => reader.email === filter.email) ||
      null;

    return {
      select: async () => found,
      then(resolve, reject) {
        return Promise.resolve(found).then(resolve, reject);
      },
    };
  });

  t.mock.method(Reader, "create", async (details) => {
    const reader = new Reader(details);
    readers.set(String(reader._id), reader);
    return reader;
  });

  t.mock.method(Reader, "findById", (id) => {
    const reader = readers.get(String(id)) || null;

    return {
      then(resolve, reject) {
        return Promise.resolve(reader).then(resolve, reject);
      },
    };
  });

  t.mock.method(Novel, "exists", async ({ _id }) =>
    novels.has(String(_id)) ? { _id } : null
  );

  t.mock.method(Novel, "aggregate", async (pipeline) =>
    pipeline[0].$match._id.$in
      .map((id) => novels.get(String(id)))
      .filter(Boolean)
  );

  t.mock.method(Bookmark, "find", (filter) => ({
    sort() {
      return this;
    },
    async lean() {
      return [...bookmarks.values()].filter(
        (bookmark) => String(bookmark.reader) === String(filter.reader)
      );
    },
  }));

  t.mock.method(Bookmark, "findOne", (filter) => ({
    async lean() {
      return (
        bookmarks.get(bookmarkKey(filter.reader, filter.novel)) || null
      );
    },
  }));

  t.mock.method(Bookmark, "findOneAndUpdate", (filter, update) => {
    const key = bookmarkKey(filter.reader, filter.novel);
    const current = bookmarks.get(key);
    const bookmark = current
      ? { ...current, ...update.$set }
      : {
          _id: new mongoose.Types.ObjectId(),
          reader: filter.reader,
          novel: filter.novel,
          ...update.$set,
          updatedAt: new Date(),
        };

    bookmarks.set(key, bookmark);

    return {
      lean: async () => bookmark,
      then(resolve, reject) {
        return Promise.resolve(bookmark).then(resolve, reject);
      },
    };
  });

  t.mock.method(Bookmark, "findOneAndDelete", async (filter) => {
    bookmarks.delete(bookmarkKey(filter.reader, filter.novel));
    return true;
  });

  const novelId = new mongoose.Types.ObjectId();
  novels.set(String(novelId), {
    _id: novelId,
    title: "Bookmarked Novel",
    author: "Writer",
    category: "Fiction",
    synopsis: "A story",
    chapterCount: 4,
    hasCover: false,
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/reader", require("../routes/readerAuthRoutes"));
  app.use("/api/bookmarks", require("../routes/bookmarkRoutes"));

  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.on("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (url, method = "GET", body, cookie = "") =>
    fetch(base + url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  assert.equal((await request("/api/bookmarks")).status, 401);

  const registered = await request("/api/reader/register", "POST", {
    name: "Reader",
    email: "reader@example.test",
    password: "password123",
  });
  assert.equal(registered.status, 201);

  const readerCookie = (registered.headers.get("set-cookie") || "").split(";")[0];
  assert.match(readerCookie, /^readerToken=/);

  const session = await request("/api/reader/me", "GET", undefined, readerCookie);
  assert.equal(session.status, 200);
  assert.equal((await session.json()).reader.email, "reader@example.test");

  const saved = await request(
    `/api/bookmarks/${novelId}`,
    "PUT",
    {
      pageIndex: 4,
      scrollTop: 350,
      chapterIndex: 2,
      chapterTitle: "Chapter 3",
    },
    readerCookie
  );
  assert.equal(saved.status, 200);
  const savedBookmark = (await saved.json()).bookmark;
  assert.equal(savedBookmark.pageIndex, 4);
  assert.equal(savedBookmark.scrollTop, 350);
  assert.equal(savedBookmark.chapterTitle, "Chapter 3");

  const listed = await request("/api/bookmarks", "GET", undefined, readerCookie);
  assert.equal(listed.status, 200);
  const list = (await listed.json()).bookmarks;
  assert.equal(list.length, 1);
  assert.equal(list[0].novel.title, "Bookmarked Novel");
  assert.equal(list[0].pageIndex, 4);

  const updated = await request(
    `/api/bookmarks/${novelId}`,
    "PUT",
    { pageIndex: 7, scrollTop: 900, chapterIndex: 3, chapterTitle: "Chapter 4" },
    readerCookie
  );
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).bookmark.pageIndex, 7);
  assert.equal(bookmarks.size, 1);

  const resumed = await request(
    `/api/bookmarks/${novelId}`,
    "GET",
    undefined,
    readerCookie
  );
  assert.equal(resumed.status, 200);
  assert.equal((await resumed.json()).bookmark.scrollTop, 900);

  const removed = await request(
    `/api/bookmarks/${novelId}`,
    "DELETE",
    undefined,
    readerCookie
  );
  assert.equal(removed.status, 200);
  assert.equal((await request("/api/bookmarks", "GET", undefined, readerCookie)).status, 200);
  assert.equal((await (await request("/api/bookmarks", "GET", undefined, readerCookie)).json()).bookmarks.length, 0);

  const loggedIn = await request("/api/reader/login", "POST", {
    email: "reader@example.test",
    password: "password123",
  });
  assert.equal(loggedIn.status, 200);
  assert.equal((await loggedIn.json()).reader.name, "Reader");
});
