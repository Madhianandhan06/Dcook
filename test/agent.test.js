import test from 'node:test';
import assert from 'node:assert/strict';
import { resetStore, setProductStock, getStoreState } from '../src/lib/inventory.js';
import { runAgentTurn } from '../src/lib/agent.js';
import { GET as getStoreRoute } from '../src/app/api/store/route.js';
import { POST as postInventoryRoute } from '../src/app/api/inventory/route.js';
import { POST as postChatRoute } from '../src/app/api/chat/route.js';
import { POST as postResetRoute } from '../src/app/api/reset/route.js';

test('reports unavailable item without placing order when eggs are out of stock', async () => {
  resetStore();

  const result = await runAgentTurn('Order me milk and eggs', {
    mode: 'simulator',
  });

  assert.equal(result.engine, 'simulator');
  assert.match(result.reply, /Amul Taaza Milk/i);
  assert.match(result.reply, /Farm Fresh Eggs/i);
  assert.match(result.reply, /Out of stock/i);

  const toolCalls = result.trace
    .filter((t) => t.actor === 'AI Agent -> Server')
    .map((t) => t.payload.name);
  assert.deepEqual(toolCalls, ['check_inventory']);

  const store = getStoreState();
  assert.equal(store.orders.length, 0);
  assert.equal(store.products.find((p) => p.id === 'milk').stock, 5);
});

test('checks inventory and places order when all items are available', async () => {
  resetStore();
  setProductStock('eggs', 2);

  const result = await runAgentTurn('Order me milk and eggs', {
    mode: 'simulator',
  });

  assert.match(result.reply, /Order confirmed \(ORD-1001\)/);

  const toolCalls = result.trace
    .filter((t) => t.actor === 'AI Agent -> Server')
    .map((t) => t.payload.name);
  assert.deepEqual(toolCalls, ['check_inventory', 'place_order']);

  const store = getStoreState();
  assert.equal(store.orders.length, 1);
  assert.equal(store.products.find((p) => p.id === 'milk').stock, 4);
  assert.equal(store.products.find((p) => p.id === 'eggs').stock, 1);
});

test('Next.js API route handlers handle /api/store, /api/inventory, /api/chat, and /api/reset', async () => {
  resetStore();

  const storeRes = await getStoreRoute();
  assert.equal(storeRes.status, 200);
  const storeData = await storeRes.json();
  assert.equal(storeData.products.length, 8);

  const invRes = await postInventoryRoute(
    new Request('http://localhost/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: 'eggs', stock: 4 }),
    })
  );
  assert.equal(invRes.status, 200);

  const chatRes = await postChatRoute(
    new Request('http://localhost/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Order milk and eggs', mode: 'simulator' }),
    })
  );
  assert.equal(chatRes.status, 200);
  const chatData = await chatRes.json();

  assert.match(chatData.reply, /Order confirmed/);
  assert.equal(chatData.store.orders.length, 1);

  const resetRes = await postResetRoute();
  assert.equal(resetRes.status, 200);
  const resetData = await resetRes.json();
  assert.equal(resetData.store.orders.length, 0);
});
