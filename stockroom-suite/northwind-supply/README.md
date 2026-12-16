# Northwind Supply (partner site for Stockroom)
Run (Node 22+):  node SKILL_DIR/scripts/serve_site.mjs . --port 8082
Rebuild/check:   node SKILL_DIR/scripts/build_network.mjs northwind_supply.hocon --manifest agent-manifest.json --out northwind_supply_network.json --check
Test:            node --test "tests/*.test.mjs"
Shares two reads (get_catalog, get_quote) through bridge/bridge-actions.js with the origins in CALLERS
(Stockroom on http://localhost:8080 and http://127.0.0.1:8080). Takes no orders. Replace CALLERS before hosting.
Generated files (northwind_supply_network.json, agent-mcp.json, .well-known/, bridge/action-bridge.html,
bridge/agent-manifest.json): never edit by hand. runtime/ and chat-follow.js are copied unchanged.
