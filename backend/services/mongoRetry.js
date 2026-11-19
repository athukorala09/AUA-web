const { setTimeout: wait } = require("node:timers/promises");

function isTransientMongoError(error) {
  const seen = new Set();
  for (let current = error; current && !seen.has(current); current = current.cause) {
    seen.add(current);
    if ([
      "MongoNetworkError", "MongoNetworkTimeoutError", "MongoPoolClearedError",
      "PoolClearedOnNetworkError", "MongoServerSelectionError", "MongooseServerSelectionError",
    ].includes(current.name)) return true;
    if (current.hasErrorLabel?.("RetryableReadError") || current.hasErrorLabel?.("PoolRequstedRetry")) return true;
  }
  return false;
}

// Use only for connection establishment and reads, never to replay application writes.
async function retryMongoRead(operation, {
  attempts = 3, delayMs = 500, sleep = wait, logger = console,
  description = "MongoDB read", onRetry = async () => {},
} = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isTransientMongoError(error) || attempt >= attempts) throw error;
      const delay = delayMs * attempt;
      (logger.warn || logger.log).call(logger, `${description} interrupted (${error.name}); retrying ${attempt + 1}/${attempts} in ${delay}ms.`);
      await onRetry(error);
      await sleep(delay);
    }
  }
}

module.exports = { retryMongoRead, isTransientMongoError };
