// The parts every page shares: sidebar, assistant panel, floating button and toast. Each page file
// holds only its own content and sets <body data-page="...">, so the navigation and the assistant
// stay identical everywhere. script.js imports this file, so it runs before the page starts.
import { trustedHtml } from "./runtime/trusted-types.js";

const SITE = {
  brand: "Northwind",
  mark: "N",
  nav: [["index.html", "catalog", "Catalog", "n-inv"], ["quote.html", "quote", "Quote builder", "n-po"], ["connect.html", "connect", "For agents", "n-ai"]],
  drawerTitle: "✦ Northwind sales desk",
  drawerIntro: "Ask what we sell and what it costs at your quantities. The desk quotes; it cannot take orders. Every ✦ on the page opens it with a question about that part.",
  note: "Your messages go to the LLM provider you choose in the settings below.",
  chips: [["What do you sell?", "What electronics do you sell?"], ["Quote mice and monitors", "Quote 60 Wireless Mouse and 12 27in 4K Monitor."], ["Delivery time for docks", "How long is delivery if I order 20 USB-C docks?"]],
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
        <div class="agentcard"><b>Agent-ready site</b><p>Other agent sites can ask this site for quotes, after their visitor agrees.</p>
          <a href="agent-manifest.json">agent-manifest.json</a><a href="northwind_supply_network.json">northwind_supply_network.json</a></div>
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
