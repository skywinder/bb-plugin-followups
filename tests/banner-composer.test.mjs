import assert from "node:assert/strict";
import test from "node:test";
import "tsx/esm";
import { JSDOM } from "jsdom";
import { act, fireEvent } from "@testing-library/react";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";

const dom = new JSDOM("<!doctype html><body></body>", { url: "https://bb.test/" });
for (const name of ["window", "document", "navigator", "localStorage", "HTMLElement", "MutationObserver"]) {
  Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
}
const app = await loadPluginApp(() => import("../app.tsx"));
const suggestions = [
  { id: "one", label: "First", draft: "Write the first test." },
  { id: "two", label: "Second", draft: "Write the second test." },
];

async function banner(t, threadId, composer = {}) {
  let state = { enabled: true, status: "ready", suggestions, stats: null };
  const slot = renderSlot(app.composerCustomizations[0].banners[0], {}, {
    composer: { scope: { kind: "thread", threadId }, ...composer },
    rpc: {
      followups_get: () => state,
      followups_dismiss() { state = { ...state, status: "empty", suggestions: [] }; return { dismissed: true }; },
    },
  });
  t.after(() => slot.lifecycle.unmount());
  await act(async () => {});
  return {
    slot,
    rows: () => slot.queryAllByRole("button", { name: /^Draft follow-up:/ }),
    edit: (text) => slot.behavior.setComposerText(text),
    click: (name) => act(async () => { fireEvent.click(slot.getByRole("button", { name })); }),
    async change(next) {
      state = { ...state, ...next };
      await slot.behavior.emitRealtime("followups-changed", { threadId });
    },
  };
}

test("clearing typed and selected drafts restores every choice without another request", async (t) => {
  const f = await banner(t, "repeat");
  assert.equal(f.rows().length, 2);
  const calls = f.slot.inspection.rpcCalls.length;
  await f.edit("My own words");
  assert.equal(f.rows().length, 0);
  await f.edit("");
  for (const item of suggestions) {
    assert.equal(f.rows().length, 2);
    await f.click("Draft follow-up: " + item.label);
    assert.equal(f.slot.inspection.composer.text, item.draft);
    assert.equal(f.rows().length, 0);
    await f.edit("");
    assert.equal(f.rows().length, 2);
    assert.equal(f.slot.queryByText("Drafted"), null);
  }
  assert.deepEqual(f.slot.inspection.rpcCalls.slice(calls), []);
  assert.deepEqual(f.slot.inspection.composer.submits, []);
});

test("an existing draft can still be extended explicitly and cleared", async (t) => {
  const f = await banner(t, "append", { text: "Keep me." });
  assert.equal(f.rows().length, 0);
  await f.click("Show follow-ups");
  const first = f.rows()[0];
  first.focus();
  await act(async () => { fireEvent.keyDown(first, { key: "2" }); });
  assert.equal(f.slot.inspection.composer.text, "Keep me.\n\n" + suggestions[1].draft);
  await f.edit("");
  assert.equal(f.rows().length, 2);
  await f.edit("x");
  assert.equal(f.rows().length, 0);
  assert.deepEqual(f.slot.inspection.composer.submits, []);
});

test("manual collapse applies to one batch and dismissal survives clearing", async (t) => {
  const f = await banner(t, "collapse");
  await f.click("Hide follow-ups");
  await f.edit("x");
  await f.edit("");
  assert.equal(f.rows().length, 0);
  await f.change({ suggestions: [{ ...suggestions[0], id: "new" }] });
  assert.equal(f.rows().length, 1);
  await f.click("Dismiss follow-ups");
  await f.edit("x");
  await f.edit("");
  assert.equal(f.slot.queryByRole("group", { name: "Suggested follow-ups" }), null);
});

test("a new answer or sent message never revives the previous batch", async (t) => {
  const f = await banner(t, "sent");
  await f.click("Draft follow-up: First");
  await f.change({ status: "empty", suggestions: [] });
  await f.edit("");
  assert.equal(f.rows().length, 0);
  await f.edit("in progress");
  await f.change({ status: "ready", suggestions: [suggestions[1]] });
  assert.equal(f.rows().length, 0);
  await f.edit("");
  assert.equal(f.rows().length, 1);
  assert.equal(f.rows()[0].getAttribute("aria-label"), "Draft follow-up: Second");
});

test("compact cards keep the full title, explanation and draft", async (t) => {
  const f = await banner(t, "compact");
  const label = "Проверить восстановление подсказок после очистки";
  const why = "В узком окне пояснение может оказаться длиннее двух строк.";
  const third = { id: "three", label, why, draft: "Проверь восстановление подсказок." };
  await f.change({ suggestions: [...suggestions, third] });
  const rows = f.rows();
  assert.equal(rows.length, 3);
  assert.equal(rows[2].title, label + "\n" + why);
  assert.equal(rows[2].querySelector(".truncate").textContent, label);
  assert.equal(rows[2].querySelector(".line-clamp-2").textContent, why);
  await f.click("Draft follow-up: " + label);
  assert.equal(f.slot.inspection.composer.text, third.draft);
});
