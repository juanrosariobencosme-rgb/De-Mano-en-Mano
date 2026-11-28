import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { SEED_CHAT_THREADS, SEED_ORDERS, SEED_PRODUCERS, SEED_PRODUCTS } from './src/data/seedData.ts';
import type { ChatMessage, ChatThread, Order, OrderStatus, OrderTracking, Product, ProductReview } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const STATE_FILE = path.join(DATA_DIR, 'realtime_state.json');

export interface ProductStockEntry {
  stock: number;
  maxStock: number;
  paused?: boolean;
  updatedAt: number;
}

interface ServerState {
  threads: ChatThread[];
  trackingByOrderId: Record<string, OrderTracking>;
  orderStatusById: Record<string, OrderStatus>;
  stockByProductId: Record<string, ProductStockEntry>;
  customProducts: Product[];
  reviewsByProductId: Record<string, ProductReview[]>;
}

function buildInitialStockMap(): Record<string, ProductStockEntry> {
  const stockByProductId: Record<string, ProductStockEntry> = {};
  const now = Date.now();
  for (const product of SEED_PRODUCTS) {
    stockByProductId[product.id] = {
      stock: product.stock,
      maxStock: product.maxStock,
      paused: Boolean(product.paused),
      updatedAt: now,
    };
  }
  return stockByProductId;
}

function buildInitialState(): ServerState {
  const trackingByOrderId: Record<string, OrderTracking> = {};
  const orderStatusById: Record<string, OrderStatus> = {};

  for (const order of SEED_ORDERS) {
    orderStatusById[order.id] = order.status;
    if (order.tracking) {
      trackingByOrderId[order.id] = order.tracking;
    }
  }

  return {
    threads: SEED_CHAT_THREADS,
    trackingByOrderId,
    orderStatusById,
    stockByProductId: buildInitialStockMap(),
    customProducts: [],
    reviewsByProductId: {},
  };
}

function loadServerState(): ServerState {
  const fallback = buildInitialState();
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerState>;
      return {
        threads: [
          ...(Array.isArray(parsed.threads) ? parsed.threads : []),
          ...fallback.threads.filter(
            (seedThread) =>
              !parsed.threads?.some((thread) => thread.id === seedThread.id)
          ),
        ],
        trackingByOrderId: {
          ...fallback.trackingByOrderId,
          ...(parsed.trackingByOrderId || {}),
        },
        orderStatusById: {
          ...fallback.orderStatusById,
          ...(parsed.orderStatusById || {}),
        },
        stockByProductId: {
          ...fallback.stockByProductId,
          ...(parsed.stockByProductId || {}),
        },
        customProducts: Array.isArray(parsed.customProducts) ? parsed.customProducts : [],
        reviewsByProductId:
          parsed.reviewsByProductId && typeof parsed.reviewsByProductId === 'object'
            ? parsed.reviewsByProductId
            : {},
      };
    }
  } catch {
    // Fallback to initial seed state
  }
  return fallback;
}

let state: ServerState = loadServerState();

