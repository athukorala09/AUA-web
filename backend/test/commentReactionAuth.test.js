const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");

const Comment = require("../models/Comment");
const Novel = require("../models/Novel");
const Poem = require("../models/Poem");
const Reaction = require("../models/Reaction");
const Reader = require("../models/Reader");

test("comments and reactions are public to read but require a reader to add", async (t) => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-comment-reaction-test-secret-32chars";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const readers = new Map();
  const comments = new Map();
  const reactions = new Map();
  const reactionKey = (targetType, targetId, clientId) =>
    `${targetType}:${String(targetId)}:${clientId}`;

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

  const poemId = new mongoose.Types.ObjectId();
  const novelId = new mongoose.Types.ObjectId();
  const poems = new Map([[String(poemId), { _id: poemId }]]);
  const novels = new Map([[String(novelId), { _id: novelId }]]);

  t.mock.method(Poem, "findById", async (id) => poems.get(String(id)) || null);
  t.mock.method(Novel, "findById", async (id) => novels.get(String(id)) || null);

  t.mock.method(Comment, "find", (filter) => ({
    async sort() {
      return [...comments.values()].filter((comment) =>
        filter.poem
          ? String(comment.poem) === String(filter.poem)
          : String(comment.novel) === String(filter.novel)
      );
    },
  }));

  t.mock.method(Comment, "create", async (details) => {
    const comment = {
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...details,
    };

    comments.set(String(comment._id), comment);
    return comment;
  });

  t.mock.method(Reaction, "find", (filter) => ({
    select() {
      return this;
    },
    async lean() {
      return [...reactions.values()].filter(
        (reaction) =>
          reaction.targetType === filter.targetType &&
          (!filter.targetId ||
            String(reaction.targetId) === String(filter.targetId))
      );
    },
  }));

  t.mock.method(Reaction, "findOneAndUpdate", async (filter, update) => {
    const key = reactionKey(
      filter.targetType,
      filter.targetId,
      filter.clientId
    );
    const reaction = {
      ...filter,
      ...update.$set,
      targetId: filter.targetId,
    };

    reactions.set(key, reaction);
    return reaction;
  });

  t.mock.method(Reaction, "deleteOne", async (filter) => {
    reactions.delete(
      reactionKey(filter.targetType, filter.targetId, filter.clientId)
    );
    return { deletedCount: 1 };
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/api/reader", require("../routes/readerAuthRoutes"));
  app.use("/api/comments", require("../routes/commentRoutes"));
  app.use("/api/reactions", require("../routes/reactionRoutes"));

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

  assert.equal((await request(`/api/comments/${poemId}`)).status, 200);
  assert.equal((await request(`/api/comments/novel/${novelId}`)).status, 200);
  assert.equal((await request("/api/reactions/poems?clientId=visitor")).status, 200);

  const poemComment = { userName: "Visitor", text: "Nice poem" };
  const novelComment = { userName: "Visitor", text: "Nice novel" };
  const reaction = {
    targetType: "poem",
    targetId: String(poemId),
    clientId: "visitor",
    reaction: "heart",
  };

  assert.equal(
    (await request(`/api/comments/${poemId}`, "POST", poemComment)).status,
    401
  );
  assert.equal(
    (await request(`/api/comments/novel/${novelId}`, "POST", novelComment))
      .status,
    401
  );
  assert.equal((await request("/api/reactions", "PUT", reaction)).status, 401);

  const registered = await request("/api/reader/register", "POST", {
    name: "Reader",
    email: "reader@example.test",
    password: "password123",
  });
  assert.equal(registered.status, 201);
  const readerCookie = (registered.headers.get("set-cookie") || "").split(";")[0];
  assert.match(readerCookie, /^readerToken=/);

  const addedPoemComment = await request(
    `/api/comments/${poemId}`,
    "POST",
    poemComment,
    readerCookie
  );
  assert.equal(addedPoemComment.status, 201);
  assert.equal((await addedPoemComment.json()).text, "Nice poem");

  const addedNovelComment = await request(
    `/api/comments/novel/${novelId}`,
    "POST",
    novelComment,
    readerCookie
  );
  assert.equal(addedNovelComment.status, 201);
  assert.equal((await addedNovelComment.json()).text, "Nice novel");

  const addedReaction = await request(
    "/api/reactions",
    "PUT",
    reaction,
    readerCookie
  );
  assert.equal(addedReaction.status, 200);
  assert.equal((await addedReaction.json()).counts[String(poemId)], 1);

  assert.equal(
    (await (await request(`/api/comments/${poemId}`)).json()).length,
    1
  );
  assert.equal(
    (await (await request(`/api/comments/novel/${novelId}`)).json()).length,
    1
  );
});
