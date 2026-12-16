// The reads this site shares with other agent sites through its action bridge. The bridge frame
// has no page, so it builds a fresh App. Nothing here changes anything or takes an order.
import { App } from "../script.js";

class BridgeActions {
  /**
   * The pages allowed to use these reads, as exact origins with their ports: the sites whose
   * visitors may ask this site for quotes. Replace them with your partners' real origins before hosting.
   */
  static CALLERS = ["http://localhost:8080", "http://127.0.0.1:8080"];

  static registerActions(actions) {
    const shared = { effect: "read", availability: "bridge", callerOrigins: BridgeActions.CALLERS };
    actions.register({
      ...shared, name: "get_catalog",
      description: "Read the items Northwind Supply sells, with units available, lead time and price breaks by quantity. Optionally filter by text. Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false, properties: { query: { type: "string", maxLength: 60, description: "Text to search for. Leave out for the whole catalog." } } },
      execute: (args) => new App().getCatalog(args),
    });
    actions.register({
      ...shared, name: "get_quote",
      description: "Price items for given quantities: unit price at that quantity, line totals, units ready to ship, backordered units, lead time and total. Indicative only; nothing is ordered.",
      inputSchema: { type: "object", additionalProperties: false, required: ["lines"], properties: { lines: { type: "array", minItems: 1, maxItems: 20, description: "Items to price.", items: {
        type: "object", additionalProperties: false, required: ["sku", "quantity"], properties: { sku: { type: "string", maxLength: 20, description: "SKU from the catalog." }, quantity: { type: "integer", minimum: 1, maximum: 100000, description: "Units wanted." } } } } } },
      execute: (args) => new App().getQuote(args),
    });
  }
}

// For the For-agents page, which lists who may call these reads.
export const callerOrigins = BridgeActions.CALLERS;

// The runtime calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
