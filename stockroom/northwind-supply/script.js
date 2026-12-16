// Northwind Supply: a wholesale catalog with quantity price breaks and lead times. The page,
// site-actions.js and bridge/bridge-actions.js all call the same methods, so the page, this
// site's own assistant and other agent sites that ask for quotes get the same numbers.
import "./shell.js";
import { Drawer } from "./drawer.js";

export class App {
  static page = null;
  // sku, name, category, units available, lead days, lead days for backordered units, [[min qty, unit price ¢], ...]
  static CATALOG = [
    ["EL-1001", "USB-C Dock 8-in-1", "Electronics", 120, 3, 12, [[1, 4800], [25, 4550], [100, 4300]]],
    ["EL-1002", "Wireless Mouse", "Electronics", 400, 2, 10, [[1, 950], [50, 890], [200, 825]]],
    ["EL-1003", "27in 4K Monitor", "Electronics", 8, 10, 21, [[1, 18500], [10, 17600]]],
    ["EL-1004", "Webcam 1080p", "Electronics", 60, 4, 14, [[1, 2200], [40, 2000]]],
    ["EL-1005", "Laptop Stand", "Electronics", 150, 3, 12, [[1, 1450], [50, 1325]]],
  ].map(([sku, name, category, stock, leadDays, backorderDays, tiers]) => ({ sku, name, category, stock, leadDays, backorderDays, tiers }));

  static q(selector) { return document.querySelector(selector) || document.createElement("div"); }
  static no(reason, field) { return { ok: false, reason, field }; }
  static usd(cents) { return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`; }
  static h(tag, props = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (k === "class") { el.className = v; } else if (k.startsWith("on")) { el.addEventListener(k.slice(2), v); } else { el.setAttribute(k, v); } }
    el.append(...kids);
    return el;
  }

  find(sku) { const s = String(sku || "").trim().toLowerCase(); return App.CATALOG.find((i) => i.sku.toLowerCase() === s); }
  unit(item, qty) { return [...item.tiers].reverse().find(([min]) => qty >= min)[1]; }
  tiers(item) { return item.tiers.map(([min, cents]) => ({ minQuantity: min, unitPrice: App.usd(cents) })); }

  getCatalog(d = {}) {
    const q = String(d.query || "").toLowerCase();
    const items = App.CATALOG.filter((i) => `${i.sku} ${i.name} ${i.category}`.toLowerCase().includes(q))
      .map((i) => ({ sku: i.sku, name: i.name, category: i.category, unitsAvailable: i.stock, leadTimeDays: i.leadDays, priceTiers: this.tiers(i) }));
    return { ok: true, supplier: "Northwind Supply", currency: "USD", items };
  }

  /** An indicative quote: price breaks by quantity, units ready to ship and backordered, and lead time. */
  getQuote(d) {
    const lines = [];
    if (!Array.isArray(d.lines) || !d.lines.length || d.lines.length > 20) { return App.no("Give 1 to 20 lines, each with a sku and a quantity.", "lines"); }
    for (const line of d.lines) {
      const item = this.find(line.sku);
      if (!item) { return App.no(`Northwind Supply does not carry "${line.sku}".`, "lines"); }
      if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 100000) { return App.no(`Quantity for ${item.sku} must be a whole number of 1 or more.`, "lines"); }
      const ready = Math.min(line.quantity, item.stock);
      const back = line.quantity - ready;
      const cents = this.unit(item, line.quantity);
      lines.push({ sku: item.sku, name: item.name, quantity: line.quantity, unitPrice: App.usd(cents), lineTotal: App.usd(cents * line.quantity), cents: cents * line.quantity,
        unitsReadyToShip: ready, unitsBackordered: back, leadTimeDays: back ? item.backorderDays : item.leadDays });
    }
    const total = lines.reduce((n, l) => n + l.cents, 0);
    const valid = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    return { ok: true, supplier: "Northwind Supply", note: "Indicative quote. This site takes no orders.", validUntil: valid, total: App.usd(total),
      deliveryDays: Math.max(...lines.map((l) => l.leadTimeDays)), lines: lines.map(({ cents, ...rest }) => rest) };
  }

  start() {
    const { h } = App; const $ = App.q;
    Drawer.init();
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) { document.dispatchEvent(new CustomEvent("assistant-ask", { detail: b.dataset.ask })); } });
    $("#catalog-body").replaceChildren(...App.CATALOG.map((i) => h("tr", {}, h("td", {}, h("b", {}, i.name), h("br"), h("span", { class: "muted" }, `${i.sku} · ${i.category}`)),
      h("td", { class: "num" }, String(i.stock)), h("td", { class: "num" }, `${i.leadDays} days`), h("td", {}, i.tiers.map(([m, c]) => `${m}+ ${App.usd(c)}`).join("  ·  ")),
      h("td", { class: "actions" }, h("button", { type: "button", class: "ghost sm", "data-ask": `Quote 50 of ${i.sku} (${i.name}) and tell me the delivery time.` }, "✦ Quote")))));
    this.startQuote();
  }

  /** Quote builder page: several lines, priced with the same getQuote the agents use. */
  startQuote() {
    const box = document.querySelector("#qlines");
    if (!box) { return; }
    const { h } = App;
    const row = (sku, qty) => {
      const sel = h("select", { "aria-label": "Item" }, ...App.CATALOG.map((i) => h("option", { value: i.sku }, `${i.sku} · ${i.name}`)));
      sel.value = sku;
      return h("div", { class: "qline" }, sel, h("input", { type: "number", min: "1", max: "100000", value: String(qty), "aria-label": "Quantity" }), h("button", { type: "button", class: "ghost sm", onclick: (e) => e.target.closest(".qline").remove() }, "Remove"));
    };
    const lines = () => [...box.querySelectorAll(".qline")].map((l) => ({ sku: l.querySelector("select").value, quantity: Number(l.querySelector("input").value) }));
    box.append(row("EL-1002", 60), row("EL-1003", 12));
    document.querySelector("#add-line").addEventListener("click", () => box.append(row("EL-1001", 10)));
    document.querySelector("#quote-ai").addEventListener("click", () => document.dispatchEvent(new CustomEvent("assistant-ask", { detail: `Quote ${lines().map((l) => `${l.quantity} of ${l.sku}`).join(", ")}, with delivery time.`.slice(0, 140) })));
    document.querySelector("#quote-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const r = this.getQuote({ lines: lines() });
      const out = document.querySelector("#quote-out");
      if (!r.ok) { out.replaceChildren(h("p", { class: "error" }, r.reason)); return; }
      out.replaceChildren(h("div", { class: "scroll" }, h("table", {}, h("thead", {}, h("tr", {}, ...["Item", "Qty", "Unit price", "Line total", "Ready", "Backordered", "Lead time"].map((t) => h("th", {}, t)))),
        h("tbody", {}, ...r.lines.map((l) => h("tr", {}, h("td", {}, `${l.name} (${l.sku})`), h("td", { class: "num" }, String(l.quantity)), h("td", { class: "num" }, l.unitPrice), h("td", { class: "num" }, l.lineTotal),
          h("td", { class: "num" }, String(l.unitsReadyToShip)), h("td", { class: "num" }, String(l.unitsBackordered)), h("td", { class: "num" }, `${l.leadTimeDays} days`)))))),
        h("p", {}, h("b", {}, `Total ${r.total}`), ` · delivery in ${r.deliveryDays} days · valid until ${r.validUntil}`), h("p", { class: "muted" }, r.note));
    });
  }
}

if (typeof document !== "undefined" && document.body?.dataset.page) {
  App.page = new App();
  App.page.start();
}
