const test = require("node:test");
const assert = require("node:assert");
const { retryOnOverload, readErrorCode } = require("../src/services/ai/retry");

const overload = () => new Error('{"error":{"code":503,"message":"high demand","status":"UNAVAILABLE"}}');
const quota = () => new Error('{"error":{"code":429,"message":"quota"}}');
const noSleep = async () => {};

test("readErrorCode reads the HTTP code from a Gemini error", () => {
  assert.strictEqual(readErrorCode(overload()), 503);
  assert.strictEqual(readErrorCode(new Error("This operation was aborted")), null);
});

test("a 503 is retried and the later success is returned", async () => {
  let calls = 0;
  const result = await retryOnOverload(async () => {
    calls++;
    if (calls < 3) throw overload();
    return "ok";
  }, { attempts: 3, delayMs: 0, sleep: noSleep });
  assert.strictEqual(result, "ok");
  assert.strictEqual(calls, 3);
});

test("gives up after the last attempt and throws the 503", async () => {
  let calls = 0;
  await assert.rejects(
    retryOnOverload(async () => { calls++; throw overload(); }, { attempts: 3, delayMs: 0, sleep: noSleep }),
    /503/
  );
  assert.strictEqual(calls, 3);
});

test("quota errors and timeouts are not retried", async () => {
  for (const make of [quota, () => new Error("This operation was aborted")]) {
    let calls = 0;
    await assert.rejects(retryOnOverload(async () => { calls++; throw make(); }, { attempts: 3, delayMs: 0, sleep: noSleep }));
    assert.strictEqual(calls, 1);
  }
});

test("pauses grow with each retry", async () => {
  const pauses = [];
  await assert.rejects(retryOnOverload(async () => { throw overload(); }, {
    attempts: 3, delayMs: 100, sleep: async (ms) => { pauses.push(ms); }
  }));
  assert.deepStrictEqual(pauses, [100, 200]);
});
