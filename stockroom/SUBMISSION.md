# Submission guide: Open Agentic Web Challenge

Deadline: **Jan 11, 2027, 16:00 UTC** (9:30 pm IST). Submit on Devpost: https://cognizant-agenticweb.devpost.com/

## Requirements and where this project stands

| Requirement | Status |
|---|---|
| Public URL to your open agentic site | **You must host it** (steps below). Two sites, two origins. |
| Public conforming network `.json` | Done: `agentic_web_base_network.json` and `northwind_supply_network.json`, with `agent-manifest.json`, `agent-mcp.json`, `.well-known/`. Both pass `build_network.mjs --check`. |
| A `runtime` that runs the network in the browser | Done: `runtime/` in both sites (copied unchanged from the agentic-web repo). |
| Interface for users or agents | Done: 5 + 3 pages, the assistant panel on every page, an Agents page and a For-agents page, and a shared bridge read. |
| Optional LLM and key settings | Done: "AI model settings" inside the assistant panel. |
| Network interacts with the site, other sites, or is called by other sites | Done, both directions: Stockroom's planner calls Northwind for quotes; Northwind may read Stockroom's stock status. |
| Text description | Draft below. |
| Video under 2 minutes, in a browser, you explaining it, public on YouTube, no third-party trademarks or copyrighted music | **You record it** (script below). |
| One or more screenshots | **You take them** (list below). |
| If you use Mozilla Otari: your Otari account email, plus one or two sentences on a problem you hit and how it could improve | **You provide** (keep notes while testing). |
| Open source | MIT licence included. Publish the repo publicly and link it. |

## Before you submit
1. Run through every flow once in a real browser with a real key. This project's checks ran in a simulated browser and in tests, not with a live model.
2. Host both sites (below), then run `check_partner.mjs` against the public Northwind URL from Stockroom's public origin.
3. Try the consent card, a confirmation dialog (remove an item, place an order), and a failure (stop Northwind and ask for a quote).

## Hosting
Use two different origins, each at the root of its host (for example two Cloudflare Pages or Netlify projects). Do not put both under one host name or under subpaths.
1. Clone github.com/cognizant-ai-labs/agentic-web next to this folder.
2. `node set-hosts.mjs --stockroom https://YOUR-STOCKROOM-HOST --northwind https://YOUR-NORTHWIND-HOST --skill ../agentic-web/skills/agentify-website`
3. Deploy `stock-inventory/` and `northwind-supply/` as the roots of their hosts. Each folder has a `_headers` file (Netlify, Cloudflare Pages) that lets other sites read the public agent files and sets the sandbox worker's policy. GitHub Pages sends no custom headers; it allows cross-site reads by default, and the `.nojekyll` file keeps `.well-known/` published.
4. `node ../agentic-web/skills/agentify-website/scripts/check_partner.mjs https://YOUR-NORTHWIND-HOST/northwind_supply --origin https://YOUR-STOCKROOM-HOST`
5. Use HTTPS. A visitor's key is stored in their browser for the site's origin, so load no third-party scripts.

## Description (draft for Devpost; edit freely)
**Stockroom** is an inventory dashboard that agents can run, and **Northwind Supply** is a supplier site it can ask for quotes. Both are open agentic websites: each publishes an agent network, runs it in the visitor's browser with the visitor's own LLM key, and exposes only the actions it chooses.

*Stockroom* has five pages (Dashboard, Inventory, Purchase orders, Suppliers, Agents) and a slide-out assistant on every page. Every KPI, chart, table and dialog has a ✦ button that asks the assistant about that part. Behind it, five agents cooperate: a router, a restock planner that also asks Northwind for quotes, an analyst, an inventory clerk and an order desk. Each holds only the tools its job needs. Ten page actions are declared read, write or irreversible; removing an item, placing an order and receiving an order open a confirmation dialog and require a current inventory version.

*Northwind Supply* publishes a catalog with price breaks and lead times, a multi-line quote builder, and a For-agents page. It shares two quote reads through its action bridge with the origins it lists. Stockroom shares stock status (no costs, prices or suppliers) back.

Problem: small businesses compare suppliers and plan restocks by hand across sites that do not talk to each other. Here a visitor asks one question, approves one consent card, and the buyer's agent gets the supplier's real quote.

Built with: the agentic-web runtime, HOCON networks, static HTML/JS, no server. Tools shared: `set-hosts.mjs` (point linked sites at their real hosts and rebuild) and the Agents / For-agents pages, which read the published network and actions so the documentation cannot drift.

## Video script (about 100 seconds; record it in your own voice)
1. 0:00 Stockroom dashboard. "This is an inventory dashboard. Every card has a ✦ that lets an agent explain it." Click ✦ on Low stock.
2. 0:20 In the panel: "Which item runs out first?" Show the answer and the agents panel.
3. 0:40 "Ask Northwind Supply for a quote on what I need to restock." Show the consent card, approve, show the quote.
4. 1:05 "Order the low items from Northwind." Show the confirmation dialog, confirm, then the new order on Purchase orders.
5. 1:25 Open the Agents page: agents, actions with effects, published files. Then Northwind's For-agents page.
6. 1:40 "Two open sites, no server, agents running in the browser."

## Screenshots to take
Dashboard; assistant open with a quote answer; the consent card; the confirmation dialog; Agents page; Northwind quote builder.
