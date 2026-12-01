import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ChatMessage,
  ChatThread,
  Claim,
  ClaimEvidence,
  Order,
  OrderStatus,
  OrderTracking,
  PublicDriver,
  ProducerTransferAccount,
  Product,
  ProductReview,
} from './src/types.ts';
import { countActiveDriverTrips, MAX_ACTIVE_TRIPS_PER_DRIVER } from './src/utils/drivers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '.data'));
const STATE_FILE = path.join(DATA_DIR, 'realtime_state.json');
const DEMO_PRODUCT_ID = /^(marisco|fruta|vegetal|tuber|grano|lacteo|huevos)-/i;
const DEMO_ORDER_ID = /^DEMO-MM-/i;

function isDemoProductId(id: string): boolean {
  return DEMO_PRODUCT_ID.test(id);
}

export interface ProductStockEntry {
  stock: number;
  maxStock: number;
  paused?: boolean;
  price: number;
  updatedAt: number;
}

interface ServerState {
  threads: ChatThread[];
  orders: Order[];
  trackingByOrderId: Record<string, OrderTracking>;
  orderStatusById: Record<string, OrderStatus>;
  stockByProductId: Record<string, ProductStockEntry>;
  customProducts: Product[];
  reviewsByProductId: Record<string, ProductReview[]>;
  transferAccounts: Record<string, ProducerTransferAccount>;
  claims: Claim[];
}

function buildInitialState(): ServerState {
  return {
    threads: [],
    orders: [],
    trackingByOrderId: {},
    orderStatusById: {},
    stockByProductId: {},
    customProducts: [],
    reviewsByProductId: {},
    transferAccounts: {},
    claims: [],
  };
}

function isClaimEvidence(value: unknown): value is ClaimEvidence {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const evidence = value as Record<string, unknown>;
  return (
    typeof evidence.id === 'string' &&
    typeof evidence.fileName === 'string' &&
    typeof evidence.mimeType === 'string' &&
    (evidence.mimeType.startsWith('image/') || evidence.mimeType.startsWith('video/')) &&
    typeof evidence.dataUrl === 'string' &&
    evidence.dataUrl.startsWith('data:') &&
    evidence.dataUrl.length <= 6_000_000
  );
}

function isClaim(value: unknown): value is Claim {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const claim = value as Record<string, unknown>;
  return (
    typeof claim.id === 'string' &&
    typeof claim.orderId === 'string' &&
    typeof claim.producerId === 'string' &&
    typeof claim.buyerEmail === 'string' &&
    typeof claim.subject === 'string' &&
    typeof claim.description === 'string' &&
    Array.isArray(claim.evidence) &&
    claim.evidence.every(isClaimEvidence) &&
    (claim.status === 'pendiente' || claim.status === 'en_revision' || claim.status === 'resuelto')
  );
}

function isTransferAccount(value: unknown): value is ProducerTransferAccount {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const account = value as Record<string, unknown>;
  return (
    typeof account.bankName === 'string' &&
    typeof account.accountHolder === 'string' &&
    typeof account.accountNumber === 'string' &&
    (account.accountType === 'ahorro' || account.accountType === 'corriente')
  );
}

function sanitizePublicDrivers(value: unknown): PublicDriver[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((entry) => {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.id !== 'string' ||
      typeof entry.name !== 'string' ||
      typeof entry.phone !== 'string'
    ) {
      return [];
    }
    const driver: PublicDriver = {
      id: entry.id,
      name: entry.name,
      phone: entry.phone,
      relationship: entry.relationship === 'third_party' ? 'third_party' : 'producer',
    };
    return [driver];
  });
}

