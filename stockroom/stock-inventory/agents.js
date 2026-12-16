// Agents page: lists the agents, actions and files this site publishes, read from the real sources
// (the published network file, site-actions.js and bridge/bridge-actions.js), so it cannot drift.
import { registerActions } from "./site-actions.js";
import { registerActions as registerBridge, callerOrigins } from "./bridge/bridge-actions.js";

const NETWORK = "agentic_web_base_network.json";
const FILES = [["agent-manifest.json", "Describes the site, its networks and its actions"], [NETWORK, "The agent network the browser runs"], ["agent-mcp.json", "Agent discovery document"], [".well-known/nsdeploy.json", "Well-known discovery file"], ["bridge/action-bridge.html", "Frame other sites use for the shared read"], ["runtime/", "The browser runtime that runs the network"]];

function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (k === "class") { e.className = v; } else { e.setAttribute(k, v); } }
  e.append(...kids);
  return e;
}

async function start() {
  const actions = [];
  registerActions({ register: (d) => actions.push(d) });
  document.querySelector("#action-body").replaceChildren(...actions.map((a) => el("tr", {}, el("td", {}, el("code", {}, `website_${a.name}`)), el("td", {}, el("span", { class: `tag ${a.effect}` }, a.effect)), el("td", {}, a.description.split(". ")[0] + "."))));
  const shared = [];
  registerBridge({ register: (d) => shared.push(d) });
  document.querySelector("#shared-read").textContent = shared.map((d) => d.name).join(", ");
  document.querySelector("#callers").textContent = callerOrigins.join(", ");
  document.querySelector("#snippet").textContent = `"tools": ["${location.origin}/agentic_web_base"]   // in the calling agent\n"allowed_peers": ["${location.origin}"]            // in the calling site's manifest`;
  document.querySelector("#files").replaceChildren(...FILES.map(([path, what]) => el("li", {}, el("a", { href: path }, path), el("br"), el("span", { class: "muted" }, what))));
  const list = document.querySelector("#agent-list");
  try {
    const net = await (await fetch(NETWORK)).json();
    list.replaceChildren(...net.tools.filter((t) => t.instructions).map((t) => el("div", { class: "card agent" }, el("h3", {}, t.name), el("p", {}, t.function.description.replace("{site_name}", "Stockroom")),
      el("div", { class: "tools" }, ...t.tools.map((name) => { const a = actions.find((x) => `website_${x.name}` === name); return a ? el("span", { class: `tag ${a.effect}` }, name.replace("website_", "")) : el("code", {}, name.startsWith("http") ? `partner: ${new URL(name).host}` : name); })))));
  } catch (error) { list.replaceChildren(el("p", { class: "muted" }, "Could not load the network file.")); }
}

if (typeof document !== "undefined" && document.body?.dataset.page === "agents") { start(); }
