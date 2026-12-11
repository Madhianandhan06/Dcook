// In-memory grocery store database (products + orders).
// Stored on globalThis so all Next.js API routes share the same live data.

const INITIAL_PRODUCTS = [
  {
    id: 'milk',
    name: 'Amul Taaza Milk',
    unit: '500 ml',
    category: 'Dairy & Breakfast',
    emoji: '🥛',
    aliases: ['milk', 'taaza', 'amul milk', 'dairy'],
    price: 29,
    stock: 5,
  },
  {
    id: 'bread',
    name: 'Harvest Brown Bread',
    unit: '400 g',
    category: 'Dairy & Breakfast',
    emoji: '🍞',
    aliases: ['bread', 'brown bread', 'loaf'],
    price: 45,
    stock: 3,
  },
  {
    id: 'eggs',
    name: 'Farm Fresh Eggs',
    unit: '6 pcs',
    category: 'Dairy & Breakfast',
    emoji: '🥚',
    aliases: ['egg', 'eggs', 'fresh eggs'],
    price: 54,
    stock: 0, // Out of stock initially so you can test unavailable items right away
  },
  {
    id: 'banana',
    name: 'Fresh Bananas',
    unit: '6 pcs',
    category: 'Fruits & Veggies',
    emoji: '🍌',
    aliases: ['banana', 'bananas', 'kela'],
    price: 40,
    stock: 8,
  },
  {
    id: 'tomato',
    name: 'Hybrid Tomatoes',
    unit: '500 g',
    category: 'Fruits & Veggies',
    emoji: '🍅',
    aliases: ['tomato', 'tomatoes', 'tamatar'],
    price: 24,
    stock: 6,
  },
  {
    id: 'chips',
    name: "Lay's Classic Salted",
    unit: '50 g',
    category: 'Snacks & Munchies',
    emoji: '🥔',
    aliases: ['chips', 'lays', "lay's", 'crisps', 'snacks'],
    price: 20,
    stock: 4,
  },
  {
    id: 'apple',
    name: 'Royal Gala Apples',
    unit: '500 g',
    category: 'Fruits & Veggies',
    emoji: '🍎',
    aliases: ['apple', 'apples', 'seb'],
    price: 95,
    stock: 7,
  },
  {
    id: 'cookies',
    name: 'Oat & Choco Cookies',
    unit: '150 g',
    category: 'Snacks & Munchies',
    emoji: '🍪',
    aliases: ['cookie', 'cookies', 'biscuit', 'biscuits'],
    price: 65,
    stock: 5,
  },
];

function getStore() {
  if (!globalThis.__aiOrderStore) {
    globalThis.__aiOrderStore = {
      products: structuredClone(INITIAL_PRODUCTS),
      orders: [],
      nextOrderNumber: 1001,
    };
  }
  return globalThis.__aiOrderStore;
}

export function findProduct(query) {
  const normalized = String(query || '').trim().toLowerCase();
  if (!normalized) return null;

  const { products } = getStore();
  return (
    products.find(
      (p) =>
        p.id === normalized ||
        p.name.toLowerCase() === normalized ||
        p.aliases.some((alias) => normalized.includes(alias) || alias.includes(normalized))
    ) || null
  );
}

export function getStoreState() {
  const { products, orders } = getStore();
  return {
    products: products.map(({ id, name, unit, category, emoji, price, stock }) => ({
      id,
      name,
      unit,
      category,
      emoji,
      price,
      stock,
    })),
    orders: structuredClone(orders),
  };
}

export function setProductStock(productId, stock) {
  const { products } = getStore();
  const product = products.find((p) => p.id === productId);
  if (!product) return null;
  product.stock = Math.max(0, Number(stock) || 0);
  return {
    id: product.id,
    name: product.name,
    unit: product.unit,
    category: product.category,
    emoji: product.emoji,
    price: product.price,
    stock: product.stock,
  };
}

export function resetStore() {
  globalThis.__aiOrderStore = {
    products: structuredClone(INITIAL_PRODUCTS),
    orders: [],
    nextOrderNumber: 1001,
  };
  return getStoreState();
}

/**
 * Tool #1: Check grocery stock before ordering.
 */
export function checkInventory(items = []) {
  const results = items.map((entry) => {
    const rawName = typeof entry === 'string' ? entry : entry?.item;
    const requestedQty = Math.max(1, Number(entry?.quantity) || 1);
    const product = findProduct(rawName);

    if (!product) {
      return {
        requestedItem: rawName,
        found: false,
        available: false,
        reason: 'Item not found in grocery catalog',
      };
    }

    const available = product.stock >= requestedQty;
    return {
      requestedItem: rawName,
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      unitPrice: product.price,
      requestedQuantity: requestedQty,
      inStock: product.stock,
      available,
      reason: available
        ? 'In stock'
        : product.stock === 0
          ? 'Out of stock'
          : `Only ${product.stock} left in stock`,
    };
  });

  return {
    allAvailable: results.length > 0 && results.every((r) => r.available),
    items: results,
  };
}

/**
 * Tool #2: Place a 10-minute grocery delivery order.
 */
export function placeOrder(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      success: false,
      error: 'No grocery items provided to order.',
    };
  }

  const check = checkInventory(items);
  const unavailable = check.items.filter((item) => !item.available);

  if (unavailable.length > 0) {
    return {
      success: false,
      error: 'Cannot place order because one or more groceries are out of stock.',
      unavailableItems: unavailable,
      checkedItems: check.items,
    };
  }

  const store = getStore();

  const lineItems = check.items.map((item) => {
    const product = store.products.find((p) => p.id === item.productId);
    product.stock -= item.requestedQuantity;
    return {
      productId: product.id,
      productName: product.name,
      unit: product.unit,
      quantity: item.requestedQuantity,
      unitPrice: product.price,
      lineTotal: product.price * item.requestedQuantity,
    };
  });

  const order = {
    orderId: `ORD-${store.nextOrderNumber++}`,
    createdAt: new Date().toISOString(),
    etaMinutes: 10,
    status: 'PACKING',
    items: lineItems,
    totalPrice: lineItems.reduce((sum, li) => sum + li.lineTotal, 0),
  };

  store.orders.unshift(order);

  return {
    success: true,
    order,
  };
}
