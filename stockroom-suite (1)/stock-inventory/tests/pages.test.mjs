// Run: node --test "tests/*.test.mjs"   Checks the extra pages' data and the assistant deep link.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { App } from "../script.js";
import { Pages } from "../pages.js";
import { AssistantMount } from "../site.js";

const fresh = () => { const p = new App(); p.reset(false); return p; };

test("suppliers: totals add up to the inventory and open orders", () => {
  const p = fresh();
  const list = Pages.suppliers(p);
  assert.equal(list.reduce((n, s) => n + s.items.length, 0), p.items.length);
  assert.equal(list.reduce((n, s) => n + s.valueCents, 0), p.items.reduce((n, i) => n + i.quantity * i.costCents, 0));
  const box = list.find((s) => s.name === "BoxWorks");
  assert.equal(box.openOrders, 1);
  assert.equal(box.openOrderCents, 37500);
  assert.equal(list.find((s) => s.name === "Northwind Supply").outCount, 1);
  assert.ok(list[0].valueCents >= list[list.length - 1].valueCents);
});

test("orders: lines resolve to names, filter by status and summarise", () => {
  const p = fresh();
  const [o] = Pages.orders(p);
  assert.equal(o.lines[0].name, "Bubble Wrap Roll");
  assert.equal(Pages.orders(p, "Received").length, 0);
  const r = p.createPurchaseOrder({ lines: [{ sku: "EL-1002", quantity: 60 }], expectedVersion: p.version });
  p.receiveOrder({ id: r.order.id, expectedVersion: p.version });
  const s = Pages.orderSummary(p);
  assert.deepEqual([s.total, s.open, s.received, s.openUnits], [2, 1, 1, 30]);
});

test("report uses the assistant's analysis and prices the restock", () => {
  const p = fresh();
  const r = Pages.report(p);
  assert.equal(r.rows.length, p.items.length);
  assert.equal(r.rows[0].risk, "Critical");
  const expected = r.rows.filter((x) => x.risk !== "Healthy").reduce((n, x) => n + x.suggestedOrderQuantity * p.find(x.sku).costCents, 0);
  assert.equal(r.restockCents, expected);
  assert.equal(r.restockBySupplier.reduce((n, [, c]) => n + c, 0), expected);
  assert.ok(r.marginPct > 0 && r.marginPct < 100);
});

test("movements filter by sku, type and limit", () => {
  const p = fresh();
  const some = Pages.movements(p, { sku: "EL-1002", type: "issue", limit: 3 });
  assert.ok(some.length <= 3 && some.every((m) => m.sku === "EL-1002" && m.type === "issue"));
  assert.equal(Pages.movements(p, { sku: "NOPE" }).length, 0);
});

test("ask links open the dashboard assistant and are length-limited", () => {
  const href = Pages.askHref("Which item runs out first?  ");
  assert.equal(href, "index.html?ask=Which%20item%20runs%20out%20first%3F#assistant");
  assert.equal(decodeURIComponent(Pages.askHref("x".repeat(900)).split("ask=")[1].split("#")[0]).length, 300);
});

test("a link's question is typed in, tidied and cut, never taken from other parameters", () => {
  assert.equal(AssistantMount.linkedQuestion("?ask=Show%20me%0A%20low%20stock"), "Show me low stock");
  assert.equal(AssistantMount.linkedQuestion("?q=hello"), "");
  assert.equal(AssistantMount.linkedQuestion(""), "");
  assert.equal(AssistantMount.linkedQuestion(`?ask=${"y".repeat(500)}`).length, 300);
});

test("every page links to every other page and loads only its own files", () => {
  const pages = ["index", "orders", "suppliers", "reports", "agents"];
  for (const name of pages) {
    const html = readFileSync(new URL(`../${name}.html`, import.meta.url), "utf8");
    for (const target of ["orders.html", "suppliers.html", "reports.html", "agents.html"]) { assert.ok(html.includes(`href="${target}"`), `${name} lacks a link to ${target}`); }
    for (const src of [...html.matchAll(/(?:src|href)="([^"#?:]+\.(?:json|js|css|html))(?=["#?])/g)].map((m) => m[1])) {
      assert.ok(existsSync(new URL(`../${src}`, import.meta.url)), `${name} points at missing ${src}`);
    }
    if (name !== "index") { assert.ok(!html.includes('id="agent-app"'), `${name} must not mount the assistant`); }
  }
});
