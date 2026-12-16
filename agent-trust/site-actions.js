
// Registers AgentTrust operations with the Agentic Web runtime.
// agent-manifest.json loads this module through "actions.module".
// Only names listed in "actions.agentTools" become model tools,
// called website_<name>.
//
// Each action wraps a method on App.page. The AI assistant and
// the website's own interface therefore share the same business logic.

import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    const agentId = {
      type: "string",
      minLength: 1,
      maxLength: 100,
      description: "The unique AgentTrust agent ID."
    };

    const url = {
      type: "string",
      maxLength: 500,
      description: "The publicly accessible URL of the agent or its Agent Card."
    };

    const version = {
      type: "integer",
      minimum: 0,
      description: "The latest AgentTrust data version returned by a previous read."
    };

    const limit = {
      type: "integer",
      minimum: 1,
      maximum: 100,
      description: "Maximum number of results to return."
    };

    // ---------------------------------------------------------
    // 1. DISCOVERY
    // ---------------------------------------------------------

    actions.register({
      name: "search_agents",
      description:
        "Search the AgentTrust registry for AI agents. Use this when a business needs an agent for a particular task. Search by capability, business function, provider, protocol or keywords. Returns matching agents with their descriptions, capabilities, protocols and verification status. Does not modify anything.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 200,
            description:
              "Natural-language requirement, such as 'Find an agent that can process invoices and detect duplicate invoices'."
          },
          capability: {
            type: "string",
            maxLength: 100,
            description:
              "Specific capability, such as invoice_processing, supplier_verification or inventory_management."
          },
          protocol: {
            type: "string",
            enum: ["A2A", "MCP", "HTTP", "Any"],
            description: "Protocol supported by the agent."
          },
          verificationStatus: {
            type: "string",
            enum: ["all", "verified", "unverified"],
            description: "Filter agents by identity verification status."
          },
          limit
        }
      },

      execute: (args) => App.page.searchAgents(args)
    });

    // ---------------------------------------------------------
    // 2. REGISTER AGENT
    // ---------------------------------------------------------

    actions.register({
      name: "register_agent",
      description:
        "Register an external AI agent in AgentTrust using its agent URL. Fetches its published agent information and adds it to the registry. Call only when the visitor explicitly asks to register an agent. Registering an agent does not mean that its identity or capabilities have been verified.",

      effect: "write",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["url"],
        properties: {
          url,
          provider: {
            type: "string",
            maxLength: 120,
            description: "Provider or company name, if known."
          },
          businessPurpose: {
            type: "string",
            maxLength: 200,
            description: "Why the business wants to evaluate this agent."
          }
        }
      },

      execute: (args) => App.page.registerAgent(args)
    });

    // ---------------------------------------------------------
    // 3. AGENT DETAILS
    // ---------------------------------------------------------

    actions.register({
      name: "get_agent_details",
      description:
        "Retrieve the full profile of one registered agent. Returns its provider, endpoint, advertised capabilities, supported protocols, authentication requirements, identity status, testing status and latest trust assessment. Use this before verifying or testing an agent.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId
        }
      },

      execute: (args) => App.page.getAgentDetails(args)
    });

    // ---------------------------------------------------------
    // 4. IDENTITY VERIFICATION
    // ---------------------------------------------------------

    actions.register({
      name: "verify_agent_identity",
      description:
        "Run identity verification checks for a registered agent. Checks its registered domain, endpoint ownership and available cryptographic identity evidence. May verify provider credentials where configured. Returns individual check results, evidence and limitations. This does not prove that the agent is capable or safe. Call only when the visitor asks to verify an agent or when an approved evaluation workflow requires it.",

      effect: "write",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId,
          verificationLevel: {
            type: "string",
            enum: ["basic", "standard", "comprehensive"],
            description:
              "basic checks endpoint and domain; standard adds available signature checks; comprehensive includes configured provider credential checks."
          }
        }
      },

      execute: (args) => App.page.verifyAgentIdentity(args)
    });

    // ---------------------------------------------------------
    // 5. AVAILABLE CAPABILITY TESTS
    // ---------------------------------------------------------

    actions.register({
      name: "list_test_scenarios",
      description:
        "List available controlled test scenarios for evaluating an agent's capabilities. Scenarios are grouped by business function, such as invoice processing, supplier verification, customer support and inventory management. Use this before running capability tests.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          category: {
            type: "string",
            maxLength: 100,
            description: "Business category to filter test scenarios."
          },
          capability: {
            type: "string",
            maxLength: 100,
            description: "Capability to test."
          }
        }
      },

      execute: (args) => App.page.listTestScenarios(args)
    });

    // ---------------------------------------------------------
    // 6. CAPABILITY TESTING
    // ---------------------------------------------------------

    actions.register({
      name: "run_capability_tests",
      description:
        "Test whether a registered AI agent can actually perform its advertised capabilities. Runs selected controlled test scenarios and evaluates its responses against expected results. Returns accuracy, completion status, response time, errors and test evidence. Tests must use synthetic or isolated test data and must not perform real business transactions. Call only when the visitor requests an agent evaluation.",

      effect: "write",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId", "scenarioIds"],
        properties: {
          agentId,
          scenarioIds: {
            type: "array",
            minItems: 1,
            maxItems: 20,
            items: {
              type: "string",
              maxLength: 100
            },
            description:
              "IDs of the approved test scenarios to execute."
          },
          testMode: {
            type: "string",
            enum: ["standard", "extended"],
            description:
              "standard runs the normal test suite; extended runs additional edge cases."
          }
        }
      },

      execute: (args) => App.page.runCapabilityTests(args)
    });

    // ---------------------------------------------------------
    // 7. TRUST EVALUATION
    // ---------------------------------------------------------

    actions.register({
      name: "evaluate_agent_trust",
      description:
        "Generate or refresh an evidence-backed trust assessment for a registered agent. Uses available identity verification, capability test results, reliability history, security evidence and verified reputation. Returns the individual dimension scores, overall assessment, missing evidence and limitations. Do not treat missing evidence as a successful check. Run capability tests and identity verification first when the required evidence is missing.",

      effect: "write",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId,
          includeReputation: {
            type: "boolean",
            description:
              "Include available verified collaboration history. Defaults to true."
          },
          assessmentNotes: {
            type: "string",
            maxLength: 300,
            description:
              "Optional business context for this assessment."
          }
        }
      },

      execute: (args) => App.page.evaluateAgentTrust(args)
    });

    // ---------------------------------------------------------
    // 8. TRUST REPORT
    // ---------------------------------------------------------

    actions.register({
      name: "get_trust_report",
      description:
        "Retrieve the latest trust report for a registered agent. Returns the overall assessment, identity checks, capability test results, reliability evidence, security findings, assessment date and limitations. Use this to compare agents or explain why an agent received its assessment.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId,
          includeEvidence: {
            type: "boolean",
            description:
              "Include detailed test and verification evidence. Defaults to true."
          }
        }
      },

      execute: (args) => App.page.getTrustReport(args)
    });

    // ---------------------------------------------------------
    // 9. SET AGENT PERMISSIONS
    // ---------------------------------------------------------

    actions.register({
      name: "set_agent_permissions",
      description:
        "Grant or update an external agent's permissions for a particular business. Permissions define which resources and operations the agent can access. The visitor must explicitly confirm this action. Never grant permissions beyond the visitor's request. Permissions must be enforced by the actual API or tool execution layer, not just stored in the dashboard. In the same turn, first read the agent details and current permissions.",

      effect: "irreversible",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId", "permissions", "expectedVersion"],
        properties: {
          agentId,

          permissions: {
            type: "array",
            minItems: 1,
            maxItems: 30,
            items: {
              type: "string",
              enum: [
                "read_products",
                "read_inventory",
                "read_orders",
                "read_invoices",
                "read_suppliers",
                "create_purchase_orders",
                "update_inventory",
                "process_invoices",
                "request_quotations"
              ]
            },
            description:
              "The exact permissions requested by the business."
          },

          spendingLimit: {
            type: "number",
            minimum: 0,
            maximum: 1000000,
            description:
              "Maximum authorized spending in US dollars, if applicable."
          },

          expiresInHours: {
            type: "integer",
            minimum: 1,
            maximum: 720,
            description:
              "How many hours the permission should remain active."
          },

          expectedVersion: version
        }
      },

      execute: (args) => App.page.setAgentPermissions(args)
    });

    // ---------------------------------------------------------
    // 10. REVOKE AGENT ACCESS
    // ---------------------------------------------------------

    actions.register({
      name: "revoke_agent_access",
      description:
        "Immediately revoke an agent's active permissions for the business. This prevents future authorized access through AgentTrust's enforcement layer. Call only when the visitor explicitly requests revocation. In the same turn, first read the agent details and current permissions.",

      effect: "irreversible",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId", "expectedVersion"],
        properties: {
          agentId,
          reason: {
            type: "string",
            maxLength: 200,
            description: "Reason for revoking access."
          },
          expectedVersion: version
        }
      },

      execute: (args) => App.page.revokeAgentAccess(args)
    });

    // ---------------------------------------------------------
    // 11. PERMISSION DETAILS
    // ---------------------------------------------------------

    actions.register({
      name: "get_agent_permissions",
      description:
        "Read the current permissions granted to a registered agent. Returns allowed operations, spending limits, expiry information and permission status. Does not modify access.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId
        }
      },

      execute: (args) => App.page.getAgentPermissions(args)
    });

    // ---------------------------------------------------------
    // 12. AUDIT HISTORY
    // ---------------------------------------------------------

    actions.register({
      name: "get_agent_audit_history",
      description:
        "Retrieve the audit history for a registered agent. Returns identity checks, test runs, trust assessments, permission changes, access revocations and recorded actions. Use this when a business wants to investigate an agent's previous activity.",

      effect: "read",

      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agentId"],
        properties: {
          agentId,
          limit
        }
      },

      execute: (args) => App.page.getAgentAuditHistory(args)
    });
  }
}

// The runtime calls this exported registration function.
export const registerActions = SiteActions.registerActions;
