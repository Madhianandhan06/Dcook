# Freshly — AI Grocery App

A Next.js App Router project demonstrating how an AI agent receives a natural-language prompt from a React UI, calls backend server functions (`check_inventory`, `place_order`) via Next.js API Route Handlers, and replies back to the user with a live execution trace.

## Architecture Flow

1. **React UI (`src/app/page.js`, `src/components/OrderAgentApp.js`)**: User types `"Order me an iPhone and AirPods"` and clicks Send.
2. **Next.js API Route (`src/app/api/chat/route.js`)**: Receives `POST /api/chat` and invokes `runAgentTurn(prompt)`.
3. **AI Agent Loop (`src/lib/agent.js`)**: Sends the prompt + tool schemas (`TOOL_DECLARATIONS` in `src/lib/tools.js`) to the AI model (or Local Simulator).
4. **Function Call (`AI -> Server`)**: Instead of guessing stock, the AI outputs a structured call: `check_inventory({ items: [{ item: "iphone" }, { item: "airpods" }] })`.
5. **Server Execution (`src/lib/inventory.js`)**: The server runs `checkInventory(...)` against the store state and returns `{ allAvailable: false, ... }` (because AirPods Pro starts at 0 stock) or `{ allAvailable: true, ... }`.
6. **Follow-up / Order (`AI -> Server -> AI`)**:
   - If all items are available and the user wants to buy, the AI calls `place_order(...)`, which deducts stock and returns an order confirmation (`ORD-1001`).
   - If an item is out of stock, the AI explains which items are available vs. unavailable without placing a broken order.

## Running Locally

```powershell
cd C:\Users\madhi\.gemini\antigravity\scratch\ai-order-agent
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build

```powershell
npm run build
npm start
```

### Using a Real LLM (Gemini API)

Without an API key, the app uses a built-in **Local Simulator** that runs the exact same multi-step tool-calling loop. To switch to a real Gemini model, set `GEMINI_API_KEY` in `.env.local` (see `.env.example`) or in PowerShell:

```powershell
$env:GEMINI_API_KEY="your-api-key"
npm run dev
```

## Running Tests

```powershell
npm test
```
