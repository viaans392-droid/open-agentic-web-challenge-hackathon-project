// Extra pages for Stockroom: suppliers, orders, reports and "for agents". The assistant is mounted
// on index.html only (the one page whose script the actions wrap), so these pages read the same
// saved inventory through App and send every "ask" to the dashboard's assistant by link.
// Nothing here changes stock: changes happen on the dashboard, where the rules and dialogs live.
import { App } from "./script.js";

export class Pages {
  /** A link that opens the dashboard's assistant with the question typed in, not sent. */
  static askHref(text) {
    return `index.html?ask=${encodeURIComponent(String(text).replace(/\s+/g, " ").trim().slice(0, 300))}#assistant`;
  }

  // ---- data: plain functions of an App, so tests can check them -------------------------
  static suppliers(app) {
    const open = app.orders.filter((o) => o.status === "Ordered");
    return [...new Set(app.items.map((i) => i.supplier))].map((name) => {
      const items = app.items.filter((i) => i.supplier === name);
      const mine = open.filter((o) => o.supplier === name);
      return {
        name, items, categories: [...new Set(items.map((i) => i.category))].sort(),
        valueCents: items.reduce((n, i) => n + i.quantity * i.costCents, 0),
        lowCount: items.filter((i) => i.quantity > 0 && i.quantity <= i.reorderPoint).length,
        outCount: items.filter((i) => i.quantity === 0).length,
        openOrders: mine.length, openOrderCents: mine.reduce((n, o) => n + o.totalCents, 0),
      };
    }).sort((a, b) => b.valueCents - a.valueCents || a.name.localeCompare(b.name));
  }

  static orders(app, status = "all") {
    return app.orders.filter((o) => status === "all" || o.status === status).map((o) => ({
      id: o.id, supplier: o.supplier, at: o.at, status: o.status, totalCents: o.totalCents,
      units: o.lines.reduce((n, l) => n + l.quantity, 0),
      lines: o.lines.map((l) => ({ sku: l.sku, name: app.find(l.sku)?.name || l.sku, quantity: l.quantity })),
    }));
  }

  static orderSummary(app) {
    const all = Pages.orders(app);
    const open = all.filter((o) => o.status === "Ordered");
    return { total: all.length, open: open.length, received: all.length - open.length,
      openCents: open.reduce((n, o) => n + o.totalCents, 0), openUnits: open.reduce((n, o) => n + o.units, 0) };
  }

  /** Stock movements, newest first, optionally for one SKU and one type. */
  static movements(app, { sku = "all", type = "all", limit = 40 } = {}) {
    return app.moves.filter((m) => (sku === "all" || m.sku === sku) && (type === "all" || m.type === type)).slice(0, limit);
  }

  /** The numbers behind the reports page, from the same analysis the assistant reads. */
  static report(app) {
    const a = app.analyze();
    const cost = Object.fromEntries(app.items.map((i) => [i.sku, i]));
    const rows = a.items.map((r) => ({ ...r, restockCents: r.suggestedOrderQuantity * cost[r.sku].costCents,
      overstocked: r.daysOfCover !== null && r.daysOfCover > 60 }));
    const bySupplier = {};
    for (const r of rows.filter((x) => x.risk !== "Healthy")) { bySupplier[r.supplier] = (bySupplier[r.supplier] || 0) + r.restockCents; }
    const retail = app.items.reduce((n, i) => n + i.quantity * i.priceCents, 0);
    const value = app.items.reduce((n, i) => n + i.quantity * i.costCents, 0);
    return { basis: a.basis, rows, restockBySupplier: Object.entries(bySupplier).sort((x, y) => y[1] - x[1]),
      restockCents: Object.values(bySupplier).reduce((n, v) => n + v, 0), valueCents: value, retailCents: retail,
      marginPct: retail ? Math.round(((retail - value) / retail) * 100) : 0,
      critical: rows.filter((r) => r.risk === "Critical").length, watch: rows.filter((r) => r.risk === "Watch").length,
      overstocked: rows.filter((r) => r.overstocked).length };
  }

  // ---- rendering --------------------------------------------------------------------------
  static $(s) { return document.querySelector(s); }

  static kpis(cards) {
    const { h } = App;
    return cards.map(([label, value, sub, icon, tone, ask]) => h("div", { class: `card kpi ${tone || ""}` }, h("span", { class: `ico i-${icon}`, "aria-hidden": "true" }),
      ask ? h("button", { type: "button", class: "spark", "data-ask": ask, "aria-label": `Ask the assistant about ${label.toLowerCase()}` }, "✦") : "",
      h("span", { class: "muted" }, label), h("strong", {}, String(value)), h("small", { class: "muted" }, sub)));
  }

