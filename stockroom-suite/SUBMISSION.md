# Open Agentic Web Challenge: submission checklist

Deadline: **Jan 11, 2027, 16:00 UTC** (9:30pm IST). Submit on Devpost.

## Status against the Devpost requirements
| Requirement | Status |
| --- | --- |
| Public URL of a working open agentic site | **TODO**: host both sites on https (steps below) |
| Public conforming `.json` describing the network | Done: `agent-manifest.json` + `agentic_web_base_network.json` |
| `runtime` that runs the network in the browser | Done: `runtime/` |
| Interface to interact with the network | Done: assistant drawer on the dashboard, ✦ on every page |
| Optional LLM and key configuration | Done: "AI model settings" |
| Network interacts with the site and other sites | Done: ten site actions; calls Northwind after a consent card; shares one read back |
| Text description | Draft below |
| Video under 2 min, you speaking, in a browser, public on YouTube | **TODO** (script below) |
| Screenshots | **TODO**: take them on the hosted site, with the assistant answering |
| Mozilla Otari (default router here is Otari): account email, plus one or two sentences on a problem you hit and how it could improve | **TODO**: only you can write this, from your real experience |
| Open source | Add LICENSE (included) and push to a public repo; link it in the submission |

## Go live
1. Create two projects on Netlify or Cloudflare Pages (both read `_headers`): one from `stock-inventory/`, one from `northwind-supply/`. Note their https origins.
2. On a copy you will deploy: `SKILL_DIR=<agentic-web>/skills/agentify-website node scripts/go-live.mjs https://<stockroom> https://<northwind>`
3. Deploy both folders. Then run `node SKILL_DIR/scripts/check_partner.mjs https://<northwind>/northwind_supply --origin https://<stockroom>` and the same for Stockroom's own network URL with no `--origin`.
4. In a browser on the hosted site: add a key, ask "Which item runs out first?", then "Ask Northwind Supply for a quote on what I need to restock". Confirm the consent card appears first.
5. Open a PR adding Stockroom to `docs/agentic_websites.md` in the agentic-web repo so other sites can find it.

## Devpost description (draft)
Stockroom is an inventory dashboard that agentifies a real back-office workflow. Five cooperating agents (router, restock planner, analyst, inventory clerk, order desk) read stock, estimate days of cover, filter the table, edit items and place simulated purchase orders, always asking before anything that cannot be undone. When stock is low, the planner asks Northwind Supply, a second site on another origin, for a quote, but only after you approve a consent card showing the partner and the request; that partner's network runs in your browser on your key and sees only the two reads it shares. Everything runs client side on the visitor's own LLM key: no backend, nothing for the host to pay. Stockroom also shares one read (stock status only: no costs, prices or suppliers) so other agent sites can ask what is in stock. Five pages (dashboard, orders, suppliers, reports, for-agents) give a complete product experience, and every ✦ on them opens the assistant with the question typed in, never auto-sent.

## Video script (about 100 seconds, your own voice)
1. 0:00 What it is, one sentence. Show the dashboard.
2. 0:10 Open the assistant, add your key, ask which item runs out first.
3. 0:30 "Plan my restock": show the consent card for Northwind, approve it, show the quote.
4. 1:00 Place the order: show the confirmation dialog, confirm, see it on Orders.
5. 1:20 Show Suppliers, Reports and For agents, then the public JSON files.
6. 1:35 One line on what is open source and what others can reuse.
