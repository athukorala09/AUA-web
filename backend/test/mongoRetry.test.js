const { test } = require("node:test");
const assert = require("node:assert/strict");
const { retryMongoRead, isTransientMongoError } = require("../services/mongoRetry");

test("MongoDB read retries recover a cleared connection pool with bounded backoff", async () => {
  let calls = 0;
  let resets = 0;
  const delays = [];
  const logs = [];
  const result = await retryMongoRead(async () => {
    calls += 1;
    if (calls < 3) throw Object.assign(new Error("TLS connection interrupted"), { name: "MongoPoolClearedError" });
    return "connected";
  }, {
    sleep: async (delay) => delays.push(delay),
    logger: { warn: (message) => logs.push(message) },
    onRetry: async () => { resets += 1; },
  });
  assert.equal(result, "connected");
  assert.equal(calls, 3);
  assert.equal(resets, 2);
  assert.deepEqual(delays, [500, 1000]);
  assert.equal(logs.length, 2);
});

test("persistent MongoDB network failures stop after three attempts", async () => {
  let calls = 0;
  const error = Object.assign(new Error("TLS alert 80"), { name: "MongoNetworkError" });
  await assert.rejects(retryMongoRead(async () => { calls += 1; throw error; }, {
    sleep: async () => {}, logger: { warn() {} },
  }), (actual) => actual === error);
  assert.equal(calls, 3);
});

test("authentication, file, and validation failures are not retried", async () => {
  for (const error of [
    Object.assign(new Error("Authentication failed"), { name: "MongoServerError", code: 18 }),
    Object.assign(new Error("Disk full"), { code: "ENOSPC" }),
    Object.assign(new Error("Invalid document"), { name: "ValidationError" }),
  ]) {
    let calls = 0;
    await assert.rejects(retryMongoRead(async () => { calls += 1; throw error; }), (actual) => actual === error);
    assert.equal(calls, 1);
  }
});

test("transient MongoDB errors are recognized through their causes", () => {
  const network = Object.assign(new Error("TLS error"), { name: "MongoNetworkError" });
  assert.equal(isTransientMongoError(new Error("Migration interrupted", { cause: network })), true);
  const circular = new Error("Other failure");
  circular.cause = circular;
  assert.equal(isTransientMongoError(circular), false);
});
