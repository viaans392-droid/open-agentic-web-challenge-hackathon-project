// Stock inventory page: data, rules and rendering. The page's buttons, site-actions.js and
// site.js all call the same methods on App.page, so they follow one set of rules.
import "./shell.js";
import { Drawer } from "./drawer.js";

export class App {
  static page = null;
  static KEY = "stock-inventory-v1";
  // sku, name, category, on hand, reorder point, reorder qty, cost ¢, price ¢, location, supplier
  static SEED = [
    ["EL-1001", "USB-C Dock 8-in-1", "Electronics", 42, 15, 40, 4800, 8900, "A-01", "Northwind Supply"],
    ["EL-1002", "Wireless Mouse", "Electronics", 12, 20, 60, 950, 2400, "A-02", "Northwind Supply"],
    ["EL-1003", "27in 4K Monitor", "Electronics", 0, 6, 12, 18500, 32900, "A-03", "Northwind Supply"],
    ["OF-2001", "A4 Paper Ream (500)", "Office", 240, 100, 300, 280, 650, "B-01", "Paperline Co"],
    ["OF-2002", "Gel Pens (12 pack)", "Office", 18, 30, 120, 320, 799, "B-02", "Paperline Co"],
    ["OF-2003", "Desk Organizer", "Office", 64, 20, 50, 650, 1499, "B-04", "Paperline Co"],
    ["PK-3001", "Shipping Box M", "Packaging", 520, 200, 600, 55, 140, "C-01", "BoxWorks"],
    ["PK-3002", "Bubble Wrap Roll", "Packaging", 9, 12, 30, 1250, 2600, "C-02", "BoxWorks"],
    ["PK-3003", "Packing Tape (6 pack)", "Packaging", 75, 30, 80, 540, 1199, "C-03", "BoxWorks"],
    ["TL-4001", "Cordless Drill 18V", "Tools", 14, 8, 20, 3900, 7900, "D-01", "Ironside Tools"],
    ["TL-4002", "Socket Set (94 pc)", "Tools", 5, 6, 15, 2800, 5900, "D-02", "Ironside Tools"],
    ["SF-5001", "Safety Gloves (pair)", "Safety", 150, 60, 200, 210, 590, "E-01", "Ironside Tools"],
  ];

  constructor() {
    this.version = 0;
    this.q = "";
    this.filter = "all";
    this.sort = "";
    this.dir = 1;
    this.started = false;
    this.load() || this.reset(false);
  }

