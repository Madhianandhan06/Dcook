import { getStoreState } from '../../../lib/inventory.js';
import { runAgentTurn } from '../../../lib/agent.js';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const prompt = String(body.prompt || '').trim();
    if (!prompt) {
      return Response.json({ error: 'Prompt is required.' }, { status: 400 });
    }

    const result = await runAgentTurn(prompt, {
      mode: body.mode,
    });

    return Response.json({
      ...result,
      store: getStoreState(),
    });
  } catch (err) {
    return Response.json(
      { error: err?.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