function loadServerState(): ServerState {
  const fallback = buildInitialState();
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerState>;
      return {
        threads: Array.isArray(parsed.threads)
          ? parsed.threads.filter(
              (thread) =>
                !thread.id.startsWith('demo-chat-') &&
                !DEMO_ORDER_ID.test(thread.orderId || '') &&
                !isDemoProductId(thread.productId || '')
            )
          : fallback.threads,
        orders: Array.isArray(parsed.orders)
            ? parsed.orders.filter(
                (order) =>
                  order &&
                  typeof order.id === 'string' &&
                  !DEMO_ORDER_ID.test(order.id)
              )
            : fallback.orders,
        trackingByOrderId: Object.fromEntries(
          Object.entries(parsed.trackingByOrderId || {}).filter(
            ([orderId]) => !DEMO_ORDER_ID.test(orderId)
          )
        ),
        orderStatusById: Object.fromEntries(
          Object.entries(parsed.orderStatusById || {}).filter(
            ([orderId]) => !DEMO_ORDER_ID.test(orderId)
          )
        ),
        stockByProductId: Object.fromEntries(
          Object.entries(parsed.stockByProductId || {}).filter(
            ([productId]) => !isDemoProductId(productId)
          )
        ),
        customProducts: Array.isArray(parsed.customProducts)
          ? parsed.customProducts.filter((product) => !isDemoProductId(product.id))
          : [],
        reviewsByProductId:
          parsed.reviewsByProductId && typeof parsed.reviewsByProductId === 'object'
            ? Object.fromEntries(
                Object.entries(parsed.reviewsByProductId).filter(
                  ([productId]) => !isDemoProductId(productId)
                )
              )
            : {},
        transferAccounts:
          parsed.transferAccounts && typeof parsed.transferAccounts === 'object'
              ? Object.fromEntries(
                  Object.entries(parsed.transferAccounts).filter(([, account]) =>
                    isTransferAccount(account)
                  )
                )
              : {},
        claims: Array.isArray(parsed.claims) ? parsed.claims.filter(isClaim) : [],
      };
    }
  } catch (error) {
    console.error(`Could not load persisted server state from ${STATE_FILE}.`, error);
    throw error;
  }
  return fallback;
}

let state: ServerState = loadServerState();
persistState();

