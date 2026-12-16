// The one read this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in a hidden frame on this origin. The frame
// has no dashboard, so it builds a fresh App, which reads the same saved inventory.
// It shares stock status only: no costs, prices or suppliers, and nothing that changes stock.
import { App } from "../script.js";

class BridgeActions {
  /**
   * The sites allowed to call this read, as exact origins with their ports. Replace these
   * with the origins of the sites that should ask about your stock, before you host it.
   */
  static CALLERS = ["http://localhost:8082", "http://127.0.0.1:8082"];

  static registerActions(actions) {
    actions.register({
      name: "get_inventory_state",
      description: "Read which items this stockroom holds and whether each is in stock, low or out of stock, with units on hand, SKU, name and category. No prices, costs or suppliers. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => new App().availability(),
    });
  }
}

// For the Agents page, which lists who may call these reads.
export const callerOrigins = BridgeActions.CALLERS;

// The runtime calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
