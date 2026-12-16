// Switch both sites from local addresses to their hosted https origins, then rebuild and check.
//   SKILL_DIR=/path/to/agentic-web/skills/agentify-website \
//   node scripts/go-live.mjs https://stockroom.example.com https://northwind.example.com
// Run it once, on a copy you are about to deploy. It only touches the files that name the other
// site; the generated files are rebuilt with the skill's own build script, never edited by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const skill = process.env.SKILL_DIR;
const [stockUrl, nwUrl] = process.argv.slice(2).map((u) => (u || "").replace(/\/+$/, ""));
const secure = (u) => /^https:\/\/[^/\s]+$/.test(u || "");
if (!skill || !secure(stockUrl) || !secure(nwUrl) || stockUrl === nwUrl) {
  console.error("Usage: SKILL_DIR=<agentify-website folder> node scripts/go-live.mjs <stockroom https origin> <northwind https origin>\nTwo different origins, https, no path.");
  process.exit(1);
}
const edit = (file, fn) => { const p = root + file; const before = readFileSync(p, "utf8"); const after = fn(before); if (before === after) { throw new Error(`${file}: nothing to change. Already switched?`); } writeFileSync(p, after); console.log("updated", file); };
const callers = (file, origin) => edit(file, (s) => s.replace(/static CALLERS = \[[^\]]*\];/, `static CALLERS = ["${origin}"];`));

callers("northwind-supply/bridge/bridge-actions.js", stockUrl);
callers("stock-inventory/bridge/bridge-actions.js", nwUrl);
for (const f of ["stock-inventory/agentic_web_base.hocon", "stock-inventory/agent-manifest.json", "stock-inventory/index.html"]) {
  edit(f, (s) => s.replaceAll("http://127.0.0.1:8082", nwUrl));
}
const build = (dir, hocon) => execFileSync("node", [`${skill}/scripts/build_network.mjs`, hocon, "--manifest", "agent-manifest.json", "--out", hocon.replace(".hocon", "_network.json")], { cwd: root + dir, stdio: "inherit" });
build("northwind-supply", "northwind_supply.hocon");
build("stock-inventory", "agentic_web_base.hocon");
for (const [dir, hocon] of [["northwind-supply", "northwind_supply.hocon"], ["stock-inventory", "agentic_web_base.hocon"]]) {
  execFileSync("node", [`${skill}/scripts/build_network.mjs`, hocon, "--manifest", "agent-manifest.json", "--out", hocon.replace(".hocon", "_network.json"), "--check"], { cwd: root + dir, stdio: "inherit" });
}
console.log(`\nDone. Deploy stock-inventory to ${stockUrl} and northwind-supply to ${nwUrl}, then run:\n  node ${skill}/scripts/check_partner.mjs ${nwUrl}/northwind_supply --origin ${stockUrl}`);