function persistState() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Non-fatal persistence warning
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqPath = (request.url || '').split('?')[0];
    if (reqPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  const broadcast = (payload: unknown) => {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  // Natural 30-second stock update cycle (organic harvests & marketplace purchases)
  setInterval(() => {
    const ids = Object.keys(state.stockByProductId);
    if (ids.length === 0) return;

    const changed: Record<string, ProductStockEntry> = {};
    const now = Date.now();
    const pickCount = Math.min(2, ids.length);
    const picked = new Set<string>();

    while (picked.size < pickCount) {
      const idx = Math.floor(Math.random() * ids.length);
      picked.add(ids[idx]);
    }

    for (const id of picked) {
      const entry = state.stockByProductId[id];
      if (!entry) continue;

      let nextStock = entry.stock;
      if (entry.stock <= 5) {
        // Fresh harvest replenishment when stock runs low
        nextStock = entry.stock + Math.floor(Math.random() * 8) + 4;
      } else {
        // Natural marketplace movement: slight decrease from purchases or fresh harvest increase
        const shouldIncrease = Math.random() < 0.35;
        const delta = shouldIncrease
          ? Math.floor(Math.random() * 5) + 1
          : -(Math.floor(Math.random() * 3) + 1);
        nextStock = Math.max(0, entry.stock + delta);
      }

      if (nextStock !== entry.stock) {
        const updatedEntry: ProductStockEntry = {
          stock: nextStock,
          maxStock: Math.max(entry.maxStock || 50, nextStock),
          paused: nextStock > 0 ? false : entry.paused,
          updatedAt: now,
        };
        state.stockByProductId[id] = updatedEntry;
        changed[id] = updatedEntry;
      }
    }

    if (Object.keys(changed).length > 0) {
      persistState();
      broadcast({
        type: 'products:stock_sync',
        stockByProductId: state.stockByProductId,
      });
    }
  }, 30000);

  const formatTimeLabel = () => {
    const now = new Date();
    return now.toLocaleTimeString('es-DO', {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const appendMessageIdempotent = (threadId: string, msg: ChatMessage): ChatThread | null => {
    const thread = state.threads.find((t) => t.id === threadId);
    if (!thread) return null;

    if (thread.messages.some((m) => m.id === msg.id)) {
      return thread;
    }

    thread.messages.push(msg);
    persistState();
    broadcast({ type: 'chat:message', threadId, message: msg });
    return thread;
  };

  wss.on('connection', (socket) => {
    socket.send(
      JSON.stringify({
        type: 'sync:init',
        threads: state.threads,
        trackingByOrderId: state.trackingByOrderId,
        orderStatusById: state.orderStatusById,
        stockByProductId: state.stockByProductId,
        customProducts: state.customProducts,
        reviewsByProductId: state.reviewsByProductId,
      })
    );

    socket.on('message', (raw) => {
      try {
        const event = JSON.parse(String(raw)) as {
          type?: string;
          threadId?: string;
          message?: ChatMessage;
          orderId?: string;
          tracking?: OrderTracking;
          status?: OrderStatus;
        };

        if (event.type === 'chat:send' && event.threadId && event.message) {
          const msg: ChatMessage = {
            id: event.message.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            threadId: event.threadId,
            senderRole: event.message.senderRole,
            senderName: event.message.senderName,
            text: String(event.message.text || '').trim(),
            timestamp: event.message.timestamp || formatTimeLabel(),
          };
          if (msg.text) {
            appendMessageIdempotent(event.threadId, msg);
          }
        } else if (event.type === 'chat:read' && event.threadId) {
          const thread = state.threads.find((t) => t.id === event.threadId);
          if (thread) {
            thread.unreadCount = 0;
            persistState();
          }
        } else if (event.type === 'tracking:update' && event.orderId && event.tracking) {
          state.trackingByOrderId[event.orderId] = {
            ...event.tracking,
            updatedAt: 'Ahora mismo',
          };
          if (event.status) {
            state.orderStatusById[event.orderId] = event.status;
          }
          persistState();
          broadcast({
            type: 'tracking:updated',
            orderId: event.orderId,
            tracking: state.trackingByOrderId[event.orderId],
            status: state.orderStatusById[event.orderId],
          });
        }
      } catch {
        // Ignore malformed socket payloads
      }
    });
  });

  // Config endpoint for provisioned Google Maps key
  app.get('/api/config', (_req, res) => {
    const mapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ mapsApiKey });
  });

  // Live product stock & catalog sync endpoints
  app.get('/api/products', (_req, res) => {
    res.json({
      stockByProductId: state.stockByProductId,
      customProducts: state.customProducts,
      reviewsByProductId: state.reviewsByProductId,
    });
  });

  app.post('/api/products', (req, res) => {
    const product = req.body as Product;
    if (!product || !product.id || !product.name) {
      res.status(400).json({ error: 'Producto inválido' });
      return;
    }
    state.customProducts = [
      product,
      ...state.customProducts.filter((p) => p.id !== product.id),
    ];
    state.stockByProductId[product.id] = {
      stock: Math.max(0, Number(product.stock) || 0),
      maxStock: Math.max(1, Number(product.maxStock) || Number(product.stock) || 50),
      paused: Boolean(product.paused),
      updatedAt: Date.now(),
    };
    persistState();
    broadcast({
      type: 'products:stock_sync',
      stockByProductId: state.stockByProductId,
      customProducts: state.customProducts,
    });
    res.json({ ok: true, product });
  });

  app.patch('/api/products/:productId/stock', (req, res) => {
    const { productId } = req.params;
    const body = req.body as { stock?: number; paused?: boolean };
    const existing = state.stockByProductId[productId] || {
      stock: 0,
      maxStock: 50,
      paused: false,
      updatedAt: Date.now(),
    };
    const nextStock =
      typeof body.stock === 'number' && !Number.isNaN(body.stock)
        ? Math.max(0, Math.round(body.stock))
        : existing.stock;
    const nextPaused =
      typeof body.paused === 'boolean'
        ? body.paused
        : nextStock > 0
        ? false
        : existing.paused;

    state.stockByProductId[productId] = {
      stock: nextStock,
      maxStock: Math.max(existing.maxStock || 50, nextStock),
      paused: nextPaused,
      updatedAt: Date.now(),
    };
    persistState();
    broadcast({
      type: 'products:stock_sync',
      stockByProductId: state.stockByProductId,
    });
    res.json({ entry: state.stockByProductId[productId] });
  });

  app.post('/api/products/:productId/reviews', (req, res) => {
    const { productId } = req.params;
    const body = req.body as Partial<ProductReview>;
    const comment = String(body.comment || '').trim();
    const author = String(body.author || 'Comprador verificado').trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));

    if (!comment) {
      res.status(400).json({ error: 'El comentario de la reseña es requerido' });
      return;
    }

    const review: ProductReview = {
      id: body.id || `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      author,
      dateLabel: 'Hoy',
      rating,
      comment,
    };

    const existing = state.reviewsByProductId[productId] || [];
    state.reviewsByProductId[productId] = [review, ...existing];
    persistState();
    broadcast({
      type: 'products:review_added',
      productId,
      review,
    });
    res.json({ review });
  });

  // Chat REST API
  app.get('/api/chats', (_req, res) => {
    res.json({ threads: state.threads });
  });

  app.post('/api/chats/open', (req, res) => {
    const body = req.body as {
      producerId?: string;
      producerName?: string;
      farmName?: string;
      buyerName?: string;
      buyerEmail?: string;
      buyerLocation?: string;
      productId?: string;
      productName?: string;
      orderId?: string;
    };

    const producer =
      SEED_PRODUCERS.find((p) => p.id === body.producerId) ||
      SEED_PRODUCERS.find((p) =>
        body.producerName ? p.name.toLowerCase().includes(body.producerName.toLowerCase()) : false
      );
    const resolvedProducerId = body.producerId || producer?.id || 'prod-ramon';
    const resolvedProducerName = body.producerName || producer?.name || 'Productor verificado';
    const resolvedFarmName = body.farmName || producer?.farmName || 'Finca Asociada';

    const buyerEmailKey = (body.buyerEmail || 'maria@manoamano.do').toLowerCase();
    let existing = state.threads.find(
      (t) => t.producerId === resolvedProducerId && t.buyerEmail.toLowerCase() === buyerEmailKey
    );

    if (!existing) {
      const initials = resolvedProducerName
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      const newThread: ChatThread = {
        id: `chat-${resolvedProducerId}-${Date.now().toString(36)}`,
        producerId: resolvedProducerId,
        producerName: resolvedProducerName,
        farmName: resolvedFarmName,
        producerPhone: producer?.phone || '809-555-2410',
        producerProvince: producer?.province || 'Espaillat',
        producerAvatarUrl: producer?.avatarUrl,
        producerInitials: producer?.initials || initials || 'PR',
        buyerName: body.buyerName || 'María Rodríguez',
        buyerEmail: buyerEmailKey,
        buyerLocation: body.buyerLocation || 'Santo Domingo de Guzmán, Distrito Nacional',
        productId: body.productId,
        productName: body.productName,
        orderId: body.orderId,
        unreadCount: 0,
        messages: [],
      };
      state.threads = [newThread, ...state.threads];
      persistState();
      broadcast({ type: 'chat:thread_created', thread: newThread });
      existing = newThread;
    } else {
      let updated = false;
      if (body.productName && existing.productName !== body.productName) {
        existing.productId = body.productId;
        existing.productName = body.productName;
        updated = true;
      }
      if (body.orderId && existing.orderId !== body.orderId) {
        existing.orderId = body.orderId;
        updated = true;
      }
      if (updated) {
        persistState();
      }
    }

    res.json({ thread: existing });
  });

  app.post('/api/chats/:threadId/messages', (req, res) => {
    const { threadId } = req.params;
    const body = req.body as Partial<ChatMessage>;
    const text = String(body.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'El mensaje no puede estar vacío' });
      return;
    }
    const msg: ChatMessage = {
      id: body.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      threadId,
      senderRole: body.senderRole === 'producer' ? 'producer' : 'buyer',
      senderName: body.senderName || 'Usuario',
      text,
      timestamp: body.timestamp || formatTimeLabel(),
    };
    const updatedThread = appendMessageIdempotent(threadId, msg);
    if (!updatedThread) {
      res.status(404).json({ error: 'Conversación no encontrada' });
      return;
    }
    res.json({ message: msg, thread: updatedThread });
  });

  // Live order & tracking endpoints
  app.post('/api/orders', (req, res) => {
    const order = req.body as Order;
    if (!order || !order.id) {
      res.status(400).json({ error: 'Pedido inválido' });
      return;
    }
    state.orderStatusById[order.id] = order.status;
    if (Array.isArray(order.items)) {
      const now = Date.now();
      for (const item of order.items) {
        const current = state.stockByProductId[item.productId];
        if (current) {
          const nextStock = Math.max(0, current.stock - (Number(item.quantity) || 0));
          state.stockByProductId[item.productId] = {
            ...current,
            stock: nextStock,
            updatedAt: now,
          };
        }
      }
      broadcast({
        type: 'products:stock_sync',
        stockByProductId: state.stockByProductId,
      });
    }
    if (order.tracking) {
      state.trackingByOrderId[order.id] = order.tracking;
      broadcast({
        type: 'tracking:updated',
        orderId: order.id,
        tracking: order.tracking,
        status: order.status,
      });
    }
    persistState();
    res.json({ ok: true });
  });

  app.patch('/api/orders/:orderId/tracking', (req, res) => {
    const { orderId } = req.params;
    const body = req.body as { tracking?: OrderTracking; status?: OrderStatus };
    if (body.tracking) {
      state.trackingByOrderId[orderId] = {
        ...body.tracking,
        orderId,
        updatedAt: 'Ahora mismo',
      };
    }
    if (body.status) {
      state.orderStatusById[orderId] = body.status;
    }
    persistState();
    broadcast({
      type: 'tracking:updated',
      orderId,
      tracking: state.trackingByOrderId[orderId],
      status: state.orderStatusById[orderId],
    });
    res.json({
      tracking: state.trackingByOrderId[orderId],
      status: state.orderStatusById[orderId],
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
        ws: { server },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Mano a Mano server running on http://0.0.0.0:${port}`);
  });
}

startServer();
