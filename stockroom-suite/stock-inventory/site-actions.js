// Registers the stock inventory's operations with the agent runtime. agent-manifest.json loads
// this module through "actions.module"; only the names in "actions.agentTools" become model
// tools, called website_<name>. Each action wraps a method on App.page, so the assistant and
// the page's own buttons share one set of rules.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    const sku = { type: "string", maxLength: 20, description: "SKU from website_get_inventory_state." };
    const version = { type: "integer", minimum: 0, description: "The latest inventory version in this turn, from website_get_inventory_state or a change made after that read." };
    const money = (what) => ({ type: "number", minimum: 0, maximum: 1000000, description: `${what} in US dollars.` });
    const count = (what) => ({ type: "integer", minimum: 0, maximum: 1000000, description: what });
    actions.register({
      name: "get_inventory_state",
      description: "Read today's date, summary figures, every item (SKU, name, category, on hand, reorder point, reorder quantity, status, location, supplier, cost, price, stock value), the 12 latest stock movements, the suppliers and the purchase orders, with the inventory version. Call it before answering about stock and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "adjust_stock",
      description: "Call it only when the visitor asks. Changes one item's on-hand quantity: mode receive adds goods, issue removes goods (refused beyond what is on hand), set replaces the quantity after a count. Records a stock movement. Returns the item and the new version, or ok false with a reason.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, required: ["sku", "mode", "quantity"], properties: {
        sku, mode: { type: "string", enum: ["receive", "issue", "set"], description: "receive, issue or set, as the visitor asked." },
        quantity: count("Units to receive or issue (1 or more), or the counted quantity for set."),
        reason: { type: "string", maxLength: 120, description: "Short reason the visitor gave. Leave out if none." } } },
      execute: (args) => App.page.adjustStock(args),
    });
    actions.register({
      name: "add_item",
      description: "Call it only when the visitor asks. Adds a new item with its opening stock. Ask for any missing field first; do not guess prices or quantities. Returns the item, or ok false with a reason.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, required: ["sku", "name", "quantity", "reorderPoint", "reorderQuantity", "unitCost", "price"], properties: {
        sku: { type: "string", maxLength: 20, description: "New unique SKU: letters, digits and hyphens." }, name: { type: "string", maxLength: 80, description: "Item name." },
        category: { type: "string", maxLength: 60, description: "Category, such as one in the inventory state." }, quantity: count("Opening units on hand."),
        reorderPoint: count("Low-stock threshold in units."), reorderQuantity: count("Units to order when restocking."),
        unitCost: money("Cost per unit"), price: money("Selling price per unit"),
        location: { type: "string", maxLength: 60, description: "Warehouse bin or location." }, supplier: { type: "string", maxLength: 60, description: "Supplier name." } } },
      execute: (args) => App.page.addItem(args),
    });
    actions.register({
      name: "remove_item",
      description: "Delete an item and its stock from the inventory. The visitor must confirm, and it cannot be undone. Refused while the item is on an open purchase order. In the turn you call it, first call website_get_inventory_state and pass its version.",
      effect: "irreversible",
      inputSchema: { type: "object", additionalProperties: false, required: ["sku", "expectedVersion"], properties: { sku, expectedVersion: version } },
      execute: (args) => App.page.removeItem(args),
    });
    actions.register({
      name: "create_purchase_order",
      description: "Place a simulated purchase order with one supplier for one or more items. All lines must share a supplier; place one order per supplier. The visitor must confirm. Nothing is sent or paid. In the turn you call it, first call website_get_inventory_state and pass its version. Returns the order number and total.",
      effect: "irreversible",
      inputSchema: { type: "object", additionalProperties: false, required: ["lines", "expectedVersion"], properties: {
        lines: { type: "array", minItems: 1, maxItems: 20, description: "Items to order.", items: { type: "object", additionalProperties: false, required: ["sku", "quantity"], properties: {
          sku, quantity: { type: "integer", minimum: 1, maximum: 100000, description: "Units to order." } } } },
        expectedVersion: version } },
      execute: (args) => App.page.createPurchaseOrder(args),
    });
    actions.register({
      name: "analyze_stock",
      description: "Read days of cover, average daily issues, risk (Critical, Watch, Healthy) and a suggested order quantity for every item, from the last 14 days of issues. Use it for what to reorder, what sells fastest and what may run out. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.analyze(),
    });
    actions.register({
      name: "get_item_history",
      description: "Read one item's stock movements, newest first, with each balance and reason. Changes nothing.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, required: ["sku"], properties: { sku, limit: { type: "integer", minimum: 1, maximum: 50, description: "How many movements to return. Default 20." } } },
      execute: (args) => App.page.history(args),
    });
    actions.register({
      name: "set_view",
      description: "Call it only when the visitor asks to see or filter items. Filters the visible inventory table by a search text and/or a status (all, In stock, Low stock, Out of stock). Changes no stock. Returns how many rows are shown.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, properties: {
        query: { type: "string", maxLength: 80, description: "Text to search in SKU, name, category or supplier. Empty string clears it." },
        status: { type: "string", enum: ["all", "In stock", "Low stock", "Out of stock"], description: "Status filter." } } },
      execute: (args) => App.page.setView(args),
    });
    actions.register({
      name: "update_item",
      description: "Call it only when the visitor asks. Changes one item's details: name, category, location, supplier, reorder point, reorder quantity, unit cost or price. Give only the fields to change. Does not change stock; use website_adjust_stock for that.",
      effect: "write",
      inputSchema: { type: "object", additionalProperties: false, required: ["sku"], properties: {
        sku, name: { type: "string", maxLength: 80, description: "New name." }, category: { type: "string", maxLength: 60, description: "New category." },
        location: { type: "string", maxLength: 60, description: "New location." }, supplier: { type: "string", maxLength: 60, description: "New supplier." },
        reorderPoint: count("New low-stock threshold in units."), reorderQuantity: count("New restock quantity in units."),
        unitCost: money("New cost per unit"), price: money("New selling price per unit") } },
      execute: (args) => App.page.updateItem(args),
    });
    actions.register({
      name: "receive_purchase_order",
      description: "Mark an open purchase order as received and add its quantities to stock. The visitor must confirm, and it cannot be undone. Use an order id from website_get_inventory_state. In the turn you call it, first call website_get_inventory_state and pass its version.",
      effect: "irreversible",
      inputSchema: { type: "object", additionalProperties: false, required: ["id", "expectedVersion"], properties: { id: { type: "string", maxLength: 20, description: "Purchase order id, such as PO-1001." }, expectedVersion: version } },
      execute: (args) => App.page.receiveOrder(args),
    });
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
