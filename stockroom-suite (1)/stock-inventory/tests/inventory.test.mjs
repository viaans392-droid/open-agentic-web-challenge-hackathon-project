// Run: node --test "tests/*.test.mjs"   (Node 22+). Exercises the page rules and the registered actions.
import test from "node:test";
import assert from "node:assert/strict";
import { App } from "../script.js";
import { registerActions } from "../site-actions.js";
import { AssistantMount } from "../site.js";
import { readFileSync } from "node:fs";

const defs = {};
registerActions({ register: (d) => { defs[d.name] = d; } });
const fresh = () => { App.page = new App(); App.page.reset(false); return App.page; };

test("registers ten actions with the right effects", () => {
  assert.deepEqual(Object.keys(defs).sort(), ["add_item", "adjust_stock", "analyze_stock", "create_purchase_order", "get_inventory_state", "get_item_history", "receive_purchase_order", "remove_item", "set_view", "update_item"]);
  assert.equal(defs.receive_purchase_order.effect, "irreversible");
  assert.equal(defs.set_view.effect, "write");
  assert.equal(defs.remove_item.effect, "irreversible");
  assert.equal(defs.create_purchase_order.effect, "irreversible");
  assert.equal(defs.get_inventory_state.effect, "read");
});

test("state reads plain JSON with status and summary", () => {
  const s = fresh().getState();
  assert.equal(s.items.length, 12);
  assert.equal(s.summary.outOfStock, 1);
  assert.equal(JSON.parse(JSON.stringify(s)).version, s.version);
});

test("adjust stock: receive, issue, set and refusals", () => {
  const p = fresh();
  assert.equal(p.adjustStock({ sku: "el-1002", mode: "receive", quantity: 25 }).item.quantity, 37);
  assert.equal(p.adjustStock({ sku: "EL-1002", mode: "issue", quantity: 7 }).item.quantity, 30);
  assert.equal(p.adjustStock({ sku: "EL-1002", mode: "set", quantity: 0 }).item.status, "Out of stock");
  const v = p.version;
  assert.equal(p.adjustStock({ sku: "EL-1002", mode: "issue", quantity: 1 }).ok, false);
  assert.equal(p.adjustStock({ sku: "NOPE", mode: "set", quantity: 1 }).field, "sku");
  assert.equal(p.version, v);
});

test("add item validates, then adds", () => {
  const p = fresh();
  const ok = { sku: "zz-1", name: "Test", quantity: 5, reorderPoint: 2, reorderQuantity: 10, unitCost: 1.5, price: 3 };
  assert.equal(p.addItem({ ...ok, sku: "EL-1001" }).ok, false);
  assert.equal(p.addItem({ ...ok, price: -1 }).field, "price");
  assert.equal(p.addItem(ok).item.sku, "ZZ-1");
});

test("purchase order: one supplier, version guard, receive adds stock", () => {
  const p = fresh();
  const line = (sku, quantity) => ({ sku, quantity });
  assert.match(p.createPurchaseOrder({ lines: [line("EL-1002", 5), line("OF-2002", 5)], expectedVersion: p.version }).reason, /one supplier/i);
  assert.equal(p.createPurchaseOrder({ lines: [line("EL-1002", 5)], expectedVersion: p.version + 1 }).field, "expectedVersion");
  const r = p.createPurchaseOrder({ lines: [line("EL-1002", 60)], expectedVersion: p.version });
  assert.equal(r.ok, true);
  assert.equal(p.receiveOrder({ id: r.order.id, expectedVersion: 0 }).field, "expectedVersion");
  assert.equal(p.receiveOrder({ id: r.order.id, expectedVersion: p.version }).ok, true);
  assert.equal(p.find("EL-1002").quantity, 72);
});

test("remove item needs a fresh version and no open order", () => {
  const p = fresh();
  assert.equal(p.removeItem({ sku: "PK-3002", expectedVersion: p.version }).ok, false);
  assert.equal(p.removeItem({ sku: "EL-1001", expectedVersion: 99 }).field, "expectedVersion");
  assert.equal(p.removeItem({ sku: "EL-1001", expectedVersion: p.version }).ok, true);
  assert.equal(p.find("EL-1001"), undefined);
});

test("confirmation dialog details come from the page's own checks", () => {
  const p = fresh();
  const d = AssistantMount.reviewDetails("create_purchase_order", { lines: [{ sku: "EL-1002", quantity: 10 }], expectedVersion: p.version });
  assert.equal(d.Supplier, "Northwind Supply");
  assert.ok(AssistantMount.reviewDetails("remove_item", { sku: "XX", expectedVersion: p.version }).refusal);
});

test("update item changes only what is given and refuses bad input", () => {
  const p = fresh();
  assert.equal(p.updateItem({ sku: "EL-1002", reorderPoint: 8, price: 19.99 }).item.price, "$19.99");
  assert.equal(p.find("EL-1002").reorderPoint, 8);
  assert.equal(p.updateItem({ sku: "EL-1002" }).ok, false);
  assert.equal(p.updateItem({ sku: "EL-1002", price: -2 }).field, "price");
});

test("analysis ranks risk, history lists movements, view filters", () => {
  const p = fresh();
  const a = p.analyze();
  assert.equal(a.items[0].risk, "Critical");
  assert.ok(a.items.every((i) => i.risk === "Healthy" || i.suggestedOrderQuantity > 0));
  assert.ok(p.history({ sku: "EL-1002", limit: 3 }).movements.length <= 3);
  assert.equal(p.history({ sku: "NOPE" }).ok, false);
  assert.equal(p.setView({ status: "Out of stock" }).shown, 1);
  assert.equal(p.setView({ status: "bogus" }).ok, false);
});

test("what other sites can read has no costs, prices or suppliers", () => {
  const item = fresh().availability().items[0];
  assert.deepEqual(Object.keys(item).sort(), ["category", "name", "sku", "status", "unitsOnHand"]);
});

test("csv export quotes cells and sorting orders rows", () => {
  const p = fresh();
  assert.equal(p.csv().split("\n").length, 13);
  assert.match(p.csv().split("\n")[1], /^"EL-1001","USB-C Dock 8-in-1"/);
  p.sort = "quantity"; p.dir = 1;
  assert.equal(p.rows()[0].sku, "EL-1003");
  p.dir = -1;
  assert.equal(p.rows()[0].sku, "PK-3001");
});

test("five agents, each holding only the tools its job needs", () => {
  const net = JSON.parse(readFileSync(new URL("../agentic_web_base_network.json", import.meta.url), "utf8"));
  const tools = Object.fromEntries(net.tools.filter((t) => t.instructions).map((t) => [t.name, t.tools]));
  assert.deepEqual(Object.keys(tools).sort(), ["inventory_clerk", "order_desk", "reorder_planner", "stock_analyst", "stock_assistant"]);
  const toolbox = Object.fromEntries(net.tools.map((t) => [t.name, t]));
  const has = (agent, name) => tools[agent].includes(name);
  assert.ok(has("inventory_clerk", "website_remove_item") && !has("inventory_clerk", "website_create_purchase_order"));
  assert.ok(has("order_desk", "website_receive_purchase_order") && !has("order_desk", "website_adjust_stock"));
  assert.ok(tools.reorder_planner.some((t) => /^https?:\/\/[^/]+\/northwind_supply$/.test(t)));
  assert.ok(["stock_analyst", "stock_assistant"].every((a) => !tools[a].some((t) => t.startsWith("website_") && ["website_remove_item", "website_create_purchase_order"].includes(t))));
  assert.ok(toolbox.website_set_view || has("stock_assistant", "website_set_view"));
});