  static renderSuppliers(app, peers) {
    const { h, usd } = { h: App.h, usd: App.usd };
    const list = Pages.suppliers(app);
    const need = list.filter((s) => s.lowCount + s.outCount > 0).length;
    Pages.$("#kpis").replaceChildren(...Pages.kpis([
      ["Suppliers", list.length, "supply your catalog", "truck", "", "Which suppliers do I depend on most, and where is my risk concentrated?"],
      ["Need restocking", need, "have low or empty items", "alert", need ? "warn" : "", "Which suppliers do I need to order from right now?"],
      ["Open orders", list.reduce((n, s) => n + s.openOrders, 0), usd(list.reduce((n, s) => n + s.openOrderCents, 0)) + " on the way", "box", "", "Review my open purchase orders."],
    ]));
    Pages.$("#supplier-grid").replaceChildren(...list.map((s) => {
      const peer = peers.find((p) => p.label === s.name);
      return h("article", { class: "card supplier" },
        h("h2", {}, s.name, h("button", { type: "button", class: "spark", "data-ask": `What should I order from ${s.name}, and how much will it cost?`, "aria-label": `Ask the assistant about ${s.name}` }, "✦")),
        h("p", { class: "muted" }, `${s.categories.join(" · ")}`),
        h("dl", { class: "facts" }, h("div", {}, h("dt", {}, "Items"), h("dd", {}, String(s.items.length))), h("div", {}, h("dt", {}, "Stock value"), h("dd", {}, usd(s.valueCents))),
          h("div", {}, h("dt", {}, "Low / out"), h("dd", { class: s.lowCount + s.outCount ? "neg" : "" }, `${s.lowCount} / ${s.outCount}`)), h("div", {}, h("dt", {}, "Open orders"), h("dd", {}, `${s.openOrders} (${usd(s.openOrderCents)})`))),
        h("ul", { class: "chiplist" }, ...s.items.map((i) => h("li", { class: `badge ${app.status(i).split(" ")[0].toLowerCase()}` }, `${i.sku} · ${i.quantity}`))),
        peer ? h("p", { class: "peer" }, h("span", { class: "badge in" }, "Agent site"), " ", h("a", { href: peer.url, target: "_blank", rel: "noopener" }, "Open " + peer.label), " · the assistant can ask it for a quote after you agree.") : h("p", { class: "muted" }, "No agent site linked. Orders to this supplier are simulated."));
    }));
  }

  static renderOrders(app) {
    const { h, usd } = { h: App.h, usd: App.usd };
    const s = Pages.orderSummary(app);
    Pages.$("#kpis").replaceChildren(...Pages.kpis([
      ["All orders", s.total, `${s.received} received`, "box", "", "Summarise all my purchase orders."],
      ["Open", s.open, `${s.openUnits} units awaiting delivery`, "truck", "", "Review my open purchase orders. Is anything missing, late or worth changing?"],
      ["Open value", usd(s.openCents), "simulated, at cost", "coin", "", "How much money is tied up in open purchase orders?"],
    ]));
    const draw = () => {
      const rows = Pages.orders(app, Pages.$("#order-status").value);
      Pages.$("#order-body").replaceChildren(...rows.map((o) => h("tr", {}, h("td", {}, h("b", {}, o.id), h("br"), h("span", { class: "muted" }, o.at.slice(0, 10))), h("td", {}, o.supplier),
        h("td", {}, ...o.lines.map((l) => h("div", {}, `${l.quantity} × ${l.name} `, h("span", { class: "muted" }, l.sku)))), h("td", { class: "num" }, usd(o.totalCents)),
        h("td", {}, h("span", { class: `badge ${o.status === "Ordered" ? "low" : "in"}` }, o.status === "Ordered" ? "Open" : "Received")),
        h("td", { class: "actions" }, h("a", { class: "btnlink", href: Pages.askHref(o.status === "Ordered" ? `Is ${o.id} still needed? Check cover for its items.` : `What did ${o.id} change in my stock?`) }, "✦ Ask")))));
      Pages.$("#order-empty").hidden = rows.length > 0;
    };
    Pages.$("#order-status").addEventListener("change", draw);
    draw();
  }

