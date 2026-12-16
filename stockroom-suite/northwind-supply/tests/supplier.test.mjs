// Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { App } from "../script.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridge } from "../bridge/bridge-actions.js";

const app = new App();

test("quote uses the right price break and splits backorders", () => {
  const q = app.getQuote({ lines: [{ sku: "EL-1002", quantity: 60 }, { sku: "EL-1003", quantity: 12 }] });
  assert.equal(q.lines[0].unitPrice, "$8.90");
  assert.equal(q.lines[1].unitsBackordered, 4);
  assert.equal(q.lines[1].leadTimeDays, 21);
  assert.equal(q.deliveryDays, 21);
  assert.equal(q.total, "$2,646.00");
});

test("quote refuses unknown SKUs and bad quantities", () => {
  assert.equal(app.getQuote({ lines: [{ sku: "ZZ", quantity: 1 }] }).ok, false);
  assert.equal(app.getQuote({ lines: [{ sku: "EL-1001", quantity: 0 }] }).ok, false);
  assert.equal(app.getQuote({ lines: [] }).ok, false);
});

test("catalog filters by text", () => {
  assert.equal(app.getCatalog({ query: "mouse" }).items.length, 1);
});

test("both actions are reads; the bridge shares only reads to listed origins", () => {
  for (const reg of [registerActions, registerBridge]) {
    const defs = [];
    reg({ register: (d) => defs.push(d) });
    assert.deepEqual(defs.map((d) => d.name).sort(), ["get_catalog", "get_quote"]);
    assert.ok(defs.every((d) => d.effect === "read"));
  }
  const bridge = [];
  registerBridge({ register: (d) => bridge.push(d) });
  assert.ok(bridge.every((d) => d.availability === "bridge" && d.callerOrigins.length > 0 && d.callerOrigins.every((o) => /^https?:\/\/[^/*]+$/.test(o))));
});
