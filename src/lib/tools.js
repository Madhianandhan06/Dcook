import { checkInventory, placeOrder } from './inventory.js';

// Tool schemas tell the AI what server functions exist and what JSON inputs they take.
export const TOOL_DECLARATIONS = [
  {
    name: 'check_inventory',
    description:
      'Check whether requested grocery items are currently in stock in the dark store before placing an order.',
    parameters: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          description: 'List of grocery items and quantities to check.',
          items: {
            type: 'object',
            properties: {
              item: {
                type: 'string',
                description: 'Grocery item name or ID, e.g. "milk", "bread", or "eggs".',
              },
              quantity: {
                type: 'integer',
                description: 'Number of packs/units requested (defaults to 1).',
              },
            },
            required: ['item'],
          },
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'place_order',
    description:
      'Submit a confirmed 10-minute grocery delivery order after checking stock. Deducts stock and returns an order ID.',
    parameters: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          description: 'Grocery items and quantities to order.',
          items: {
            type: 'object',
            properties: {
              item: {
                type: 'string',
                description: 'Grocery ID or name.',
              },
              quantity: {
                type: 'integer',
                description: 'Number of units to order (defaults to 1).',
              },
            },
            required: ['item'],
          },
        },
      },
      required: ['items'],
    },
  },
];

const TOOL_HANDLERS = {
  check_inventory: (args) => checkInventory(args?.items || []),
  place_order: (args) => placeOrder(args?.items || []),
};

// Safely runs whichever tool the AI asked for.
export function executeTool(name, args) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) {
    return { error: `Unknown tool: ${name}` };
  }
  return handler(args);
}
