// Registers Northwind Supply's reads for its own assistant. The same two reads are shared with
// other agent sites in bridge/bridge-actions.js. Neither takes orders or changes anything.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_catalog",
      description: "Read the items Northwind Supply sells, with units available, lead time and price breaks by quantity. Optionally filter by text in the SKU, name or category. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: { query: { type: "string", maxLength: 60, description: "Text to search for. Leave out for the whole catalog." } } },
      execute: (args) => App.page.getCatalog(args),
    });
    actions.register({
      name: "get_quote",
      description: "Price one or more items for given quantities: unit price at that quantity, line totals, units ready to ship, units backordered, lead time and the total. The quote is indicative and nothing is ordered.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["lines"], properties: { lines: { type: "array", minItems: 1, maxItems: 20, description: "Items to price.", items: {
        type: "object", additionalProperties: false, required: ["sku", "quantity"], properties: { sku: { type: "string", maxLength: 20, description: "SKU from the catalog." }, quantity: { type: "integer", minimum: 1, maximum: 100000, description: "Units wanted." } } } } } },
      execute: (args) => App.page.getQuote(args),
    });
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
