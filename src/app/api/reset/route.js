import { resetStore } from '../../../lib/inventory.js';

export async function POST() {
  return Response.json({
    store: resetStore(),
  });
}
