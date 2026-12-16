# Stockroom suite: two open agentic websites

- **stock-inventory/**: Stockroom, an inventory dashboard (dashboard, orders, suppliers, reports, for-agents pages) with five cooperating agents.
- **northwind-supply/**: Northwind Supply, a wholesale partner whose agent Stockroom can ask for quotes, after the visitor agrees.

Both run entirely in the visitor's browser on the visitor's own LLM key. No server, nothing for the host to pay.
Everything is Apache-2.0 (see LICENSE); `runtime/` is the Open Agentic Web runtime, copied unchanged.

Run locally (Node 22+, `SKILL_DIR` = `skills/agentify-website` in github.com/cognizant-ai-labs/agentic-web):

    node SKILL_DIR/scripts/serve_site.mjs northwind-supply --port 8082
    node SKILL_DIR/scripts/serve_site.mjs stock-inventory --port 8080    # open http://localhost:8080

Test: `cd stock-inventory && node --test "tests/*.test.mjs"` (and the same in northwind-supply).
Go live: see SUBMISSION.md.
