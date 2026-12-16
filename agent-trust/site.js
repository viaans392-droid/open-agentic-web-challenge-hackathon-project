// AgentTrust page wiring. Loaded by index.html as a module:
//   <script type="module" src="site.js"></script>
// Two parts share the business logic in script.js through App.page:
//   Dashboard      the registry and agent dossier on the page
//   AssistantMount boots the browser runtime in #agent-app and confirms permission changes
import { App } from "./script.js";

const $ = (selector) => document.querySelector(selector);

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

/** The registry list and agent dossier. Every operation calls App.page, like the assistant. */
class Dashboard {
  static LADDER = [
    { label: "Identity checklist", test: /identity/i },
    { label: "Capability tests", test: /test|capabilit/i },
    { label: "Trust assessment", test: /trust|assess/i },
    { label: "Access recorded", test: /permission|grant/i },
  ];

  static start() {
    $("#search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      Dashboard.search();
    });
    $("#register-form").addEventListener("submit", Dashboard.register);
    Dashboard.search();
  }

  static capabilities(agent) {
    const list = agent.capabilities || agent.declaredCapabilities || [];
    return list.map((item) => (typeof item === "string" ? item : item.name || item.id));
  }

  static search() {
    const query = $("#q").value.trim();
    const result = App.page.searchAgents(query ? { query } : {});
    const list = $("#registry-list");
    list.replaceChildren();
    $("#result-count").textContent = result.ok
      ? `${result.count} agent${result.count === 1 ? "" : "s"} in the local registry`
      : result.reason;
    for (const agent of result.agents || []) {
      const button = el("button", { type: "button", "data-id": agent.id, onclick: () => Dashboard.select(agent.id) },
        el("strong", {}, agent.name), el("span", {}, agent.provider));
      list.append(el("li", {}, button));
    }
    if (result.ok && result.count === 0) {
      list.append(el("li", { class: "empty" }, "No agent matches. Try a capability such as invoice_extraction."));
    }
  }

  static register(event) {
    event.preventDefault();
    const form = new FormData(event.target);
    const split = (text) => String(text || "").split(",").map((part) => part.trim()).filter(Boolean);
    const result = App.page.registerAgent({
      name: form.get("name"),
      provider: form.get("provider"),
      endpoint: form.get("endpoint"),
      capabilities: split(form.get("capabilities")),
      categories: split(form.get("categories")),
    });
    $("#register-msg").textContent = result.ok
      ? "Added. Registered is not verified: run the checks next."
      : result.reason || "The agent could not be registered.";
    if (result.ok) {
      event.target.reset();
      Dashboard.search();
      Dashboard.select(result.agent.id);
    }
  }

  static select(agentId) {
    const details = App.page.getAgentDetails({ agentId });
    const dossier = $("#dossier");
    if (!details.ok) {
      dossier.replaceChildren(el("p", { class: "empty" }, details.reason || "Agent not found."));
      return;
    }
    const agent = details.agent || details;
    document.querySelectorAll("#registry-list button").forEach((button) =>
      button.setAttribute("aria-current", String(button.dataset.id === agentId)));
    const run = (title, call) => () => Dashboard.show(agentId, title, call());
    const caps = Dashboard.capabilities(agent);
    Dashboard.agentId = agentId;
    dossier.replaceChildren(
      el("header", {}, el("h2", {}, agent.name), el("p", {}, `${agent.provider} · ${agent.endpoint || ""}`)),
      el("p", { class: "muted" }, "Declared capabilities are claims. The steps below show which evidence exists."),
      el("ul", { class: "chips" }, ...caps.map((cap) => el("li", {}, cap))),
      el("ol", { class: "ladder", id: "ladder" }),
      el("div", { class: "actions" },
        el("button", { type: "button", onclick: run("Identity checklist", () => App.page.verifyAgentIdentity({ agentId })) }, "Create identity checklist"),
        el("button", { type: "button", onclick: run("Capability tests (simulated)", () => App.page.runCapabilityTests({ agentId })) }, "Run capability tests"),
        el("button", { type: "button", onclick: run("Trust report", () => { App.page.evaluateAgentTrust({ agentId }); return App.page.getTrustReport({ agentId }); }) }, "Assess trust"),
        el("button", { type: "button", class: "quiet", onclick: run("Permissions", () => App.page.getAgentPermissions({ agentId })) }, "View access"),
        el("button", { type: "button", class: "quiet", onclick: run("Audit history", () => App.page.getAgentAuditHistory({ agentId, limit: 50 })) }, "Audit history"),
      ),
      Dashboard.permissionForm(agentId, caps),
      el("div", { id: "result" }),
    );
    Dashboard.ladder(agentId);
  }

  static ladder(agentId) {
    const history = App.page.getAgentAuditHistory({ agentId, limit: 100 });
    const events = (history.events || []).map((event) => String(event.action));
    const list = $("#ladder");
    list.replaceChildren(...Dashboard.LADDER.map((step) => {
      const done = events.some((action) => step.test.test(action));
      return el("li", { class: done ? "done" : "" }, el("b", {}, step.label), done ? "Recorded" : "Not done yet");
    }));
  }

  static permissionForm(agentId, caps) {
    const form = el("form", { class: "permform" },
      el("label", { class: "wide" }, "Allowed actions, comma separated",
        el("input", { name: "allowedActions", value: caps.slice(0, 1).join(", "), required: "" })),
      el("label", {}, "Resource scope", el("input", { name: "resourceScope", value: "sample_data_only", required: "" })),
      el("label", {}, "Spending limit (USD)", el("input", { name: "spendingLimit", type: "number", min: "0", value: "0" })),
      el("label", {}, "Expires in hours (optional)", el("input", { name: "expiresInHours", type: "number", min: "1", max: "720" })),
      el("label", { class: "check" }, el("input", { name: "requiresApproval", type: "checkbox", checked: "" }), "Require approval for each use"),
      el("div", { class: "wide actions" },
        el("button", { type: "submit" }, "Record permission"),
        el("button", { type: "button", class: "danger", onclick: () => {
          if (confirm("Revoke the recorded permission for this agent?")) {
            Dashboard.show(agentId, "Revoked", App.page.revokeAgentAccess({ agentId, reason: "Revoked from the AgentTrust page" }));
          }
        } }, "Revoke access"),
      ),
    );
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const hours = data.get("expiresInHours");
      Dashboard.show(agentId, "Permission record", App.page.setAgentPermissions({
        agentId,
        allowedActions: String(data.get("allowedActions")).split(",").map((part) => part.trim()).filter(Boolean),
        resourceScope: data.get("resourceScope"),
        spendingLimit: Number(data.get("spendingLimit") || 0),
        requiresApproval: data.get("requiresApproval") === "on",
        ...(hours ? { expiresInHours: Number(hours) } : {}),
      }));
    });
    return el("details", { class: "register" }, el("summary", {}, "Record or revoke a permission"),
      el("p", { class: "muted" }, "This is a record in your browser. It does not limit what the agent can do elsewhere."), form);
  }

  /** Show an operation's result, or its refusal reason, under the actions. */
  static show(agentId, title, result) {
    const box = $("#result");
    const body = result.ok === false
      ? el("p", { class: "note" }, result.reason || "The operation was refused.")
      : Dashboard.tree(Dashboard.strip(result));
    box.replaceChildren(el("section", { class: "result" }, el("h3", {}, title), body));
    Dashboard.ladder(agentId);
  }

  static strip(result) {
    const { ok, ...rest } = result;
    return rest;
  }

  /** Render any returned data as a nested list, so every field the page returns is visible. */
  static tree(value) {
    if (value === null || typeof value !== "object") {
      return Dashboard.leaf(value);
    }
    const list = el("ul", { class: "tree" });
    for (const [key, item] of Object.entries(value)) {
      const isArray = Array.isArray(value);
      const row = el("li", {}, ...(isArray ? [] : [el("span", { class: "k" }, `${key}:`)]));
      if (item !== null && typeof item === "object") {
        row.append(Dashboard.tree(item));
      } else {
        row.append(Dashboard.leaf(item));
      }
      list.append(row);
    }
    return list;
  }

  static leaf(value) {
    const text = String(value);
    if (/^(verified|active|simulated_pass|pass|passed)$/i.test(text)) return el("span", { class: "badge ok" }, text);
    if (/^(unverified|not_checked|not_supported|revoked|expired|missing)$/i.test(text)) return el("span", { class: "badge warn" }, text);
    if (/^(fail|failed|error)$/i.test(text)) return el("span", { class: "badge bad" }, text);
    return document.createTextNode(text);
  }
}

