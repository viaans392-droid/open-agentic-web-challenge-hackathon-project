// The parts every page shares: sidebar, assistant panel, floating button and toast. Each page file
// holds only its own content and sets <body data-page="...">, so the navigation and the assistant
// stay identical everywhere. script.js imports this file, so it runs before the page starts.
import { trustedHtml } from "./runtime/trusted-types.js";

const SITE = {
  brand: "Stockroom",
  mark: "S",
  nav: [["index.html", "dashboard", "Dashboard", "n-dash"], ["inventory.html", "inventory", "Inventory", "n-inv"], ["orders.html", "orders", "Purchase orders", "n-po"], ["suppliers.html", "suppliers", "Suppliers", "n-sup"], ["agents.html", "agents", "Agents", "n-ai"]],
  partner: { name: "Northwind Supply", href: "http://127.0.0.1:8082/" },
  drawerTitle: "✦ Stockroom assistant",
  drawerIntro: "Five agents work behind this chat: a router, a restock planner, an analyst, an inventory clerk and an order desk. Every ✦ on the page opens it with a question about that part.",
  note: "Your messages and this page's inventory data go to the LLM provider you choose in the settings below. You confirm anything that cannot be undone before it happens.",
  chips: [["Which item runs out first?", "Which item will run out first, and how fast is it selling?"], ["Show low stock only", "Show me only the low stock items."], ["Get a supplier quote", "Ask Northwind Supply for a quote on what I need to restock from them."], ["Summarise inventory health", "Give me a short summary of the inventory's health."]],
};

const esc = (t) => String(t).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export class Shell {
  static mount() {
    const page = document.body?.dataset.page;
    if (!page || document.querySelector(".side")) { return; }
    const nav = SITE.nav.map(([href, key, label, icon]) => `<a href="${href}"${key === page ? ' class="on" aria-current="page"' : ""}><i class="${icon}"></i>${label}</a>`).join("");
    document.body.insertAdjacentHTML("afterbegin", trustedHtml(`
      <aside class="side">
        <a class="logo" href="index.html"><span class="mark">${SITE.mark}</span> ${SITE.brand}</a>
        <nav aria-label="Main navigation">${nav}<a href="#assistant" data-open-assistant><i class="n-spark"></i>Assistant <kbd>Ctrl K</kbd></a></nav>
        <div class="agentcard"><b>Agent-ready site</b><p>Published for AI agents following the Open Agentic Web spec.</p>
          <a href="agent-manifest.json">agent-manifest.json</a><a href="agentic_web_base_network.json">agentic_web_base_network.json</a>
          <a id="supplier-link" href="${esc(SITE.partner.href)}" target="_blank" rel="noopener">Partner site: ${esc(SITE.partner.name)}</a>
          <button id="reset-btn" type="button" class="ghost sm">Reset demo data</button></div>
      </aside>`));
    const chips = SITE.chips.map(([label, ask]) => `<button type="button" class="chip" data-ask="${esc(ask)}">${esc(label)}</button>`).join("");
    document.body.insertAdjacentHTML("beforeend", trustedHtml(`
      <div id="scrim" class="scrim"></div>
      <aside id="assistant" class="drawer" aria-labelledby="assistant-heading" aria-hidden="true">
        <div class="drawer-head"><h2 id="assistant-heading">${esc(SITE.drawerTitle)}</h2><button id="assistant-close" type="button" class="ghost sm" aria-label="Close the assistant">✕</button></div>
        <p class="muted">${esc(SITE.drawerIntro)}</p>
        <div class="chips" aria-label="Suggestions">${chips}</div>
        <p class="assistant-note">${esc(SITE.note)}</p>
        <p id="assistant-status" role="status">Connecting the assistant… If this message stays, the assistant could not load. You can still use the page directly.</p>
        <div id="agent-app"><div data-ns-slot="header"></div><div class="assistant-panels"><div data-ns-slot="chat"></div><div data-ns-slot="agents"></div></div><div data-ns-slot="settings"></div></div>
      </aside>
      <button type="button" class="fab" data-open-assistant aria-label="Open the assistant">✦ Ask the assistant <kbd>Ctrl K</kbd></button>
      <div id="toast" class="toast" role="status" aria-live="polite"></div>`));
  }
}

if (typeof document !== "undefined") { Shell.mount(); }
