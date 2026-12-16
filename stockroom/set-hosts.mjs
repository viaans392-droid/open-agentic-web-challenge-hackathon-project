#!/usr/bin/env node
// Point both sites at their real public addresses, then rebuild the generated files.
// Run it from this folder (Node 22+), after cloning github.com/cognizant-ai-labs/agentic-web:
//   node set-hosts.mjs --stockroom https://stockroom.pages.dev --northwind https://northwind.pages.dev --skill ../agentic-web/skills/agentify-website
// It can be run again with new addresses. Host the two sites on different origins (different host names),
// each at the root of its host, so the runtime treats them as separate sites.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const here = import.meta.dirname;
const argv = process.argv.slice(2);
const arg = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const origin = (url, name) => {
  try { return new URL(url).origin; } catch (error) { console.error(`--${name} must be a full address such as https://example.com`); process.exit(1); }
};
if (!arg("stockroom") || !arg("northwind") || !arg("skill")) {
  console.error("Usage: node set-hosts.mjs --stockroom <origin> --northwind <origin> --skill <path to agentify-website>");
  process.exit(1);
}
const stockroom = origin(arg("stockroom"), "stockroom");
const northwind = origin(arg("northwind"), "northwind");
if (stockroom === northwind) { console.error("The two sites must have different origins."); process.exit(1); }

const read = (file) => readFileSync(resolve(here, file), "utf8");
const write = (file, text) => writeFileSync(resolve(here, file), text);
const callers = /static CALLERS = \[(.*?)\];/s;

// The addresses currently in the files, so the script can be re-run.
const oldNorthwind = JSON.parse(read("stock-inventory/agent-manifest.json")).allowed_peers[0];
const oldStockroom = read("northwind-supply/bridge/bridge-actions.js").match(callers)[1].match(/"([^"]+)"/)[1];

for (const file of ["stock-inventory/agentic_web_base.hocon", "stock-inventory/agent-manifest.json", "stock-inventory/shell.js"]) {
  write(file, read(file).replaceAll(oldNorthwind, northwind));
}
// Each site's bridge lists the one origin allowed to call its shared reads.
write("stock-inventory/bridge/bridge-actions.js", read("stock-inventory/bridge/bridge-actions.js").replace(callers, `static CALLERS = ["${northwind}"];`));
write("northwind-supply/bridge/bridge-actions.js", read("northwind-supply/bridge/bridge-actions.js").replace(callers, `static CALLERS = ["${stockroom}"];`));

const build = resolve(process.cwd(), arg("skill"), "scripts/build_network.mjs");
for (const [dir, hocon, out] of [["stock-inventory", "agentic_web_base.hocon", "agentic_web_base_network.json"], ["northwind-supply", "northwind_supply.hocon", "northwind_supply_network.json"]]) {
  execFileSync("node", [build, hocon, "--manifest", "agent-manifest.json", "--out", out], { cwd: resolve(here, dir), stdio: "inherit" });
}
console.log(`\nStockroom  ${stockroom}\nNorthwind  ${northwind}\nNext: deploy each folder to its host, then run\n  node ${resolve(arg("skill"), "scripts/check_partner.mjs")} ${northwind}/northwind_supply --origin ${stockroom}`);
