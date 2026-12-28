import assert from "node:assert/strict";
import test from "node:test";
import { homeSearch } from "./types.ts";

test("the word null is not a list, order, or tab", () => {
  assert.deepEqual(homeSearch({ tab: "null", order: "null", list: "null" }), { tab: null, order: null, list: null });
  assert.deepEqual(homeSearch({ tab: null, order: null, list: null }), { tab: null, order: null, list: null });
  assert.deepEqual(homeSearch({ tab: "find-wo", order: "po-1", list: "pending" }), { tab: "find-wo", order: "po-1", list: "pending" });
});
