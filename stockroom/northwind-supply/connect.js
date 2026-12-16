// For-agents page: lists what this site shares and lets a visitor run the same quote request a partner site would.
import { App } from "./script.js";
import { registerActions } from "./site-actions.js";
import { callerOrigins } from "./bridge/bridge-actions.js";

const FILES = [["agent-manifest.json", "Describes the site, its network and its actions"], ["northwind_supply_network.json", "The agent network the browser runs"], ["agent-mcp.json", "Agent discovery document"], [".well-known/nsdeploy.json", "Well-known discovery file"], ["bridge/action-bridge.html", "Frame other sites use for the shared reads"], ["runtime/", "The browser runtime that runs the network"]];

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "class") { e.className = v; } else { e.setAttribute(k, v); } }
  e.append(...kids);
  return e;
}

function start() {
  const actions = [];
  registerActions({ register: (d) => actions.push(d) });
  document.querySelector("#action-body").replaceChildren(...actions.map((a) => el("tr", {}, el("td", {}, el("code", {}, a.name)), el("td", {}, el("span", { class: `tag ${a.effect}` }, a.effect)), el("td", {}, a.description.split(". ")[0] + "."))));
  document.querySelector("#shared-read").textContent = actions.map((a) => a.name).join(", ");
  document.querySelector("#callers").textContent = callerOrigins.join(", ");
  document.querySelector("#snippet").textContent = `"tools": ["${location.origin}/northwind_supply"]   // in the calling agent\n"allowed_peers": ["${location.origin}"]            // in the calling site's manifest`;
  document.querySelector("#files").replaceChildren(...FILES.map(([path, what]) => el("li", {}, el("a", { href: path }, path), el("br"), el("span", { class: "muted" }, what))));
  document.querySelector("#try-quote").addEventListener("click", () => {
    document.querySelector("#try-out").textContent = JSON.stringify(App.page.getQuote({ lines: [{ sku: "EL-1002", quantity: 60 }, { sku: "EL-1003", quantity: 12 }] }), null, 2);
  });
}

if (typeof document !== "undefined" && document.body?.dataset.page === "connect") { start(); }
