# Stockroom + Northwind Supply: two linked open agentic websites

- `stock-inventory/`  Stockroom, the main site: dashboard, inventory, purchase orders, suppliers and an Agents page, with five agents behind one assistant panel.
- `northwind-supply/` Northwind Supply, a partner site: catalog, quote builder and a For-agents page. Stockroom's agents ask it for quotes; it can read stock status from Stockroom through a bridge.

Run both on your machine (Node 22+; SKILL_DIR is skills/agentify-website in github.com/cognizant-ai-labs/agentic-web):

    node SKILL_DIR/scripts/serve_site.mjs northwind-supply --port 8082
    node SKILL_DIR/scripts/serve_site.mjs stock-inventory --port 8080

Open http://localhost:8080 (not 127.0.0.1; Northwind is addressed as 127.0.0.1:8082, so the runtime sees two sites).
In the assistant panel (Ctrl/Cmd+K) expand "AI model settings" and add your own LLM key.

Publish: see SUBMISSION.md. `node set-hosts.mjs` points both sites at their real addresses and rebuilds the generated files.
Tests: `node --test "tests/*.test.mjs"` inside each site folder. License: MIT (runtime/ is the agentic-web project's, unchanged).
