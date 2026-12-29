import assert from "node:assert/strict";
import test from "node:test";
import { batchId, readCollapsedBatch, writeCollapsedBatch } from "../lib/banner-collapse.ts";

const FIRST = [{ id: "a1" }, { id: "a2" }];
const SECOND = [{ id: "b1" }, { id: "b2" }];

function storageFor(t) {
  const entries = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, value),
      removeItem: (key) => entries.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  return entries;
}

test("new batches open even with a legacy preference", (t) => {
  const entries = storageFor(t);
  entries.set("followups:collapsed", "1");
  assert.notEqual(readCollapsedBatch("thread-one"), batchId(FIRST));
});

test("the collapsed batch survives a plugin module reload and a fresh RPC copy", async (t) => {
  storageFor(t);
  writeCollapsedBatch("thread-one", batchId(FIRST));
  const reloaded = await import("../lib/banner-collapse.ts?reloaded");
  assert.equal(reloaded.readCollapsedBatch("thread-one"), reloaded.batchId(structuredClone(FIRST)));
});

test("collapsing one batch does not collapse another thread or its next batch", (t) => {
  storageFor(t);
  writeCollapsedBatch("thread-one", batchId(FIRST));
  assert.notEqual(readCollapsedBatch("thread-two"), batchId(FIRST));
  assert.notEqual(readCollapsedBatch("thread-one"), batchId(SECOND));
  writeCollapsedBatch("thread-one", batchId(SECOND));
  assert.equal(readCollapsedBatch("thread-one"), batchId(SECOND));
});

test("reopening a batch clears its saved collapsed state", async (t) => {
  storageFor(t);
  writeCollapsedBatch("thread-one", batchId(FIRST));
  writeCollapsedBatch("thread-two", batchId(SECOND));
  writeCollapsedBatch("thread-one", null);
  const reloaded = await import("../lib/banner-collapse.ts?collapsed");
  assert.notEqual(reloaded.readCollapsedBatch("thread-one"), reloaded.batchId(FIRST));
  assert.equal(reloaded.readCollapsedBatch("thread-two"), reloaded.batchId(SECOND));
});

test("unavailable storage keeps the default open and does not block toggling", (t) => {
  storageFor(t);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() { throw new Error("Storage unavailable"); },
  });
  assert.equal(readCollapsedBatch("thread-one"), null);
  assert.doesNotThrow(() => writeCollapsedBatch("thread-one", batchId(FIRST)));
  assert.doesNotThrow(() => writeCollapsedBatch("thread-one", null));
});
