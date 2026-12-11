import { getStoreState } from '../../../lib/inventory.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({
    ...getStoreState(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}