  static renderReports(app) {
    const { h, usd } = { h: App.h, usd: App.usd };
    const r = Pages.report(app);
    Pages.$("#kpis").replaceChildren(...Pages.kpis([
      ["Critical", r.critical, "under 3 days of cover or empty", "x", r.critical ? "bad" : "", "Which items are critical and what do I order first?"],
      ["Watch", r.watch, "below reorder point or 3 to 7 days", "alert", r.watch ? "warn" : "", "Which items are on watch and when will they hit the reorder point?"],
      ["Restock budget", usd(r.restockCents), "to cover about 21 days", "coin", "", "Plan my restock and tell me the total cost per supplier."],
      ["Potential margin", `${r.marginPct}%`, `${usd(r.retailCents - r.valueCents)} on hand`, "stack", "", "Which categories give me the best margin on stock I hold?"],
    ]));
    Pages.$("#basis").textContent = r.basis;
    Pages.$("#cover-body").replaceChildren(...r.rows.map((x) => h("tr", {}, h("td", {}, h("b", {}, x.name), h("br"), h("span", { class: "muted" }, `${x.sku} · ${x.supplier}`)),
      h("td", { class: "num" }, String(x.quantity)), h("td", { class: "num" }, String(x.avgPerDay)), h("td", { class: "num" }, x.daysOfCover === null ? "no sales" : `${x.daysOfCover} d`),
      h("td", {}, h("span", { class: `badge ${x.risk === "Critical" ? "out" : x.risk === "Watch" ? "low" : "in"}` }, x.overstocked ? "Overstocked" : x.risk)),
      h("td", { class: "num" }, x.suggestedOrderQuantity ? `${x.suggestedOrderQuantity} · ${usd(x.restockCents)}` : "–"))));
    Pages.$("#budget").replaceChildren(...(r.restockBySupplier.length ? r.restockBySupplier.map(([n, c]) => h("li", {}, h("b", {}, n), h("span", { class: "muted" }, usd(c)))) : [h("li", {}, "Nothing to restock.")]));
    const sel = Pages.$("#move-sku");
    sel.replaceChildren(h("option", { value: "all" }, "All items"), ...app.items.map((i) => h("option", { value: i.sku }, `${i.sku} · ${i.name}`)));
    const draw = () => Pages.$("#move-body").replaceChildren(...Pages.movements(app, { sku: sel.value, type: Pages.$("#move-type").value }).map((m) => h("tr", {},
      h("td", {}, m.at.slice(0, 16).replace("T", " ")), h("td", {}, h("code", {}, m.sku)), h("td", {}, m.type), h("td", { class: `num ${m.delta > 0 ? "pos" : "neg"}` }, `${m.delta > 0 ? "+" : ""}${m.delta}`), h("td", { class: "num" }, String(m.balance)), h("td", { class: "muted" }, m.reason))));
    sel.addEventListener("change", draw); Pages.$("#move-type").addEventListener("change", draw); draw();
  }

  /** Reads the public files, so this page is always what the network really declares. */
  static async renderAgents() {
    const { h } = App;
    const [manifest, net] = await Promise.all(["agent-manifest.json", "agentic_web_base_network.json"].map((f) => fetch(f).then((r) => r.json())));
    const n = manifest.networks[0];
    Pages.$("#sample-queries").replaceChildren(...n.sample_queries.map((q) => h("li", {}, h("a", { href: Pages.askHref(q) }, q))));
    const agents = net.tools.filter((t) => t.instructions);
    const siteName = net.commondefs?.replacement_strings?.site_name || "this site";
    Pages.$("#agent-list").replaceChildren(...agents.map((a) => h("article", { class: "card agent" }, h("h3", {}, a.name, a.name === n.front_man ? h("span", { class: "badge in" }, "front agent") : ""),
      h("p", { class: "muted" }, a.function.description.replaceAll("{site_name}", siteName)), h("p", {}, ...a.tools.flatMap((t) => [h("code", {}, t.replace(/^https?:\/\//, "")), " "])))));
    Pages.$("#peer-list").replaceChildren(...(manifest.allowed_peers.length ? manifest.allowed_peers.map((p) => h("li", {}, h("code", {}, p))) : [h("li", {}, "None.")]));
    Pages.$("#facts").replaceChildren(...[["Network", n.name], ["Front agent", n.front_man], ["Agents", String(agents.length)], ["Site actions", String(manifest.actions.agentTools.length)], ["Hosting", manifest.deployment.mode + ", runs in your browser"], ["Peer policy", manifest.peer_policy.mode]]
      .map(([k, v]) => h("div", {}, h("dt", {}, k), h("dd", {}, v))));
  }

  /** The agent sites this page's network may call, read from the public manifest. */
  static async peers() {
    try {
      const manifest = await fetch("agent-manifest.json").then((r) => r.json());
      const net = await fetch(manifest.networks[0].hocon).then((r) => r.json());
      return Object.entries(net.link_labels || {}).map(([url, label]) => ({ label, url: new URL(url).origin + "/" }));
    } catch (error) { return []; }
  }

  static async start() {
    const page = document.body.dataset.page;
    const app = new App();
    document.addEventListener("click", (e) => { const b = e.target.closest("[data-ask]"); if (b) { location.href = Pages.askHref(b.dataset.ask); } });
    if (page === "suppliers") { Pages.renderSuppliers(app, await Pages.peers()); }
    else if (page === "orders") { Pages.renderOrders(app); }
    else if (page === "reports") { Pages.renderReports(app); }
    else if (page === "agents") { await Pages.renderAgents(); }
  }
}

if (typeof document !== "undefined" && document.body?.dataset.page) {
  Pages.start().catch((error) => { console.error("Page failed", error); const m = document.querySelector("main"); m?.prepend(App.h("p", { class: "error" }, "This page could not load its data. The dashboard still works.")); });
}
