
import test from "node:test";
import assert from "node:assert/strict";
import { App } from "../script.js";

function makeApp() {
  const app = new App();
  app.reset(false);
  return app;
}

test("AgentTrust registry starts with the three demo agents", () => {
  const app = makeApp();
  const result = app.searchAgents({});
  assert.equal(result.ok, true);
  assert.equal(result.count, 3);
});

test("search_agents finds agents by capability and query", () => {
  const app = makeApp();

  const byCapability = app.searchAgents({
    capability: "invoice_extraction"
  });
  assert.equal(byCapability.count, 1);
  assert.equal(byCapability.agents[0].name, "Invoice Processor");

  const byQuery = app.searchAgents({ query: "Northstar" });
  assert.equal(byQuery.count, 1);
  assert.equal(byQuery.agents[0].provider, "Northstar Automation");
});

test("register_agent validates required fields and HTTPS endpoint", () => {
  const app = makeApp();

  assert.equal(app.registerAgent({}).ok, false);

  const insecure = app.registerAgent({
    name: "Test Agent",
    provider: "Test Provider",
    endpoint: "http://example.com/agent",
    capabilities: ["invoice_extraction"]
  });
  assert.equal(insecure.ok, false);

  const valid = app.registerAgent({
    name: "Test Agent",
    provider: "Test Provider",
    endpoint: "https://example.com/agent",
    capabilities: ["invoice_extraction"],
    categories: ["finance"]
  });
  assert.equal(valid.ok, true);
  assert.equal(app.find(valid.agent.id).name, "Test Agent");
});

test("identity checklist does not falsely mark the agent verified", () => {
  const app = makeApp();
  const agent = app.agents[0];

  const result = app.verifyAgentIdentity({ agentId: agent.id });

  assert.equal(result.ok, true);
  assert.equal(result.identity.status, "unverified");
  assert.ok(result.identity.checks.some(
    check => check.name === "Cryptographic identity" &&
      check.status === "not_checked"
  ));
});

test("capability tests are explicitly simulated", () => {
  const app = makeApp();
  const agent = app.agents[0];

  const result = app.runCapabilityTests({ agentId: agent.id });

  assert.equal(result.ok, true);
  assert.ok(result.run.total > 0);
  assert.ok(result.run.results.every(
    item => item.status === "simulated_pass" ||
      item.status === "not_supported"
  ));
  assert.match(result.run.note, /no live agent execution/i);
});

test("trust assessment exposes dimensions and limitations", () => {
  const app = makeApp();
  const agent = app.agents[0];

  app.verifyAgentIdentity({ agentId: agent.id });
  app.runCapabilityTests({ agentId: agent.id });

  const result = app.evaluateAgentTrust({ agentId: agent.id });

  assert.equal(result.ok, true);
  assert.ok(result.assessment.score >= 0);
  assert.ok(result.assessment.score <= result.assessment.maxScore);
  assert.ok(result.assessment.dimensions.capabilityEvidence);
  assert.ok(result.assessment.limitations.length > 0);
});

test("permission records can be granted, read and revoked", () => {
  const app = makeApp();
  const agent = app.agents[0];

  const granted = app.setAgentPermissions({
    agentId: agent.id,
    allowedActions: ["invoice_extraction"],
    resourceScope: "sample_invoices_only",
    spendingLimit: 0,
    requiresApproval: true
  });

  assert.equal(granted.ok, true);
  assert.equal(granted.permissions.status, "active");

  const read = app.getAgentPermissions({ agentId: agent.id });
  assert.equal(read.permissions.status, "active");

  const revoked = app.revokeAgentAccess({ agentId: agent.id });
  assert.equal(revoked.ok, true);
  assert.equal(revoked.permissions.status, "revoked");
});

test("permission grant rejects an empty allowed-action list", () => {
  const app = makeApp();
  const result = app.setAgentPermissions({
    agentId: app.agents[0].id,
    allowedActions: []
  });

  assert.equal(result.ok, false);
});

test("audit history records agent operations", () => {
  const app = makeApp();
  const agent = app.agents[0];

  app.verifyAgentIdentity({ agentId: agent.id });

  const result = app.getAgentAuditHistory({
    agentId: agent.id,
    limit: 20
  });

  assert.equal(result.ok, true);
  assert.ok(result.events.some(
    event => event.action === "identity.check_simulated"
  ));
});
