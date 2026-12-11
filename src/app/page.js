import OrderAgentApp from '../components/OrderAgentApp.js';
import { getStoreState } from '../lib/inventory.js';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const initialStore = getStoreState();
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);
  console.log("API Connected:", geminiConfigured)
  return <OrderAgentApp initialStore={initialStore} geminiConfigured={geminiConfigured} />;
}