  static q(selector) { return document.querySelector(selector) || document.createElement("div"); } // a detached stand-in keeps pages without that part working
  static no(reason, field) { return { ok: false, reason, field }; }
  static usd(cents) { return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  static cents(dollars) { return Math.round(Number(dollars) * 100); }
  static day(date) { return date.toISOString().slice(0, 10); }
  static h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") { el.className = v; } else if (k.startsWith("on")) { el.addEventListener(k.slice(2), v); } else { el.setAttribute(k, v); }
    }
    el.append(...kids);
    return el;
  }

  // ---- data -------------------------------------------------------------------------
  load() {
    try {
      const raw = globalThis.localStorage?.getItem(App.KEY);
      if (!raw) { return false; }
      Object.assign(this, JSON.parse(raw));
      return Array.isArray(this.items);
    } catch (error) { return false; }
  }

  save() {
    try {
      globalThis.localStorage?.setItem(App.KEY, JSON.stringify({ items: this.items, moves: this.moves, orders: this.orders, seq: this.seq }));
    } catch (error) { /* storage can be off; the page still works in memory */ }
  }

  /** Restore the demo data: items, 14 days of generated movements and one open order. */
  reset(render = true) {
    this.items = App.SEED.map(([sku, name, category, quantity, reorderPoint, reorderQty, costCents, priceCents, location, supplier]) =>
      ({ sku, name, category, quantity, reorderPoint, reorderQty, costCents, priceCents, location, supplier }));
    this.moves = [];
    let rand = 7;
    const next = () => { rand = (rand * 48271) % 2147483647; return rand / 2147483647; };
    const now = Date.now();
    for (const item of this.items) {
      let balance = item.quantity;
      for (let d = 0; d < 14; d += 1) {
        const out = Math.ceil(next() * Math.max(2, item.reorderPoint / 4));
        const back = next() > 0.8 && balance >= out ? out : 0;
        const at = new Date(now - d * 86400000 - 3600000).toISOString();
        if (next() > 0.35) { this.moves.push({ at, sku: item.sku, type: "issue", delta: -out, balance, reason: "Customer orders" }); balance += out; }
        if (back) { this.moves.push({ at, sku: item.sku, type: "receive", delta: back, balance, reason: "Supplier delivery" }); balance -= back; }
      }
    }
    this.moves.sort((a, b) => b.at.localeCompare(a.at));
    this.seq = 1001;
    this.orders = [{ id: "PO-1001", supplier: "BoxWorks", lines: [{ sku: "PK-3002", quantity: 30 }], totalCents: 37500, status: "Ordered", at: new Date().toISOString() }];
    if (render) { this.changed(); }
  }

  status(item) { return item.quantity === 0 ? "Out of stock" : item.quantity <= item.reorderPoint ? "Low stock" : "In stock"; }
  find(sku) { const s = String(sku || "").trim().toLowerCase(); return this.items.find((i) => i.sku.toLowerCase() === s); }

  view(item) {
    return { sku: item.sku, name: item.name, category: item.category, quantity: item.quantity, reorderPoint: item.reorderPoint,
      reorderQuantity: item.reorderQty, status: this.status(item), location: item.location, supplier: item.supplier,
      unitCost: App.usd(item.costCents), price: App.usd(item.priceCents), stockValue: App.usd(item.quantity * item.costCents) };
  }

  summary() {
    const low = this.items.filter((i) => i.quantity <= i.reorderPoint);
    return { skus: this.items.length, units: this.items.reduce((n, i) => n + i.quantity, 0),
      value: App.usd(this.items.reduce((n, i) => n + i.quantity * i.costCents, 0)),
      lowStock: low.filter((i) => i.quantity > 0).length, outOfStock: low.filter((i) => i.quantity === 0).length,
      openOrders: this.orders.filter((o) => o.status === "Ordered").length };
  }

  /** Plain-JSON copy of everything the assistant may read. */
  getState() {
    const now = new Date();
    return { version: this.version,
      today: { date: App.day(now), weekday: now.toLocaleDateString("en-US", { weekday: "long" }) },
      note: "Demo inventory kept in this browser. Orders are simulated: nothing is sent to a supplier.",
      summary: this.summary(), items: this.items.map((i) => this.view(i)),
      suppliers: [...new Set(this.items.map((i) => i.supplier))],
      supplierSites: this.supplierSites(), categories: [...new Set(this.items.map((i) => i.category))],
      recentMovements: this.moves.slice(0, 12).map((m) => ({ at: m.at, sku: m.sku, type: m.type, change: m.delta, balance: m.balance, reason: m.reason })),
      purchaseOrders: this.orders.map((o) => ({ id: o.id, supplier: o.supplier, lines: o.lines, total: App.usd(o.totalCents), status: o.status })) };
  }

  // ---- operations (each checks all input first and changes nothing when it refuses) ----
  checkAdjust(d) {
    const item = this.find(d.sku);
    if (!item) { return App.no(`Unknown SKU "${d.sku}". Use a SKU from the inventory state.`, "sku"); }
    const qty = Number(d.quantity);
    if (!Number.isInteger(qty) || qty < (d.mode === "set" ? 0 : 1) || qty > 100000) { return App.no("Quantity must be a whole number (1 or more; 0 or more for a count).", "quantity"); }
    const next = d.mode === "receive" ? item.quantity + qty : d.mode === "issue" ? item.quantity - qty : qty;
    if (!["receive", "issue", "set"].includes(d.mode)) { return App.no("Mode must be receive, issue or set.", "mode"); }
    if (next < 0) { return App.no(`Only ${item.quantity} on hand for ${item.sku}; cannot issue ${qty}.`, "quantity"); }
    return { ok: true, item, next, delta: next - item.quantity };
  }

  adjustStock(d) {
    const check = this.checkAdjust(d);
    if (!check.ok) { return check; }
    check.item.quantity = check.next;
    const reason = String(d.reason || "").trim().slice(0, 120) || (d.mode === "set" ? "Stock count" : d.mode === "receive" ? "Goods received" : "Goods issued");
    this.moves.unshift({ at: new Date().toISOString(), sku: check.item.sku, type: d.mode, delta: check.delta, balance: check.next, reason });
    this.changed();
    return { ok: true, item: this.view(check.item), change: check.delta, version: this.version };
  }

  checkNewItem(d) {
    const sku = String(d.sku || "").trim().toUpperCase();
    const name = String(d.name || "").trim();
    if (!/^[A-Z0-9-]{2,20}$/.test(sku)) { return App.no("SKU needs 2 to 20 letters, digits or hyphens.", "sku"); }
    if (this.find(sku)) { return App.no(`SKU ${sku} already exists.`, "sku"); }
    if (!name) { return App.no("Name is required.", "name"); }
    for (const f of ["quantity", "reorderPoint", "reorderQuantity"]) {
      if (!Number.isInteger(Number(d[f])) || Number(d[f]) < 0 || Number(d[f]) > 1000000) { return App.no(`${f} must be a whole number of 0 or more.`, f); }
    }
    for (const f of ["unitCost", "price"]) {
      if (!(Number(d[f]) >= 0) || Number(d[f]) > 1000000) { return App.no(`${f} must be an amount of 0 or more.`, f); }
    }
    const text = (v, fallback) => String(v || "").trim().slice(0, 60) || fallback;
    return { ok: true, item: { sku, name: name.slice(0, 80), category: text(d.category, "General"), quantity: Number(d.quantity),
      reorderPoint: Number(d.reorderPoint), reorderQty: Number(d.reorderQuantity), costCents: App.cents(d.unitCost), priceCents: App.cents(d.price),
      location: text(d.location, "Unassigned"), supplier: text(d.supplier, "Unassigned") } };
  }

  addItem(d) {
    const check = this.checkNewItem(d);
    if (!check.ok) { return check; }
    this.items.push(check.item);
    this.moves.unshift({ at: new Date().toISOString(), sku: check.item.sku, type: "receive", delta: check.item.quantity, balance: check.item.quantity, reason: "New item" });
    this.changed();
    return { ok: true, item: this.view(check.item), version: this.version };
  }

  checkRemove(d) {
    const item = this.find(d.sku);
    if (!item) { return App.no(`Unknown SKU "${d.sku}".`, "sku"); }
    if (d.expectedVersion !== this.version) { return App.no(`The inventory changed (version ${this.version}). Read it again and retry.`, "expectedVersion"); }
    if (this.orders.some((o) => o.status === "Ordered" && o.lines.some((l) => l.sku === item.sku))) { return App.no(`${item.sku} is on an open purchase order. Receive that order first.`, "sku"); }
    return { ok: true, item: this.view(item), value: App.usd(item.quantity * item.costCents) };
  }

  removeItem(d) {
    const check = this.checkRemove(d);
    if (!check.ok) { return check; }
    this.items = this.items.filter((i) => i.sku !== check.item.sku);
    this.changed();
    return { ok: true, removed: check.item.sku, version: this.version };
  }

  checkOrder(d) {
    if (d.expectedVersion !== this.version) { return App.no(`The inventory changed (version ${this.version}). Read it again and retry.`, "expectedVersion"); }
    const lines = [];
    for (const line of d.lines || []) {
      const item = this.find(line.sku);
      if (!item) { return App.no(`Unknown SKU "${line.sku}".`, "lines"); }
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000) { return App.no(`Quantity for ${item.sku} must be a whole number of 1 or more.`, "lines"); }
      if (lines.some((l) => l.sku === item.sku)) { return App.no(`${item.sku} appears twice.`, "lines"); }
      lines.push({ sku: item.sku, name: item.name, supplier: item.supplier, quantity: line.quantity, cents: line.quantity * item.costCents });
    }
    if (!lines.length) { return App.no("Add at least one line.", "lines"); }
    const suppliers = [...new Set(lines.map((l) => l.supplier))];
    if (suppliers.length > 1) { return App.no(`One order goes to one supplier. These lines belong to: ${suppliers.join(", ")}. Place one order per supplier.`, "lines"); }
    const total = lines.reduce((n, l) => n + l.cents, 0);
    return { ok: true, supplier: suppliers[0], totalCents: total, total: App.usd(total),
      lines: lines.map((l) => ({ sku: l.sku, name: l.name, quantity: l.quantity, lineTotal: App.usd(l.cents) })) };
  }

  createPurchaseOrder(d) {
    const check = this.checkOrder(d);
    if (!check.ok) { return check; }
    this.seq += 1;
    const order = { id: `PO-${this.seq}`, supplier: check.supplier, lines: check.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })), totalCents: check.totalCents, status: "Ordered", at: new Date().toISOString() };
    this.orders.unshift(order);
    this.changed();
    return { ok: true, order: { id: order.id, supplier: order.supplier, total: check.total, lines: check.lines }, note: "Simulated: nothing was sent to the supplier.", version: this.version };
  }

  checkUpdate(d) {
    const item = this.find(d.sku);
    if (!item) { return App.no(`Unknown SKU "${d.sku}".`, "sku"); }
    const next = {};
    for (const f of ["name", "category", "location", "supplier"]) { if (d[f] !== undefined) { const t = String(d[f]).trim(); if (!t) { return App.no(`${f} cannot be empty.`, f); } next[f] = t.slice(0, 80); } }
    for (const f of ["reorderPoint", "reorderQuantity"]) { if (d[f] !== undefined) { if (!Number.isInteger(Number(d[f])) || Number(d[f]) < 0 || Number(d[f]) > 1000000) { return App.no(`${f} must be a whole number of 0 or more.`, f); } next[f === "reorderQuantity" ? "reorderQty" : f] = Number(d[f]); } }
    for (const f of ["unitCost", "price"]) { if (d[f] !== undefined) { if (!(Number(d[f]) >= 0) || Number(d[f]) > 1000000) { return App.no(`${f} must be an amount of 0 or more.`, f); } next[f === "unitCost" ? "costCents" : "priceCents"] = App.cents(d[f]); } }
    if (!Object.keys(next).length) { return App.no("Give at least one field to change.", "sku"); }
    return { ok: true, item, next };
  }

  updateItem(d) {
    const check = this.checkUpdate(d);
    if (!check.ok) { return check; }
    Object.assign(check.item, check.next);
    this.changed();
    return { ok: true, item: this.view(check.item), version: this.version };
  }

  checkReceive(d) {
    const order = this.orders.find((o) => o.id === d.id && o.status === "Ordered");
    if (!order) { return App.no(`No open purchase order "${d.id}".`, "id"); }
    if (d.expectedVersion !== this.version) { return App.no(`The inventory changed (version ${this.version}). Read it again and retry.`, "expectedVersion"); }
    return { ok: true, order, total: App.usd(order.totalCents),
      lines: order.lines.map((l) => ({ sku: l.sku, name: this.find(l.sku)?.name || l.sku, quantity: l.quantity })) };
  }

  /** Mark an order received and add its stock. The page's Receive button passes the current version. */
  receiveOrder(d) {
    const check = this.checkReceive(d);
    if (!check.ok) { return check; }
    check.order.status = "Received";
    for (const line of check.order.lines) {
      const item = this.find(line.sku);
      if (item) { item.quantity += line.quantity; this.moves.unshift({ at: new Date().toISOString(), sku: item.sku, type: "receive", delta: line.quantity, balance: item.quantity, reason: `Received ${check.order.id}` }); }
    }
    this.changed();
    return { ok: true, received: check.order.id, version: this.version };
  }

  /** Days of cover per item from the last 14 days of issues, with a suggested order. */
  analyze() {
    const since = Date.now() - 14 * 86400000;
    const rank = { Critical: 0, Watch: 1, Healthy: 2 };
    const items = this.items.map((i) => {
      const out = this.moves.filter((m) => m.sku === i.sku && m.type === "issue" && Date.parse(m.at) >= since).reduce((n, m) => n - m.delta, 0);
      const perDay = out / 14;
      const cover = perDay > 0 ? Math.round((i.quantity / perDay) * 10) / 10 : null;
      const risk = i.quantity === 0 || (cover !== null && cover < 3) ? "Critical" : i.quantity <= i.reorderPoint || (cover !== null && cover < 7) ? "Watch" : "Healthy";
      const need = risk === "Healthy" ? 0 : Math.max(i.reorderQty, Math.ceil(perDay * 21) - i.quantity);
      return { sku: i.sku, name: i.name, supplier: i.supplier, quantity: i.quantity, unitsIssuedLast14Days: out, avgPerDay: Math.round(perDay * 10) / 10, daysOfCover: cover, risk, suggestedOrderQuantity: need };
    }).sort((a, b) => rank[a.risk] - rank[b.risk] || (a.daysOfCover ?? 1e9) - (b.daysOfCover ?? 1e9));
    return { basis: "Units issued in the last 14 days; suggested order covers about 21 days.", version: this.version, items };
  }

  history(d) {
    const item = this.find(d.sku);
    if (!item) { return App.no(`Unknown SKU "${d.sku}".`, "sku"); }
    const limit = Math.min(Number(d.limit) || 20, 50);
    return { ok: true, item: this.view(item), movements: this.moves.filter((m) => m.sku === item.sku).slice(0, limit).map((m) => ({ at: m.at, type: m.type, change: m.delta, balance: m.balance, reason: m.reason })) };
  }

  /** Show matching rows in the visible table, as if the visitor had typed in the filters. */
  setView(d) {
    const statuses = ["all", "In stock", "Low stock", "Out of stock"];
    if (d.status !== undefined && !statuses.includes(d.status)) { return App.no(`Status must be one of: ${statuses.join(", ")}.`, "status"); }
    this.q = String(d.query ?? this.q).toLowerCase().slice(0, 80);
    this.filter = d.status ?? this.filter;
    if (this.started) { document.querySelector("#search").value = this.q; document.querySelector("#status-filter").value = this.filter; this.render(); }
    return { ok: true, shown: this.rows().length, of: this.items.length };
  }

  /** What other agent sites may read: stock status only, no costs, prices or suppliers. */
  availability() {
    return { items: this.items.map((i) => ({ sku: i.sku, name: i.name, category: i.category, unitsOnHand: i.quantity, status: this.status(i) })) };
  }

  /** Supplier sites this page links to, read from its links, so the assistant can point the visitor there. */
  supplierSites() {
    const link = typeof document !== "undefined" ? document.querySelector("#supplier-link") : null;
    return link ? { "Northwind Supply": link.href } : {};
  }

  /** The inventory as CSV text, one row per item. */
  csv() {
    const cell = (v) => `"${String(v).replaceAll('"', '""')}"`;
    const head = ["sku", "name", "category", "on_hand", "reorder_point", "reorder_quantity", "unit_cost", "price", "location", "supplier", "status"];
    return [head.join(","), ...this.items.map((i) => [i.sku, i.name, i.category, i.quantity, i.reorderPoint, i.reorderQty, (i.costCents / 100).toFixed(2), (i.priceCents / 100).toFixed(2), i.location, i.supplier, this.status(i)].map(cell).join(","))].join("\n");
  }

  rows() {
    const key = { name: (i) => i.name.toLowerCase(), quantity: (i) => i.quantity, status: (i) => ["Out of stock", "Low stock", "In stock"].indexOf(this.status(i)), value: (i) => i.quantity * i.costCents, supplier: (i) => i.supplier.toLowerCase() }[this.sort];
    const rows = this.items.filter((i) => (this.filter === "all" || this.status(i) === this.filter) && `${i.sku} ${i.name} ${i.category} ${i.supplier}`.toLowerCase().includes(this.q));
    return key ? rows.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * this.dir) : rows;
  }

  changed() { this.version += 1; this.save(); if (this.started) { this.render(); } }

  // ---- page --------------------------------------------------------------------------
  static svg(tag, attrs = {}) { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) { e.setAttribute(k, v); } return e; }
  static ask(text) { document.dispatchEvent(new CustomEvent("assistant-ask", { detail: text })); }
  toast(text) { const t = document.querySelector("#toast"); t.textContent = text; t.classList.add("show"); clearTimeout(this.timer); this.timer = setTimeout(() => t.classList.remove("show"), 3800); }

  start() {
    const $ = App.q;
    this.started = true;
    $("#search").addEventListener("input", (e) => { this.q = e.target.value.toLowerCase(); this.render(); });
    $("#status-filter").addEventListener("change", (e) => { this.filter = e.target.value; this.render(); });
    $("#add-btn").addEventListener("click", () => { $("#add-form").reset(); $("#add-error").textContent = ""; $("#add-dialog").showModal(); });
    document.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
      this.dir = this.sort === th.dataset.sort ? -this.dir : 1; this.sort = th.dataset.sort; this.render();
    }));
    $("#export-btn").addEventListener("click", () => {
      const url = URL.createObjectURL(new Blob([this.csv()], { type: "text/csv" }));
      const a = App.h("a", { href: url, download: `inventory-${App.day(new Date())}.csv` });
      document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url); this.toast("Inventory exported as CSV.");
    });
    $("#reset-btn").addEventListener("click", () => { this.reset(); this.toast("Demo data restored."); });
    Drawer.init();
    $("#smart-form").addEventListener("submit", (e) => { e.preventDefault(); const t = $("#smart-input").value.trim(); if (t) { App.ask(`Filter the inventory table: ${t}`); $("#smart-input").value = ""; } });
    $("#add-ai").addEventListener("click", () => { $("#add-dialog").close(); App.ask("I want to add a new item. Ask me for any details you need, then add it."); });
    $("#add-form").addEventListener("submit", (e) => { const r = this.addItem(Object.fromEntries(new FormData(e.target))); if (!r.ok) { e.preventDefault(); $("#add-error").textContent = r.reason; } else { this.toast(`${r.item.name} added.`); } });
    $("#adjust-form").addEventListener("submit", (e) => { const r = this.adjustStock(Object.fromEntries(new FormData(e.target))); if (!r.ok) { e.preventDefault(); $("#adjust-error").textContent = r.reason; } else { this.toast(`${r.item.sku} is now ${r.item.quantity} on hand.`); } });
    document.querySelectorAll("dialog [value=cancel]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) { App.ask(b.dataset.ask); } });
    $("#order-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const lines = [...document.querySelectorAll("#po-lines input")].map((i) => ({ sku: i.dataset.sku, quantity: Number(i.value) })).filter((l) => l.quantity > 0);
      const r = this.createPurchaseOrder({ lines, expectedVersion: this.version });
      this.toast(r.ok ? `${r.order.id} placed (simulated) with ${r.order.supplier}, ${r.order.total}.` : r.reason);
    });
    $("#po-supplier").addEventListener("change", () => this.renderOrderForm());
    document.querySelector("#partner-check")?.addEventListener("click", async () => {
      const out = $("#partner-out"); out.textContent = "Checking…";
      try {
        const manifest = await (await fetch(new URL("agent-manifest.json", $("#supplier-link").href))).json();
        const net = manifest.networks?.[0];
        out.textContent = `Reachable. ${manifest.brand}: network "${net?.name}". ${net?.description}`;
      } catch (error) { out.textContent = "Could not reach the partner site. Is it running, and does it allow this page's origin?"; }
    });
    this.render();
    if (location.hash === "#add" && document.querySelector("#add-dialog")) { $("#add-btn").click(); }
  }

  render() {
    const { h, svg } = App;
    const $ = App.q;
    const s = this.summary();
    const net7 = this.moves.filter((m) => Date.parse(m.at) >= Date.now() - 7 * 86400000 && m.type !== "set").reduce((n, m) => n + m.delta, 0);
    const cats = new Set(this.items.map((i) => i.category)).size;
    const kpi = [
      ["Total SKUs", s.skus, "box", "", `${cats} categories`, "Give me a quick overview of my catalog by category and supplier."],
      ["Units on hand", s.units.toLocaleString("en-US"), "stack", "", `${net7 >= 0 ? "+" : ""}${net7} net this week`, "Where is most of my stock sitting, and is any of it excess?"],
      ["Inventory value", s.value, "coin", "", "at cost", "Break down my inventory value by category and supplier."],
      ["Low stock", s.lowStock, "alert", s.lowStock ? "warn" : "", "at or below reorder point", "Which items are low on stock, and how urgent is each?"],
      ["Out of stock", s.outOfStock, "x", s.outOfStock ? "bad" : "", "need restocking", "Which items are out of stock, and what should I do about them?"],
      ["Open orders", s.openOrders, "truck", "", "awaiting delivery", "Review my open purchase orders."],
    ];
    $("#kpis").replaceChildren(...kpi.map(([label, v, icon, tone, sub, ask]) => h("div", { class: `card kpi ${tone}` }, h("span", { class: `ico i-${icon}`, "aria-hidden": "true" }),
      h("button", { type: "button", class: "spark", "data-ask": ask, "aria-label": `Ask the assistant about ${label.toLowerCase()}` }, "✦"), h("span", { class: "muted" }, label), h("strong", {}, String(v)), h("small", { class: "muted" }, sub))));
    // stock health donut
    const counts = { "In stock": 0, "Low stock": 0, "Out of stock": 0 };
    this.items.forEach((i) => { counts[this.status(i)] += 1; });
    const total = Math.max(1, this.items.length); const C = 2 * Math.PI * 52; let off = 0;
    const donut = svg("svg", { viewBox: "0 0 140 140", class: "donut", role: "img", "aria-label": "Stock health" });
    donut.append(svg("circle", { cx: 70, cy: 70, r: 52, class: "track" }));
    for (const [k, cls] of [["In stock", "g-in"], ["Low stock", "g-low"], ["Out of stock", "g-out"]]) {
      const len = (counts[k] / total) * C;
      if (len) { donut.append(svg("circle", { cx: 70, cy: 70, r: 52, class: `seg ${cls}`, "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": String(-off) })); off += len; }
    }
    const mid = svg("text", { x: 70, y: 68, "text-anchor": "middle", class: "d-num" }); mid.textContent = String(this.items.length);
    const sub = svg("text", { x: 70, y: 86, "text-anchor": "middle", class: "d-sub" }); sub.textContent = "items";
    donut.append(mid, sub);
    $("#health").replaceChildren(donut, h("ul", { class: "key" }, ...Object.entries(counts).map(([k, n], i) => h("li", {}, h("i", { class: ["g-in", "g-low", "g-out"][i] }), k, h("b", {}, String(n))))));
    // value by category
    const byCat = {}; this.items.forEach((i) => { byCat[i.category] = (byCat[i.category] || 0) + i.quantity * i.costCents; });
    const max = Math.max(1, ...Object.values(byCat));
    $("#cat-chart").replaceChildren(...Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => h("div", { class: "bar-row" }, h("span", {}, c), h("div", { class: "bar" }, h("i", { style: `width:${Math.round((v / max) * 100)}%` })), h("b", {}, App.usd(v)))));
    // 14-day flow
    const days = [...Array(14)].map((_, n) => App.day(new Date(Date.now() - (13 - n) * 86400000)));
    const flow = days.map((day) => { const m = this.moves.filter((x) => x.at.slice(0, 10) === day && x.type !== "set"); return { day, in: m.filter((x) => x.delta > 0).reduce((n, x) => n + x.delta, 0), out: m.filter((x) => x.delta < 0).reduce((n, x) => n - x.delta, 0) }; });
    const top = Math.max(1, ...flow.map((f) => Math.max(f.in, f.out)));
    $("#flow-chart").replaceChildren(...flow.map((f) => h("div", { class: "col", title: `${f.day}: ${f.in} in, ${f.out} out` }, h("i", { class: "in", style: `height:${Math.round((f.in / top) * 100)}%` }), h("i", { class: "out", style: `height:${Math.round((f.out / top) * 100)}%` }), h("small", {}, f.day.slice(8)))));
    // insights (computed locally, same numbers the assistant's analyze_stock reads)
    const risky = this.analyze().items.filter((i) => i.risk !== "Healthy").slice(0, 4);
    $("#insights").replaceChildren(...(risky.length ? risky.map((i) => h("li", {}, h("span", { class: `badge ${i.risk === "Critical" ? "out" : "low"}` }, i.risk), h("div", {}, h("b", {}, i.name), h("br"), h("span", { class: "muted" }, i.daysOfCover === null ? `${i.quantity} on hand, no recent sales` : `${i.daysOfCover} days of cover at ${i.avgPerDay}/day`)),
      h("button", { type: "button", class: "ghost sm", onclick: () => { const r = this.createPurchaseOrder({ lines: [{ sku: i.sku, quantity: i.suggestedOrderQuantity }], expectedVersion: this.version }); this.toast(r.ok ? `${r.order.id} placed (simulated).` : r.reason); } }, `Order ${i.suggestedOrderQuantity}`))) : [h("li", {}, "Every item has healthy cover.")]));
    // table
    const rows = this.rows();
    document.querySelectorAll("th[data-sort]").forEach((th) => th.setAttribute("aria-sort", th.dataset.sort === this.sort ? (this.dir > 0 ? "ascending" : "descending") : "none"));
    const btn = (label, fn, cls = "ghost sm") => h("button", { type: "button", class: cls, onclick: fn }, label);
    $("#inventory-body").replaceChildren(...rows.map((i) => {
      const st = this.status(i); const pct = Math.min(100, Math.round((i.quantity / Math.max(1, i.reorderPoint * 3)) * 100));
      return h("tr", {}, h("td", {}, h("b", {}, i.name), h("br"), h("span", { class: "muted" }, `${i.sku} · ${i.category} · ${i.location}`)),
        h("td", { class: "lvl" }, h("div", { class: "meter" }, h("i", { class: st.split(" ")[0].toLowerCase(), style: `width:${pct}%` })), h("span", { class: "muted" }, `${i.quantity} on hand · reorder at ${i.reorderPoint}`)),
        h("td", {}, h("span", { class: `badge ${st.split(" ")[0].toLowerCase()}` }, st)), h("td", { class: "num" }, App.usd(i.quantity * i.costCents)), h("td", {}, i.supplier),
        h("td", { class: "actions" }, btn("Adjust", () => { $("#adjust-form").reset(); $("#adjust-sku").value = i.sku; $("#adjust-title").textContent = `Adjust ${i.name}`; $("#adjust-error").textContent = ""; $("#adjust-dialog").showModal(); }),
          btn("Reorder", () => { const r = this.createPurchaseOrder({ lines: [{ sku: i.sku, quantity: i.reorderQty }], expectedVersion: this.version }); this.toast(r.ok ? `${r.order.id} placed (simulated) for ${i.name}.` : r.reason); }),
          btn("Ask AI", () => App.ask(`What should I know about ${i.name} (${i.sku})? Check its recent movements and cover.`)),
          btn("Remove", () => { const r = this.checkRemove({ sku: i.sku, expectedVersion: this.version }); if (!r.ok) { this.toast(r.reason); } else if (globalThis.confirm(`Remove ${i.name}? This cannot be undone.`)) { this.removeItem({ sku: i.sku, expectedVersion: this.version }); } }, "ghost sm danger")));
    }));
    $("#empty").hidden = rows.length > 0;
    $("#po-list").replaceChildren(...this.orders.slice(0, document.body.dataset.page === "orders" ? 50 : 5).map((o) => h("li", {}, h("div", {}, h("b", {}, o.id), ` · ${o.supplier}`, h("br"), h("span", { class: "muted" }, `${o.lines.length} line(s) · ${App.usd(o.totalCents)}`)),
      o.status === "Ordered" ? btn("Receive", () => { const r = this.receiveOrder({ id: o.id, expectedVersion: this.version }); this.toast(r.ok ? `${o.id} received into stock.` : r.reason); }) : h("span", { class: "badge in" }, "Received"))));
    $("#activity").replaceChildren(...this.moves.slice(0, 7).map((m) => h("li", {}, h("code", {}, m.sku), h("b", { class: m.delta > 0 ? "pos" : "neg" }, ` ${m.delta > 0 ? "+" : ""}${m.delta}`), h("span", { class: "muted" }, ` ${m.reason} · ${m.at.slice(5, 10)}`))));
    this.renderSuppliers();
    this.renderOrderForm();
  }

  renderSuppliers() {
    const box = document.querySelector("#supplier-cards");
    if (!box) { return; }
    const { h } = App; const by = {};
    for (const i of this.items) {
      const s = (by[i.supplier] ||= { name: i.supplier, items: 0, units: 0, cents: 0, low: 0, open: 0 });
      s.items += 1; s.units += i.quantity; s.cents += i.quantity * i.costCents; s.low += i.quantity <= i.reorderPoint ? 1 : 0;
    }
    for (const o of this.orders.filter((x) => x.status === "Ordered")) { if (by[o.supplier]) { by[o.supplier].open += 1; } }
    box.replaceChildren(...Object.values(by).map((s) => h("div", { class: "card sup" }, h("h2", {}, s.name, s.name === "Northwind Supply" ? h("span", { class: "badge in" }, "Linked site") : ""),
      h("dl", { class: "stats" }, ...[["Items", s.items], ["Units on hand", s.units], ["Stock value", App.usd(s.cents)], ["Low or out of stock", s.low], ["Open orders", s.open]].flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, String(v))])),
      h("div", { class: "row wrap" }, h("button", { type: "button", class: "ghost sm", "data-ask": `Plan a restock from ${s.name}: what should I order and what will it cost?` }, "✦ Plan restock"),
        s.name === "Northwind Supply" ? h("button", { type: "button", class: "ghost sm", "data-ask": "Ask Northwind Supply for a quote on what I need to restock from them." }, "✦ Ask for a quote") : ""))));
  }

  renderOrderForm() {
    if (!document.querySelector("#order-form")) { return; }
    const { h } = App; const sel = document.querySelector("#po-supplier");
    const suppliers = [...new Set(this.items.map((i) => i.supplier))];
    const current = suppliers.includes(sel.value) ? sel.value : suppliers[0];
    sel.replaceChildren(...suppliers.map((s) => h("option", { value: s }, s))); sel.value = current;
    const need = Object.fromEntries(this.analyze().items.map((a) => [a.sku, a.suggestedOrderQuantity]));
    document.querySelector("#po-lines").replaceChildren(...this.items.filter((i) => i.supplier === current).map((i) => h("label", { class: "pl" },
      h("span", {}, h("b", {}, i.name), h("br"), h("span", { class: "muted" }, `${i.sku} · ${i.quantity} on hand · ${App.usd(i.costCents)} each`)),
      h("input", { type: "number", min: "0", max: "100000", value: String(need[i.sku] || 0), "data-sku": i.sku, "aria-label": `Units of ${i.name}` }))));
  }
}

// Start only on the site's page, so tests and the action bridge can import this file.
if (typeof document !== "undefined" && document.body?.dataset.page) {
  App.page = new App();
  App.page.start();
}
