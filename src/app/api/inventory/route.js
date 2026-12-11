import { getStoreState, setProductStock } from '../../../lib/inventory.js';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const updated = setProductStock(body.productId, body.stock);
    if (!updated) {
      return Response.json({ error: 'Product not found.' }, { status: 404 });
    }

    return Response.json({
      updated,
      store: getStoreState(),
    });
  } catch (err) {
    return Response.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
