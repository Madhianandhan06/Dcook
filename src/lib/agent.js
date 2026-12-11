import { TOOL_DECLARATIONS, executeTool } from './tools.js';

const SYSTEM_INSTRUCTION = `You are a friendly 10-minute grocery delivery assistant (like Blinkit).
You NEVER guess stock levels or invent order confirmations.
Whenever a user asks about groceries or wants to order items:
1. Always call \`check_inventory\` first with the requested items.
2. If the user asked to order and all requested items are in stock, call \`place_order\`.
3. If any item is out of stock, do NOT place the order—clearly tell the user what is available vs. out of stock and offer to order the available groceries instead.
4. Show prices in ₹ and keep replies short and helpful.`;

const KNOWN_ITEM_PATTERNS = [
  { key: 'milk', regex: /\b(?:(\d+)\s+)?(?:amul\s+)?(?:taaza\s+)?milks?\b/i },
  { key: 'bread', regex: /\b(?:(\d+)\s+)?(?:harvest\s+)?(?:brown\s+)?breads?\b/i },
  { key: 'eggs', regex: /\b(?:(\d+)\s+)?(?:farm\s+)?(?:fresh\s+)?eggs?\b/i },
  { key: 'banana', regex: /\b(?:(\d+)\s+)?(?:fresh\s+)?bananas?\b/i },
  { key: 'tomato', regex: /\b(?:(\d+)\s+)?(?:hybrid\s+)?tomato(?:es)?\b/i },
  { key: 'chips', regex: /\b(?:(\d+)\s+)?(?:lay'?s|chips|snacks?)\b/i },
  { key: 'apple', regex: /\b(?:(\d+)\s+)?(?:royal\s+gala\s+)?apples?\b/i },
  { key: 'cookies', regex: /\b(?:(\d+)\s+)?(?:oat\s+)?(?:choco\s+)?(?:cookies?|biscuits?)\b/i },
];

function extractItemsFromPrompt(prompt) {
  const items = [];
  for (const { key, regex } of KNOWN_ITEM_PATTERNS) {
    const match = prompt.match(regex);
    if (match) {
      items.push({
        item: key,
        quantity: match[1] ? Number(match[1]) : 1,
      });
    }
  }
  return items;
}

function wantsToPlaceOrder(prompt) {
  return /\b(order|buy|deliver|get me|checkout|send me|want|add)\b/i.test(prompt);
}

// Local simulator so you can test the tool-calling loop even without a Gemini API key.
function simulateModelStep({ prompt, history }) {
  const toolCallsDone = history.filter((m) => m.role === 'tool');
  const lastTool = toolCallsDone.at(-1);

  // Step 1: No tools called yet -> extract grocery names and check stock.
  if (toolCallsDone.length === 0) {
    const items = extractItemsFromPrompt(prompt);
    if (items.length === 0) {
      return {
        functionCalls: [],
        text: 'I can check stock and deliver groceries in 10 mins! Try: "Order milk and bread" or "Order milk and eggs".',
      };
    }

    return {
      functionCalls: [{ name: 'check_inventory', args: { items } }],
      text: '',
    };
  }

  // Step 2: After checking stock -> place order if all in stock, else explain what's out.
  if (lastTool?.name === 'check_inventory') {
    const checkResult = lastTool.response;
    const shouldOrder = wantsToPlaceOrder(prompt);

    if (shouldOrder && checkResult.allAvailable) {
      const orderItems = checkResult.items.map((i) => ({
        item: i.productId,
        quantity: i.requestedQuantity,
      }));
      return {
        functionCalls: [{ name: 'place_order', args: { items: orderItems } }],
        text: '',
      };
    }

    if (!checkResult.allAvailable) {
      const availableList = checkResult.items
        .filter((i) => i.available)
        .map((i) => `${i.productName} (${i.inStock} left, ₹${i.unitPrice})`);
      const unavailableList = checkResult.items
        .filter((i) => !i.available)
        .map((i) => `${i.productName || i.requestedItem} (${i.reason})`);

      const parts = [];
      parts.push(
        shouldOrder
          ? "Checked our dark store stock—couldn't place the full order yet:"
          : 'Current dark store stock:'
      );
      if (availableList.length) parts.push(`In stock: ${availableList.join(', ')}.`);
      if (unavailableList.length) parts.push(`Unavailable: ${unavailableList.join(', ')}.`);
      if (shouldOrder && availableList.length) {
        parts.push('Want me to order just the available items?');
      }

      return { functionCalls: [], text: parts.join(' ') };
    }

    const summary = checkResult.items
      .map((i) => `${i.productName}: ${i.inStock} left (₹${i.unitPrice})`)
      .join('; ');
    return {
      functionCalls: [],
      text: `All requested groceries are in stock: ${summary}. Say "order" to get them in 10 mins!`,
    };
  }

  // Step 3: After placing order -> confirm with order ID and 10-min ETA.
  if (lastTool?.name === 'place_order') {
    const res = lastTool.response;
    if (res.success) {
      const itemText = res.order.items
        .map((i) => `${i.quantity}x ${i.productName}`)
        .join(' + ');
      return {
        functionCalls: [],
        text: `Order confirmed (${res.order.orderId})! Packing ${itemText} for ₹${res.order.totalPrice}. Arriving in ${res.order.etaMinutes} mins!`,
      };
    }
    return {
      functionCalls: [],
      text: `Could not place order: ${res.error}`,
    };
  }

  return { functionCalls: [], text: 'Done.' };
}

// Calls the real Gemini REST API when GEMINI_API_KEY is configured.
async function callGeminiModel({ apiKey, model, contents }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents,
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const candidateContent = data?.candidates?.[0]?.content;
  const parts = candidateContent?.parts || [];

  const functionCalls = parts
    .filter((p) => p.functionCall)
    .map((p) => ({
      name: p.functionCall.name,
      args: p.functionCall.args || {},
    }));

  const text = parts
    .filter((p) => typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n')
    .trim();

  return { functionCalls, text, rawContent: candidateContent };
}

/**
 * Main AI loop:
 * User Prompt -> AI -> (Call Server Tool -> Return Result -> AI)* -> Final Reply
 */
export async function runAgentTurn(prompt, options = {}) {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY ?? '';
  const model = options.model ?? process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
  const useGemini = Boolean(apiKey) && options.mode !== 'simulator';
  const maxSteps = 6;

  const trace = [
    {
      step: 1,
      actor: 'Browser -> Server',
      title: 'Received user prompt',
      payload: { prompt, engine: useGemini ? `gemini (${model})` : 'local-simulator' },
    },
  ];

  const geminiContents = [{ role: 'user', parts: [{ text: prompt }] }];
  const simHistory = [{ role: 'user', text: prompt }];

  for (let iteration = 1; iteration <= maxSteps; iteration++) {
    trace.push({
      step: trace.length + 1,
      actor: 'Server -> AI Agent',
      title: `Sending context + ${TOOL_DECLARATIONS.length} tool schemas (round ${iteration})`,
      payload: {
        toolsAvailable: TOOL_DECLARATIONS.map((t) => t.name),
      },
    });

    const modelReply = useGemini
      ? await callGeminiModel({ apiKey, model, contents: geminiContents })
      : simulateModelStep({ prompt, history: simHistory });

    if (useGemini && modelReply.rawContent) {
      geminiContents.push(modelReply.rawContent);
    }

    // No tool calls requested -> return final reply to the user.
    if (!modelReply.functionCalls || modelReply.functionCalls.length === 0) {
      const finalText = modelReply.text || 'I could not generate a response.';
      trace.push({
        step: trace.length + 1,
        actor: 'AI Agent -> Browser',
        title: 'Returning final natural-language reply',
        payload: { reply: finalText },
      });

      return {
        engine: useGemini ? 'gemini' : 'simulator',
        reply: finalText,
        trace,
      };
    }

    // Run each tool the AI requested and feed the results back into the conversation.
    const functionResponseParts = [];

    for (const call of modelReply.functionCalls) {
      trace.push({
        step: trace.length + 1,
        actor: 'AI Agent -> Server',
        title: `AI requested backend function: ${call.name}()`,
        payload: call,
      });

      const toolOutput = executeTool(call.name, call.args);

      trace.push({
        step: trace.length + 1,
        actor: 'Server -> AI Agent',
        title: `Server executed ${call.name}() and returned result to AI`,
        payload: toolOutput,
      });

      simHistory.push({
        role: 'tool',
        name: call.name,
        args: call.args,
        response: toolOutput,
      });

      functionResponseParts.push({
        functionResponse: {
          name: call.name,
          response: toolOutput,
        },
      });
    }

    if (useGemini) {
      geminiContents.push({
        role: 'user',
        parts: functionResponseParts,
      });
    }
  }

  const fallback = 'Stopped after reaching the maximum tool-calling steps.';
  trace.push({
    step: trace.length + 1,
    actor: 'Server -> Browser',
    title: 'Max iterations reached',
    payload: { reply: fallback },
  });

  return {
    engine: useGemini ? 'gemini' : 'simulator',
    reply: fallback,
    trace,
  };
}
