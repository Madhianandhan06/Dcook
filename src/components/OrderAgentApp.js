'use client';

import { useEffect, useRef, useState } from 'react';

const QUICK_PROMPTS = [
  { label: 'Breakfast essentials', prompt: 'Order milk and eggs' },
  { label: 'Healthy fruit bowl', prompt: 'Check if bananas and apples are available' },
  { label: 'Weekly snacks', prompt: 'Check chips and cookies' },
];

const CATEGORY_ICONS = {
  'Dairy & Breakfast': '🥚',
  'Fruits & Veggies': '🥬',
  'Snacks & Munchies': '🍿',
};

const INITIAL_MESSAGE = {
  role: 'ai',
  text: 'Hi! I’m your Freshly shopping assistant. Tell me what you need and I’ll check availability and place your delivery.',
};

export default function OrderAgentApp({ initialStore, geminiConfigured }) {
  const [store, setStore] = useState(initialStore);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [trace, setTrace] = useState([]);
  const [promptInput, setPromptInput] = useState('');
  const [search, setSearch] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showTrace, setShowTrace] = useState(false);
  const chatLogRef = useRef(null);

  const categories = ['All', ...new Set(store.products.map((p) => p.category))];
  const visibleProducts = store.products.filter((p) => {
    const categoryMatches = selectedCategory === 'All' || p.category === selectedCategory;
    const searchMatches =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    return categoryMatches && searchMatches;
  });

  const orderCount = store.orders?.length || 0;
  const cartQuantity =
    store.orders?.reduce(
      (total, order) => total + order.items.reduce((sum, item) => sum + item.quantity, 0),
      0
    ) || 0;

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [messages]);

  async function updateStock(productId, stock) {
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, stock }),
    });
    const data = await res.json();
    if (data.store) setStore(data.store);
  }

  async function sendPrompt(prompt) {
    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setIsSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (data.error) {
        setMessages((prev) => [...prev, { role: 'ai', text: `Error: ${data.error}` }]);
        return;
      }
      setMessages((prev) => [...prev, { role: 'ai', text: data.reply }]);
      setTrace(data.trace || []);
      if (data.store) setStore(data.store);
    } finally {
      setIsSending(false);
    }
  }

  async function handleReset() {
    const res = await fetch('/api/reset', { method: 'POST' });
    const data = await res.json();
    if (data.store) setStore(data.store);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const prompt = promptInput.trim();
    if (!prompt || isSending) return;
    setPromptInput('');
    sendPrompt(prompt);
  }

  return (
    <div className="grocery-app">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" type="button" aria-label="DCook home">
            <span className="brand-mark">d</span>
            <span>DCook</span>
          </button>

          <button className="delivery-location" type="button">
            <span className="location-icon">⌖</span>
            <span>
              <strong>Delivering to</strong>
              <small>Home · 560001</small>
            </span>
            <span className="chevron">⌄</span>
          </button>

          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search for milk, bread, snacks..."
            />
          </label>

          <div className="top-actions">
            <span className="engine-status" title={geminiConfigured ? 'Gemini is configured' : 'Using local simulator'}>
              <i className={geminiConfigured ? 'engine-live' : ''} />
              {geminiConfigured ? 'AI live' : 'AI demo'}
            </span>
            <button type="button" className="text-action" onClick={handleReset}>
              Reset
            </button>
            <button type="button" className="cart-button" aria-label={`${cartQuantity} items in cart`}>
              <span className="cart-icon">♲</span>
              <span>
                <small>My basket</small>
                <strong>{cartQuantity} items</strong>
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="store-shell">
        <section className="hero">
          <div className="hero-copy">
            <span className="hero-kicker">FRESH PICKS · FAST DELIVERY</span>
            <h1>Groceries in<br /><em>10 minutes.</em></h1>
            <p>Fresh food, pantry staples and everyday essentials at your door.</p>
            <button type="button" onClick={() => sendPrompt('Order milk and bread')}>
              Shop the essentials <span>→</span>
            </button>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="produce produce-one">🍎</div>
            <div className="produce produce-two">🥑</div>
            <div className="produce produce-three">🥕</div>
            <div className="bag">
              <span>DCook</span>
              <div><b>🥬</b><b>🍞</b><b>🥛</b></div>
            </div>
          </div>
        </section>

        <section className="category-row" aria-label="Product categories">
          {categories.map((cat) => (
            <button
              type="button"
              key={cat}
              className={selectedCategory === cat ? 'category-pill active' : 'category-pill'}
              onClick={() => setSelectedCategory(cat)}
            >
              <span>{cat === 'All' ? '✦' : CATEGORY_ICONS[cat]}</span>
              {cat === 'All' ? 'All groceries' : cat}
            </button>
          ))}
        </section>

        <div className="store-grid">
          <section className="catalog">
            <div className="section-heading">
              <div>
                <span className="eyebrow">CURATED FOR YOU</span>
                <h2>{selectedCategory === 'All' ? 'Today’s fresh picks' : selectedCategory}</h2>
              </div>
              <span className="result-count">{visibleProducts.length} items</span>
            </div>

            {visibleProducts.length === 0 ? (
              <div className="empty-state">No groceries match “{search}”.</div>
            ) : (
              <div className="product-grid">
                {visibleProducts.map((p) => (
                  <article className="product-card" key={p.id}>
                    <div className="product-image">
                      {p.stock === 0 && <span className="stock-ribbon">Sold out</span>}
                      <span className="delivery-time">10 min</span>
                      <span className="product-emoji">{p.emoji}</span>
                    </div>
                    <div className="product-info">
                      <span className="product-category">{p.category}</span>
                      <h3>{p.name}</h3>
                      <p>{p.unit}</p>
                      <div className="product-footer">
                        <div>
                          <strong>₹{p.price}</strong>
                          <span>{p.stock > 0 ? `${p.stock} in stock` : 'Unavailable'}</span>
                        </div>
                        <button
                          type="button"
                          disabled={isSending || p.stock === 0}
                          onClick={() => sendPrompt(`Order 1 ${p.id}`)}
                        >
                          {p.stock === 0 ? '—' : 'Add'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="shopping-panel">
            <div className="panel-heading">
              <div className="assistant-avatar">✦</div>
              <div>
                <h2>DCook assistant</h2>
                <p><i /> Online</p>
              </div>
              <button
                type="button"
                className={showTrace ? 'trace-toggle active' : 'trace-toggle'}
                onClick={() => setShowTrace((value) => !value)}
              >
                {showTrace ? 'Chat' : 'Trace'}
              </button>
            </div>

            {showTrace ? (
              <div className="trace-panel">
                {trace.length === 0 ? (
                  <div className="trace-empty">
                    <span>◎</span>
                    <p>Send a grocery request to see the AI tool trace.</p>
                  </div>
                ) : (
                  trace.map((item) => (
                    <div className="trace-step" key={item.step}>
                      <div className="trace-meta">
                        <span>{item.actor}</span>
                        <b>{item.step}</b>
                      </div>
                      <strong>{item.title}</strong>
                      <pre>{JSON.stringify(item.payload, null, 2)}</pre>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <>
                <div className="chat-log" ref={chatLogRef}>
                  {messages.map((msg, idx) => (
                    <div className={msg.role === 'user' ? 'chat-row user' : 'chat-row'} key={idx}>
                      {msg.role === 'ai' && <span className="mini-avatar">✦</span>}
                      <div className="chat-bubble">{msg.text}</div>
                    </div>
                  ))}
                  {isSending && (
                    <div className="chat-row">
                      <span className="mini-avatar">✦</span>
                      <div className="typing"><i /><i /><i /></div>
                    </div>
                  )}
                </div>

                <div className="quick-prompts">
                  {QUICK_PROMPTS.map((item) => (
                    <button
                      type="button"
                      key={item.label}
                      disabled={isSending}
                      onClick={() => sendPrompt(item.prompt)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <form className="chat-input" onSubmit={handleSubmit}>
                  <input
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="Ask for groceries..."
                  />
                  <button type="submit" disabled={isSending || !promptInput.trim()} aria-label="Send message">
                    ↑
                  </button>
                </form>
              </>
            )}
          </aside>
        </div>

        {orderCount > 0 && (
          <section className="recent-orders">
            <div className="section-heading">
              <div>
                <span className="eyebrow">YOUR ORDERS</span>
                <h2>On the way</h2>
              </div>
            </div>
            <div className="order-list">
              {store.orders.slice(0, 3).map((order) => (
                <article className="order-card" key={order.orderId}>
                  <div className="order-status"><span>✓</span> Packing</div>
                  <div>
                    <strong>{order.orderId}</strong>
                    <p>{order.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</p>
                  </div>
                  <b>₹{order.totalPrice}</b>
                  <small>{order.etaMinutes || 10} min</small>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