/** Boots the browser runtime in #agent-app and confirms permission changes. */
class AssistantMount {
  static GREETING = "I can find agents in this registry, run the checks, explain a trust report, and record or revoke a permission, once you confirm it.";

  static DIALOGS = {
    set_agent_permissions: {
      title: "Record this permission?",
      sentence: "AgentTrust will record the access below in this browser. It does not limit what the agent can do elsewhere.",
      confirm: "Record permission",
      decline: "Don't record",
    },
    revoke_agent_access: {
      title: "Revoke this access?",
      sentence: "AgentTrust will mark the recorded permission below as revoked.",
      confirm: "Revoke access",
      decline: "Keep access",
    },
  };

  static async start() {
    const status = $("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) AssistantMount.greet();
      return booted.engine;
    } catch (error) {
      status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  /** Own dialog for this page's permission actions; the runtime's dialog for anything else. */
  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const isOwn = (item) => item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action);
    if (items.length > 1 && items.some(isOwn)) {
      throw new Error("Nothing ran. A permission change needs its own confirmation, so ask the assistant to do it on its own.");
    }
    let confirmed;
    if (items.length === 1 && isOwn(items[0])) {
      const content = AssistantMount.dialogContent(items[0]);
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    if (document.activeElement === document.body) $("#ns-input")?.focus();
    return confirmed;
  }

  static dialogContent(item) {
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: AssistantMount.reviewDetails(item.arguments || {}),
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /** Readable details from the call's own arguments. The agent's name comes from the registry. */
  static reviewDetails(args) {
    const agent = App.page.find ? App.page.find(args.agentId) : null;
    const actions = args.permissions || args.allowedActions;
    const details = { "Agent": agent ? `${agent.name} (${agent.provider})` : String(args.agentId) };
    if (actions) details["Allowed actions"] = actions.join(", ");
    if (args.resourceScope) details["Resource scope"] = args.resourceScope;
    if (args.spendingLimit !== undefined) details["Spending limit"] = `$${args.spendingLimit}`;
    if (args.expiresInHours) details["Expires after"] = `${args.expiresInHours} hours`;
    if (args.requiresApproval !== undefined) details["Approval required"] = args.requiresApproval ? "Yes" : "No";
    if (args.reason) details["Reason"] = args.reason;
    return details;
  }

  static openDialog(content, resolve) {
    const dialog = el("dialog", { class: "assistant-review", "aria-labelledby": "assistant-review-title" });
    const heading = el("h2", { id: "assistant-review-title", tabindex: "-1", autofocus: "" }, content.title);
    const exact = el("details", {}, el("summary", {}, "Technical details"), el("pre", {}, content.exact));
    const entries = Object.entries(content.details);
    const list = el("dl", {});
    for (const [label, value] of entries) list.append(el("dt", {}, label), el("dd", {}, String(value)));
    dialog.append(heading, el("p", {}, content.sentence), ...(entries.length ? [list] : []), exact,
      el("button", { type: "button", onclick: () => dialog.close("confirm") }, content.confirm),
      el("button", { type: "button", class: "assistant-decline", onclick: () => dialog.close("decline") }, content.decline));
    dialog.addEventListener("close", () => { dialog.remove(); resolve(dialog.returnValue === "confirm"); });
    document.body.append(dialog);
    dialog.showModal();
  }
}

// Start only in a browser. Node tests import this file without a document.
if (typeof window !== "undefined") {
  Dashboard.start();
  await AssistantMount.start();
}

export { Dashboard, AssistantMount };