function persistState() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temporaryStateFile = `${STATE_FILE}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temporaryStateFile, JSON.stringify(state, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    fs.renameSync(temporaryStateFile, STATE_FILE);
  } catch (error) {
    try {
      fs.rmSync(temporaryStateFile, { force: true });
    } catch (cleanupError) {
      console.error(`Could not remove temporary state file ${temporaryStateFile}.`, cleanupError);
    }
    throw error;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));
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
  const producerSubscriptions = new WeakMap<WebSocket, string>();

  const sendOrderToProducer = (
    producerId: string,
    order: Order,
    type: 'orders:new' | 'orders:updated' = 'orders:new'
  ) => {
    const serialized = JSON.stringify({ type, order });
    for (const client of wss.clients) {
      if (
        client.readyState === WebSocket.OPEN &&
        producerSubscriptions.get(client) === producerId
      ) {
        client.send(serialized);
      }
    }
  };

  const updateOrderTracking = (
    orderId: string,
    tracking: OrderTracking,
    nextStatus?: OrderStatus
  ): { tracking?: OrderTracking; status?: OrderStatus; error?: string } => {
    const existing = state.orders.find((order) => order.id === orderId);
    if (!existing) return { error: 'Pedido no encontrado' };

    const allowedTransitions: Partial<Record<OrderStatus, OrderStatus[]>> = {
      nuevo: ['preparacion'],
      preparacion: ['enviado'],
      enviado: ['completado'],
    };
    if (
      nextStatus &&
      nextStatus !== existing.status &&
      !allowedTransitions[existing.status]?.includes(nextStatus)
    ) {
      return { error: 'El pedido no puede avanzar a ese estado.' };
    }

    const currentTracking = existing.tracking || state.trackingByOrderId[orderId];
    if (
      existing.status !== 'nuevo' &&
      (!currentTracking ||
        tracking.driverName !== currentTracking.driverName ||
        tracking.driverPhone !== currentTracking.driverPhone ||
        tracking.vehicleLabel !== currentTracking.vehicleLabel)
    ) {
      return { error: 'El conductor ya no se puede cambiar después de aceptar el pedido.' };
    }
    if (
      existing.status === 'nuevo' &&
      existing.deliveryMethod === 'domicilio' &&
      tracking.driverPhone &&
      (
        tracking.driverPhone !== currentTracking?.driverPhone ||
        nextStatus === 'preparacion'
      )
    ) {
      const assignedTripCount = countActiveDriverTrips(
        state.orders,
        tracking.driverPhone,
        existing.id
      );
      if (assignedTripCount >= MAX_ACTIVE_TRIPS_PER_DRIVER) {
        return {
          error: `Este conductor ya tiene ${MAX_ACTIVE_TRIPS_PER_DRIVER} viajes activos. Elige otro conductor que no haya llegado al límite.`,
        };
      }
    }
    if (
      nextStatus === 'preparacion' &&
      existing.deliveryMethod === 'domicilio' &&
      (!tracking.driverName.trim() || !tracking.driverPhone.trim())
    ) {
      return { error: 'Asigna un conductor antes de aceptar el pedido.' };
    }

    const updatedTracking: OrderTracking = {
      ...tracking,
      orderId,
      updatedAt: new Date().toISOString(),
    };
    const updatedStatus = nextStatus || existing.status;
    state.trackingByOrderId[orderId] = updatedTracking;
    state.orderStatusById[orderId] = updatedStatus;
    state.orders = state.orders.map((order) =>
      order.id === orderId
        ? { ...order, status: updatedStatus, tracking: updatedTracking }
        : order
    );
    persistState();
    broadcast({
      type: 'tracking:updated',
      orderId,
      tracking: updatedTracking,
      status: updatedStatus,
    });
    return { tracking: updatedTracking, status: updatedStatus };
  };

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
    if (msg.senderRole === 'buyer') {
      thread.unreadForProducer = (thread.unreadForProducer || 0) + 1;
    } else {
      thread.unreadForBuyer = (thread.unreadForBuyer || 0) + 1;
    }
    thread.unreadCount = (thread.unreadForBuyer || 0) + (thread.unreadForProducer || 0);
    persistState();
    broadcast({
      type: 'chat:message',
      threadId,
      message: msg,
      unreadForBuyer: thread.unreadForBuyer || 0,
      unreadForProducer: thread.unreadForProducer || 0,
    });
    return thread;
  };

  wss.on('connection', (socket) => {
    socket.send(
      JSON.stringify({
        type: 'sync:init',
        threads: state.threads,
        claims: state.claims,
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
          producerId?: string;
          threadId?: string;
          message?: ChatMessage;
          readerRole?: 'buyer' | 'producer';
          order?: Order;
          orderId?: string;
          tracking?: OrderTracking;
          status?: OrderStatus;
        };

        if (event.type === 'orders:subscribe' && event.producerId) {
          const producerId = String(event.producerId).trim();
          if (producerId.startsWith('producer:')) {
            producerSubscriptions.set(socket, producerId);
            socket.send(JSON.stringify({
              type: 'orders:sync',
              orders: state.orders.filter((order) => order.producerId === producerId),
            }));
          }
        } else if (event.type === 'chat:send' && event.threadId && event.message) {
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
            if (event.readerRole === 'producer') {
              thread.unreadForProducer = 0;
            } else {
              thread.unreadForBuyer = 0;
            }
            thread.unreadCount = (thread.unreadForBuyer || 0) + (thread.unreadForProducer || 0);
            persistState();
            broadcast({
              type: 'chat:read',
              threadId: event.threadId,
              readerRole: event.readerRole === 'producer' ? 'producer' : 'buyer',
              unreadForBuyer: thread.unreadForBuyer || 0,
              unreadForProducer: thread.unreadForProducer || 0,
            });
          }
        } else if (event.type === 'tracking:update' && event.orderId && event.tracking) {
          const result = updateOrderTracking(event.orderId, event.tracking, event.status);
          if (result.error) {
            socket.send(JSON.stringify({ type: 'tracking:error', orderId: event.orderId, error: result.error }));
          }
        }
      } catch {
        // Ignore malformed socket payloads
      }
    });
  });

  // Live product stock & catalog sync endpoints
  app.get('/api/products', (_req, res) => {
    res.json({
      stockByProductId: state.stockByProductId,
      customProducts: state.customProducts,
      reviewsByProductId: state.reviewsByProductId,
    });
  });

  app.get('/api/producers/:producerId/transfer-account', (req, res) => {
    const producerId = String(req.params.producerId || '').trim();
    if (!producerId) {
      res.status(400).json({ error: 'Productor inválido' });
      return;
    }
    res.json({ account: state.transferAccounts[producerId] || null });
  });

  app.put('/api/producers/:producerId/transfer-account', (req, res) => {
    const producerId = String(req.params.producerId || '').trim();
    const account: unknown = req.body?.account;
    if (!producerId || (account !== null && !isTransferAccount(account))) {
      res.status(400).json({ error: 'Datos de transferencia inválidos' });
      return;
    }
    if (account === null) {
      delete state.transferAccounts[producerId];
    } else {
      state.transferAccounts[producerId] = {
        bankName: account.bankName.trim(),
        accountType: account.accountType,
        accountHolder: account.accountHolder.trim(),
        accountNumber: account.accountNumber.trim(),
      };
    }
    persistState();
    res.json({ ok: true });
  });

  app.post('/api/products', (req, res) => {
    const product = req.body as Product;
    if (!product || !product.id || !product.name) {
      res.status(400).json({ error: 'Producto inválido' });
      return;
    }
    const persistedProduct: Product = {
      ...product,
      producerDrivers: sanitizePublicDrivers(product.producerDrivers),
    };
    state.customProducts = [
      persistedProduct,
      ...state.customProducts.filter((p) => p.id !== product.id),
    ];
    state.stockByProductId[product.id] = {
      stock: Math.max(0, Number(product.stock) || 0),
      maxStock: Math.max(1, Number(product.maxStock) || Number(product.stock) || 50),
      paused: Boolean(product.paused),
      price: persistedProduct.price,
      updatedAt: Date.now(),
    };
    persistState();
    broadcast({
      type: 'products:stock_sync',
      stockByProductId: state.stockByProductId,
      customProducts: state.customProducts,
    });
    res.json({ ok: true, product: persistedProduct });
  });

  app.patch('/api/producers/:producerId/profile', (req, res) => {
    const producerId = String(req.params.producerId || '').trim();
    const body = req.body as Pick<
      Product,
      | 'producerPhone'
      | 'producerName'
      | 'farmName'
      | 'producerAvatarUrl'
      | 'producerDrivers'
      | 'producerHasFreight'
      | 'producerFreightNote'
    >;
    if (
      !producerId ||
      typeof body.producerPhone !== 'string' ||
      typeof body.producerName !== 'string' ||
      typeof body.farmName !== 'string'
    ) {
      res.status(400).json({ error: 'Perfil de productor inválido' });
      return;
    }

    const publicProfile = {
      producerName: body.producerName,
      farmName: body.farmName,
      producerPhone: body.producerPhone,
      producerAvatarUrl: typeof body.producerAvatarUrl === 'string'
        ? body.producerAvatarUrl
        : undefined,
      producerDrivers: sanitizePublicDrivers(body.producerDrivers),
      producerHasFreight: typeof body.producerHasFreight === 'boolean'
        ? body.producerHasFreight
        : undefined,
      producerFreightNote: typeof body.producerFreightNote === 'string'
        ? body.producerFreightNote
        : undefined,
    };

    state.customProducts = state.customProducts.map((product) =>
      product.producerId === producerId
        ? { ...product, ...publicProfile }
        : product
    );
    persistState();
    broadcast({
      type: 'products:stock_sync',
      stockByProductId: state.stockByProductId,
      customProducts: state.customProducts,
    });
    res.json({ ok: true });
  });

  app.delete('/api/products/:productId', (req, res) => {
    const productId = String(req.params.productId || '').trim();
    const producerId = String(req.body?.producerId || '').trim();
    const product = state.customProducts.find((entry) => entry.id === productId);
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    if (!producerId || product.producerId !== producerId) {
      res.status(403).json({ error: 'No puedes eliminar este producto' });
      return;
    }

    state.customProducts = state.customProducts.filter((entry) => entry.id !== productId);
    delete state.stockByProductId[productId];
    delete state.reviewsByProductId[productId];
    persistState();
    broadcast({ type: 'products:deleted', deletedProductId: productId });
    res.json({ ok: true });
  });

  app.patch('/api/products/:productId/stock', (req, res) => {
    const { productId } = req.params;
    const body = req.body as { stock?: number; paused?: boolean; price?: number };
    const existing = state.stockByProductId[productId] || {
      stock: 0,
      maxStock: 50,
      paused: false,
      price: 0,
      updatedAt: Date.now(),
    };
    const nextStock =
      typeof body.stock === 'number' && !Number.isNaN(body.stock)
        ? Math.max(0, Math.round(body.stock))
        : existing.stock;
    const nextPaused =
      typeof body.paused === 'boolean'
        ? body.paused
        : existing.paused;
    const nextPrice =
      typeof body.price === 'number' && Number.isFinite(body.price) && body.price > 0
        ? body.price
        : existing.price;

    state.stockByProductId[productId] = {
      stock: nextStock,
      maxStock: Math.max(existing.maxStock || 50, nextStock),
      paused: nextPaused,
      price: nextPrice,
      updatedAt: Date.now(),
    };
    state.customProducts = state.customProducts.map((product) =>
      product.id === productId ? { ...product, price: nextPrice } : product
    );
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

  app.get('/api/claims', (_req, res) => {
    res.json({ claims: state.claims });
  });

  app.post('/api/claims', (req, res) => {
    const body = req.body as Partial<Claim>;
    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    const orderId = String(body.orderId || '').trim();
    const producerId = String(body.producerId || '').trim();
    const buyerEmail = String(body.buyerEmail || '').trim().toLowerCase();
    const buyerName = String(body.buyerName || body.authorName || '').trim();
    const evidence = Array.isArray(body.evidence) ? body.evidence.filter(isClaimEvidence).slice(0, 3) : [];
    if (!subject || !description || !orderId || !producerId || !buyerEmail || !buyerName) {
      res.status(400).json({ error: 'La reclamación necesita pedido, asunto y descripción.' });
      return;
    }
    if (!state.orders.some((order) => order.id === orderId && (order.producerId || order.tracking?.producerId) === producerId)) {
      res.status(404).json({ error: 'No se encontró el pedido de esa finca.' });
      return;
    }
    const claim: Claim = {
      id: `claim-${Date.now().toString(36)}`,
      orderId,
      producerId,
      buyerEmail,
      buyerName,
      authorName: buyerName,
      subject,
      description,
      evidence,
      status: 'pendiente',
      createdAt: new Date().toLocaleString('es-DO'),
    };
    state.claims = [claim, ...state.claims];
    persistState();
    broadcast({ type: 'claims:created', claim });
    res.status(201).json({ claim });
  });

  app.patch('/api/claims/:claimId', (req, res) => {
    const { claimId } = req.params;
    const responseText = String(req.body?.response || '').trim();
    const responderName = String(req.body?.responderName || 'Productor').trim();
    if (!responseText) {
      res.status(400).json({ error: 'Escribe la respuesta para el comprador.' });
      return;
    }
    const existing = state.claims.find((claim) => claim.id === claimId);
    if (!existing) {
      res.status(404).json({ error: 'Reclamación no encontrada' });
      return;
    }
    const updated: Claim = {
      ...existing,
      status: 'resuelto',
      producerResponse: responseText,
      responderName,
      respondedAt: new Date().toLocaleString('es-DO'),
    };
    state.claims = state.claims.map((claim) => (claim.id === claimId ? updated : claim));
    persistState();
    broadcast({ type: 'claims:updated', claim: updated });
    res.json({ claim: updated });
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
      producerProvince?: string;
      buyerName?: string;
      buyerEmail?: string;
      buyerLocation?: string;
      productId?: string;
      productName?: string;
      orderId?: string;
    };

    const resolvedProducerId = String(body.producerId || '').trim();
    const resolvedProducerName = String(body.producerName || '').trim();
    const resolvedFarmName = String(body.farmName || resolvedProducerName).trim();
    const buyerName = String(body.buyerName || '').trim();
    const buyerEmailKey = String(body.buyerEmail || '').trim().toLowerCase();
    if (!resolvedProducerId || !resolvedProducerName || !buyerName || !buyerEmailKey) {
      res.status(400).json({ error: 'Faltan datos del comprador o productor' });
      return;
    }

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
        producerPhone: '',
        producerProvince: body.producerProvince || '',
        producerInitials: initials,
        buyerName,
        buyerEmail: buyerEmailKey,
        buyerLocation: body.buyerLocation || '',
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
    const body = req.body as unknown;
    const incomingOrders =
      body &&
      typeof body === 'object' &&
      'orders' in body &&
      Array.isArray((body as { orders?: unknown }).orders)
        ? (body as { orders: Order[] }).orders
        : [body as Order];
    if (incomingOrders.length === 0) {
      res.status(400).json({ error: 'Pedido inválido' });
      return;
    }

    const ordersWithProducer: Array<{ order: Order; producerId: string }> = [];
    for (const order of incomingOrders) {
      const producerId = order?.producerId || order?.tracking?.producerId;
      if (
        !order ||
        typeof order.id !== 'string' ||
        !producerId ||
        !Array.isArray(order.items)
      ) {
        res.status(400).json({ error: 'Pedido inválido' });
        return;
      }
      ordersWithProducer.push({
        order: { ...order, producerId },
        producerId,
      });
    }
    const normalizedOrders = ordersWithProducer.map(({ order }) => order);

    const orderIds = new Set(normalizedOrders.map((order) => order.id));
    if (orderIds.size !== normalizedOrders.length) {
      res.status(400).json({ error: 'Los pedidos deben tener identificadores únicos' });
      return;
    }
    const existingOrderCount = normalizedOrders.filter((order) =>
      state.orders.some((storedOrder) => storedOrder.id === order.id)
    ).length;
    if (existingOrderCount === normalizedOrders.length) {
      res.json({
        ok: true,
        duplicate: true,
        stockByProductId: state.stockByProductId,
      });
      return;
    }
    if (existingOrderCount > 0) {
      res.status(409).json({ error: 'El grupo de pedidos ya se procesó parcialmente' });
      return;
    }

    const quantityByProductId = new Map<string, number>();
    for (const order of normalizedOrders) {
      for (const item of order.items) {
        if (
          !item ||
          typeof item.productId !== 'string' ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0
        ) {
          res.status(400).json({ error: 'Los productos del pedido son inválidos' });
          return;
        }
        quantityByProductId.set(
          item.productId,
          (quantityByProductId.get(item.productId) || 0) + item.quantity
        );
      }
    }

    const now = Date.now();
    for (const order of normalizedOrders) {
      const expectedSubtotal = order.items.reduce(
        (sum, item) => sum + item.subtotal,
        0
      );
      const expectedWarrantyFee = Math.round(
        order.items.reduce(
          (sum, item) =>
            sum +
            (item.warrantyPolicy === 'protection_fee_7_percent'
              ? item.subtotal * 0.07
              : 0),
          0
        )
      );
      if (!Number.isFinite(order.subtotal) || Math.abs(order.subtotal - expectedSubtotal) > 0.01) {
        res.status(400).json({ error: 'El subtotal del pedido no coincide con sus productos.' });
        return;
      }
      if (order.items.some((item) => item.warrantyPolicy) && !order.warrantyConsentAcceptedAt) {
        res.status(400).json({ error: 'Falta la aceptación de las condiciones de garantía.' });
        return;
      }
      if ((order.warrantyFee || 0) !== expectedWarrantyFee) {
        res.status(400).json({ error: 'El cargo de protección no coincide con la garantía seleccionada.' });
        return;
      }
      if (
        order.deliveryMethod === 'retiro' &&
        order.deliveryCost !== 0
      ) {
        res.status(400).json({ error: 'El retiro en finca no puede incluir un cargo de flete.' });
        return;
      }
      if (
        order.deliveryMethod === 'domicilio' &&
        (!Number.isFinite(order.deliveryDistanceKm) ||
          (order.freightRatePerKm !== undefined && order.freightRatePerKm !== 75) ||
          order.deliveryCost !== Math.round((order.deliveryDistanceKm || 0) * 75))
      ) {
        res.status(400).json({ error: 'El flete debe calcularse a RD$75 por kilómetro.' });
        return;
      }
      if (
        order.paymentMethod === 'contra_entrega' &&
        (order.deliveryMethod !== 'domicilio' ||
          order.items.some((item) => {
            const product = state.customProducts.find((entry) => entry.id === item.productId);
            return product && product.producerHasFreight !== true;
          }))
      ) {
        res.status(400).json({ error: 'El pago contra entrega requiere una finca con flete a domicilio.' });
        return;
      }
      const expectedTotal =
        expectedSubtotal + order.deliveryCost + expectedWarrantyFee;
      if (!Number.isFinite(order.total) || Math.abs(order.total - expectedTotal) > 0.01) {
        res.status(400).json({ error: 'El total del pedido no coincide con sus cargos.' });
        return;
      }
    }

    for (const [productId, quantity] of quantityByProductId) {
      const current = state.stockByProductId[productId];
      if (current && quantity > current.stock) {
        res.status(409).json({ error: 'Existencias insuficientes para completar el pedido' });
        return;
      }
    }

    state.orders = [...normalizedOrders, ...state.orders];
    for (const order of normalizedOrders) {
      state.orderStatusById[order.id] = order.status;
      if (order.tracking) {
        state.trackingByOrderId[order.id] = order.tracking;
      }
    }
    for (const [productId, quantity] of quantityByProductId) {
      const current = state.stockByProductId[productId];
      if (!current) continue;
      state.stockByProductId[productId] = {
        ...current,
        stock: Math.max(0, current.stock - quantity),
        updatedAt: now,
      };
    }
    broadcast({
      type: 'products:stock_sync',
      stockByProductId: state.stockByProductId,
    });
    persistState();
    for (const { order, producerId } of ordersWithProducer) {
      sendOrderToProducer(producerId, order);
    }
    res.status(201).json({
      ok: true,
      stockByProductId: state.stockByProductId,
    });
  });

  app.patch('/api/orders/:orderId', (req, res) => {
    const { orderId } = req.params;
    const existing = state.orders.find((order) => order.id === orderId);
    if (!existing) {
      res.status(404).json({ error: 'Pedido no encontrado' });
      return;
    }

    const body = req.body as Partial<Order>;
    const validStatuses: OrderStatus[] = [
      'nuevo',
      'preparacion',
      'enviado',
      'completado',
      'cancelado',
    ];
    if (body.status && !validStatuses.includes(body.status)) {
      res.status(400).json({ error: 'Estado de pedido inválido' });
      return;
    }
    if (body.items && !Array.isArray(body.items)) {
      res.status(400).json({ error: 'Productos del pedido inválidos' });
      return;
    }

    const updatedOrder: Order = {
      ...existing,
      ...(body.status ? { status: body.status } : {}),
      ...(typeof body.estimatedDelivery === 'string'
        ? { estimatedDelivery: body.estimatedDelivery }
        : {}),
      ...(body.items ? { items: body.items } : {}),
      ...(typeof body.subtotal === 'number' ? { subtotal: body.subtotal } : {}),
      ...(typeof body.total === 'number' ? { total: body.total } : {}),
    };
    state.orders = state.orders.map((order) =>
      order.id === orderId ? updatedOrder : order
    );
    if (body.status) {
      state.orderStatusById[orderId] = body.status;
    }
    persistState();
    const producerId = updatedOrder.producerId || updatedOrder.tracking?.producerId;
    if (producerId) {
      sendOrderToProducer(producerId, updatedOrder, 'orders:updated');
    }
    res.json({ ok: true, order: updatedOrder });
  });

  app.patch('/api/orders/:orderId/tracking', (req, res) => {
    const { orderId } = req.params;
    const body = req.body as { tracking?: OrderTracking; status?: OrderStatus };
    if (!body.tracking) {
      res.status(400).json({ error: 'Datos de seguimiento inválidos' });
      return;
    }
    const result = updateOrderTracking(orderId, body.tracking, body.status);
    if (result.error) {
      res.status(result.error === 'Pedido no encontrado' ? 404 : 409).json({ error: result.error });
      return;
    }
    res.json({ tracking: result.tracking, status: result.status });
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
