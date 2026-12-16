# Stockroom: stock inventory dashboard (Open Agentic Web site)

Run (Node 22+):  node SKILL_DIR/scripts/serve_site.mjs . --port 8080
Rebuild/check:   node SKILL_DIR/scripts/build_network.mjs agentic_web_base.hocon --manifest agent-manifest.json --out agentic_web_base_network.json --check
Test:            node --test "tests/*.test.mjs"
SKILL_DIR = skills/agentify-website in github.com/cognizant-ai-labs/agentic-web.
Open the site, expand "AI model settings" under the assistant and add your own LLM key.
Edit agentic_web_base.hocon or agent-manifest.json, then rebuild; never hand-edit generated files
(agentic_web_base_network.json, agent-mcp.json, .well-known/, bridge/). runtime/ is copied unchanged.

Sharing with other agent sites: bridge/bridge-actions.js shares one read (get_inventory_state: stock status only, no costs,
prices or suppliers) with the origins in its CALLERS list. Replace those with your partners' real origins before hosting,
and list the same origins nowhere else: this site calls no partner sites (allowed_peers is empty).

## Linked site: Northwind Supply
Partner network URL: http://127.0.0.1:8082/northwind_supply (folder ../northwind-supply).
Run both sites (Node 22+), opening Stockroom as http://localhost:8080 so the two use different host names:
  node SKILL_DIR/scripts/serve_site.mjs northwind-supply --port 8082
  node SKILL_DIR/scripts/serve_site.mjs stock-inventory --port 8080
The consent card shows the partner's name, its host and the first 140 characters of the request. "Always allow" skips
the card for that host until the page is reloaded. A request holds SKUs and quantities only; the assistant is told never
to include names, emails, phone numbers or codes, but the runtime does not filter it, so check the card.
Northwind's network runs in this browser on your key, with only the two reads its bridge shares with this site; a call
costs more than the card's token estimate. Before hosting, put both sites' https URLs in tools, link_labels,
allowed_peers and the CALLERS lists in both bridge-actions.js files, then rebuild and run check_partner.mjs.

## Agents across the page
The assistant is a slide-out panel (Ctrl/Cmd+K, the floating button, or any ✦). Every KPI card, chart, the orders and
activity panels, the table's "Ask in plain words" box, each row's "Ask AI" and the Add item dialog send a question about
that part to it. Behind it, five agents (stock_assistant routes; reorder_planner, stock_analyst, inventory_clerk and
order_desk each hold only the tools their job needs) are declared in agentic_web_base.hocon. drawer.js is shared by both sites.

## Pages
index.html (dashboard and the one page that mounts the assistant), orders.html, suppliers.html, reports.html and agents.html.
The extra pages read the same saved inventory through pages.js and change nothing: placing, receiving and removing stay on the
dashboard, where the rules and confirmation dialogs live. Every ✦ on them links to index.html?ask=...#assistant, which opens the
assistant with the question typed in but not sent, so a link can never make the assistant act on a visitor's key.
agents.html is built from the public manifest and network files, so it always shows what the network really declares.
pages.css is only for the extra pages (and the sidebar icons).

## Hosting
_headers (Netlify and Cloudflare Pages) sets CORS on the public files and the sandbox worker's CSP. Host the two sites on two
different https origins, then from the folder above run:
  SKILL_DIR=<agentic-web>/skills/agentify-website node scripts/go-live.mjs https://<stockroom> https://<northwind>
It swaps the partner address everywhere, the two CALLERS lists included, rebuilds both networks and checks them.
