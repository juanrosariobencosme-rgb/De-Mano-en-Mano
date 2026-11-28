/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { InvoiceModal } from './components/InvoiceModal';
import { ProducerProfileModal } from './components/ProducerProfileModal';
import { ToastContainer } from './components/ToastContainer';
import {
  SEED_CHAT_THREADS,
  SEED_ORDERS,
  SEED_PRODUCERS,
  SEED_PRODUCTS,
} from './data/seedData';
import {
  AppView,
  CartItem,
  ChatMessage,
  ChatThread,
  Order,
  OrderStatus,
  OrderTracking,
  Producer,
  Product,
  ProductCategory,
  ProductReview,
  ToastNotification,
  UserSession,
} from './types';
import { apiUrl, wsUrl } from './utils/api';
import { LoginView, RegisterView } from './views/AuthView';
import { BuyerHomeView } from './views/BuyerHomeView';
import { CartView } from './views/CartView';
import { ChatView } from './views/ChatView';
import { CheckoutView } from './views/CheckoutView';
import { ExploreCatalogView } from './views/ExploreCatalogView';
import {
  BuyerOrdersView,
  FavoritesView,
  ProfileView,
} from './views/FavoritesAndOrdersView';
import { OrderSuccessView } from './views/OrderSuccessView';
import { OrderTrackingView } from './views/OrderTrackingView';
import { ProducerAnalyticsView } from './views/ProducerAnalyticsView';
import { ProducerDashboardView } from './views/ProducerDashboardView';
import { ProducerInventoryView } from './views/ProducerInventoryView';
import { ProducerOrdersView } from './views/ProducerOrdersView';
import { ProducerPublishView } from './views/ProducerPublishView';
import { ProductDetailView } from './views/ProductDetailView';
import { ClaimsView, ClaimItem } from './views/ClaimsView';

const STORAGE_KEY = 'mano_a_mano_state_v1';

interface PersistedState {
  products: Product[];
  orders: Order[];
  cart: CartItem[];
  favorites: string[];
  session: UserSession;
  hiddenChatIdsByUser: Record<string, string[]>;
  hiddenOrderIdsByUser: Record<string, string[]>;
}

const DEFAULT_SESSION: UserSession = {
  isAuthenticated: false,
  role: 'buyer',
  name: '',
  email: '',
  phone: '',
  location: '',
};

const DEFAULT_CART: CartItem[] = [];

const DEFAULT_FAVORITES: string[] = [];

function sanitizeSession(rawSession: UserSession): UserSession {
  if (rawSession.role === 'buyer') {
    return {
      isAuthenticated: rawSession.isAuthenticated,
      role: 'buyer',
      name: rawSession.name,
      email: rawSession.email,
      phone: rawSession.phone,
      location: rawSession.location,
    };
  }
  return {
    ...rawSession,
    hasFreight: rawSession.hasFreight ?? false,
    freightNote: rawSession.freightNote,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.orders) &&
        Array.isArray(parsed.cart) &&
        Array.isArray(parsed.favorites) &&
        parsed.session
      ) {
        const existingIds = new Set(parsed.products.map((p) => p.id));
        const seedCategories = new Map(SEED_PRODUCTS.map((product) => [product.id, product.category]));
        const seafoodSubcategories = new Set([
          'Pescados',
          'Camarones',
          'Langostas',
          'Cangrejos',
          'Calamares',
          'Moluscos',
        ]);
        const mergedProducts = [
          ...parsed.products.map((product) => ({
            ...product,
            category:
              seedCategories.get(product.id) ||
              (seafoodSubcategories.has(product.category)
                ? 'Mariscos'
                : product.category),
          })),
          ...SEED_PRODUCTS.filter((p) => !existingIds.has(p.id)),
        ];
        const existingOrderIds = new Set(parsed.orders.map((order) => order.id));
        const mergedOrders = [
          ...parsed.orders,
          ...SEED_ORDERS.filter((order) => !existingOrderIds.has(order.id)),
        ];

        return {
          products: mergedProducts.length > 0 ? mergedProducts : SEED_PRODUCTS,
          orders: mergedOrders,
          cart: parsed.cart,
          favorites: parsed.favorites,
          session: sanitizeSession({
            ...DEFAULT_SESSION,
            ...parsed.session,
          }),
          hiddenChatIdsByUser:
            parsed.hiddenChatIdsByUser &&
            typeof parsed.hiddenChatIdsByUser === 'object'
              ? parsed.hiddenChatIdsByUser
              : {},
          hiddenOrderIdsByUser:
            parsed.hiddenOrderIdsByUser &&
            typeof parsed.hiddenOrderIdsByUser === 'object'
              ? parsed.hiddenOrderIdsByUser
              : {},
        };
      }
    }
  } catch {
    // Fallback
  }
  return {
    products: SEED_PRODUCTS,
    orders: SEED_ORDERS,
    cart: DEFAULT_CART,
    favorites: DEFAULT_FAVORITES,
    session: DEFAULT_SESSION,
    hiddenChatIdsByUser: {},
    hiddenOrderIdsByUser: {},
  };
}

export default function App() {
  const [initial] = useState<PersistedState>(() => loadInitialState());
  const [products, setProducts] = useState<Product[]>(initial.products);
  const [orders, setOrders] = useState<Order[]>(initial.orders);
  const [cart, setCart] = useState<CartItem[]>(initial.cart);
  const [favorites, setFavorites] = useState<string[]>(initial.favorites);
  const [session, setSession] = useState<UserSession>(initial.session);
  const [hiddenChatIdsByUser, setHiddenChatIdsByUser] = useState<
    Record<string, string[]>
  >(initial.hiddenChatIdsByUser);
  const [hiddenOrderIdsByUser, setHiddenOrderIdsByUser] = useState<
    Record<string, string[]>
  >(initial.hiddenOrderIdsByUser);

  const [threads, setThreads] = useState<ChatThread[]>(SEED_CHAT_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string>('');

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
  const [claims, setClaims] = useState<ClaimItem[]>([]);

  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (!initial.session.isAuthenticated) return 'login';
    const params = new URLSearchParams(window.location.search);
    const paramView = params.get('view') as AppView | null;
    if (params.get('product')) return 'product-detail';
    if (paramView && ['explore', 'buyer-orders', 'chat', 'cart', 'profile', 'claims'].includes(paramView)) {
      return paramView;
    }
    return initial.session.role === 'producer' ? 'producer-dashboard' : 'home';
  });
  const [viewHistory, setViewHistory] = useState<AppView[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('product') || 'platanos-verdes';
  });
  const [exploreCategory, setExploreCategory] = useState<ProductCategory | 'Todos'>('Todos');
  const [exploreSearch, setExploreSearch] = useState<string>('');
  const [lastOrder, setLastOrder] = useState<Order>(initial.orders[0] || SEED_ORDERS[0]);
  const [activeProducerModal, setActiveProducerModal] = useState<Producer | null>(null);
  const [invoiceModalOrder, setInvoiceModalOrder] = useState<Order | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const chatIdentityKey = `${session.role}:${(session.email || session.name).toLowerCase()}`;
  const hiddenChatIds = hiddenChatIdsByUser[chatIdentityKey] || [];
  const visibleThreads = threads.filter((thread) => !hiddenChatIds.includes(thread.id));
  const hiddenOrderIds = hiddenOrderIdsByUser[chatIdentityKey] || [];
  const buyerVisibleOrders = orders.filter((order) => !hiddenOrderIds.includes(order.id));

  useEffect(() => {
    try {
      const payload: PersistedState = {
        products,
        orders,
        cart,
        favorites,
        session,
        hiddenChatIdsByUser,
        hiddenOrderIdsByUser,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [products, orders, cart, favorites, session, hiddenChatIdsByUser, hiddenOrderIdsByUser]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!mapsApiKey) {
      fetch(apiUrl('/api/config'))
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { mapsApiKey?: string } | null) => {
          if (data?.mapsApiKey) {
            setMapsApiKey(data.mapsApiKey);
          }
        })
        .catch(() => {
          // Ignore config fetch failure
        });
    }
  }, [mapsApiKey]);

  const applyServerStock = useCallback(
    (
      stockByProductId?: Record<
        string,
        { stock: number; maxStock: number; paused?: boolean }
      >,
      customProducts?: Product[],
      reviewsByProductId?: Record<string, ProductReview[]>
    ) => {
      if (
        !stockByProductId &&
        !Array.isArray(customProducts) &&
        !reviewsByProductId
      ) {
        return;
      }

      setProducts((prev) => {
        const nextList = [...prev];
        if (Array.isArray(customProducts)) {
          for (const cp of customProducts) {
            if (!nextList.some((p) => p.id === cp.id)) {
              nextList.unshift(cp);
            }
          }
        }
        return nextList.map((p) => {
          const entry = stockByProductId?.[p.id];
          const extraReviews = reviewsByProductId?.[p.id];
          let mergedReviews = p.reviews;
          let nextRating = p.rating;
          let nextReviewCount = p.reviewCount;

          if (Array.isArray(extraReviews) && extraReviews.length > 0) {
            const existingIds = new Set(p.reviews.map((r) => r.id));
            const newOnes = extraReviews.filter((r) => !existingIds.has(r.id));
            if (newOnes.length > 0) {
              mergedReviews = [...newOnes, ...p.reviews];
              nextReviewCount = p.reviewCount + newOnes.length;
              const sumAll =
                p.rating * p.reviewCount +
                newOnes.reduce((acc, r) => acc + r.rating, 0);
              nextRating = Number((sumAll / Math.max(1, nextReviewCount)).toFixed(1));
            }
          }

          return {
            ...p,
            stock: entry ? Math.max(0, entry.stock) : p.stock,
            maxStock: entry
              ? Math.max(p.maxStock, entry.maxStock || entry.stock)
              : p.maxStock,
            paused: entry ? entry.paused ?? p.paused : p.paused,
            reviews: mergedReviews,
            rating: nextRating,
            reviewCount: nextReviewCount,
          };
        });
      });

      if (stockByProductId) {
        setCart((prevCart) =>
          prevCart
            .map((item) => {
              const entry = stockByProductId[item.productId];
              if (!entry) return item;
              if (entry.stock <= 0) return null;
              return {
                ...item,
                quantity: Math.min(item.quantity, entry.stock),
              };
            })
            .filter((it): it is CartItem => it !== null)
        );
      }
    },
    []
  );

  // Sync stock from server on mount & naturally every 30 seconds
  useEffect(() => {
    const syncStock = () => {
      fetch(apiUrl('/api/products'))
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            data: {
              stockByProductId?: Record<
                string,
                { stock: number; maxStock: number; paused?: boolean }
              >;
              customProducts?: Product[];
              reviewsByProductId?: Record<string, ProductReview[]>;
            } | null
          ) => {
            if (data) {
              applyServerStock(
                data.stockByProductId,
                data.customProducts,
                data.reviewsByProductId
              );
            }
          }
        )
        .catch(() => {
          // Ignore transient network errors
        });
    };

    syncStock();
    const timer = window.setInterval(syncStock, 30000);
    return () => window.clearInterval(timer);
  }, [applyServerStock]);

  // Real-time WebSocket connection for multi-user chat, stock & live tracking
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (closed) return;
      const socket = new WebSocket(wsUrl());
      wsRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(String(event.data)) as {
            type?: string;
            threads?: ChatThread[];
            thread?: ChatThread;
            threadId?: string;
            message?: ChatMessage;
            trackingByOrderId?: Record<string, OrderTracking>;
            orderStatusById?: Record<string, OrderStatus>;
            orderId?: string;
            tracking?: OrderTracking;
            status?: OrderStatus;
            stockByProductId?: Record<
              string,
              { stock: number; maxStock: number; paused?: boolean }
            >;
            customProducts?: Product[];
            reviewsByProductId?: Record<string, ProductReview[]>;
            productId?: string;
            review?: ProductReview;
          };

          if (payload.type === 'sync:init') {
            if (Array.isArray(payload.threads) && payload.threads.length > 0) {
              setThreads(payload.threads);
            }
            if (payload.trackingByOrderId || payload.orderStatusById) {
              setOrders((prev) =>
                prev.map((o) => ({
                  ...o,
                  status: payload.orderStatusById?.[o.id] || o.status,
                  tracking: payload.trackingByOrderId?.[o.id] || o.tracking,
                }))
              );
            }
            if (
              payload.stockByProductId ||
              payload.customProducts ||
              payload.reviewsByProductId
            ) {
              applyServerStock(
                payload.stockByProductId,
                payload.customProducts,
                payload.reviewsByProductId
              );
            }
          } else if (payload.type === 'products:stock_sync') {
            applyServerStock(payload.stockByProductId, payload.customProducts);
          } else if (
            payload.type === 'products:review_added' &&
            payload.productId &&
            payload.review
          ) {
            applyServerStock(undefined, undefined, {
              [payload.productId]: [payload.review],
            });
          } else if (payload.type === 'chat:thread_created' && payload.thread) {
            setThreads((prev) =>
              prev.some((t) => t.id === payload.thread!.id)
                ? prev
                : [payload.thread!, ...prev]
            );
          } else if (
            payload.type === 'chat:message' &&
            payload.threadId &&
            payload.message
          ) {
            const incomingMsg = payload.message;
            setThreads((prev) =>
              prev.map((t) => {
                if (t.id !== payload.threadId) return t;
                if (t.messages.some((m) => m.id === incomingMsg.id)) return t;
                return {
                  ...t,
                  messages: [...t.messages, incomingMsg],
                };
              })
            );
          } else if (payload.type === 'tracking:updated' && payload.orderId) {
            setOrders((prev) =>
              prev.map((o) =>
                o.id === payload.orderId
                  ? {
                      ...o,
                      status: payload.status || o.status,
                      tracking: payload.tracking || o.tracking,
                    }
                  : o
              )
            );
          }
        } catch {
          // Ignore malformed WS events
        }
      };

      socket.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastNotification['type'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((view: AppView) => {
    setCurrentView((prev) => {
      if (prev !== view) {
        setViewHistory((h) => [...h.slice(-8), prev]);
      }
      return view;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = useCallback(() => {
    setViewHistory((prev) => {
      if (prev.length === 0) {
        setCurrentView(
          session.role === 'producer' ? 'producer-dashboard' : 'home'
        );
        return [];
      }
      const previousView = prev[prev.length - 1];
      setCurrentView(previousView);
      return prev.slice(0, -1);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [session.role]);

  const handleToggleFavorite = useCallback(
    (productId: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(productId);
        if (exists) {
          showToast('Eliminado de favoritos', 'info');
          return prev.filter((id) => id !== productId);
        }
        showToast('Guardado en favoritos', 'success');
        return [...prev, productId];
      });
    },
    [showToast]
  );

  const handleAddToCart = useCallback(
    (productId: string, qty = 1) => {
      const product = products.find((p) => p.id === productId);
      if (!product || product.stock === 0) {
        showToast('Este producto no tiene stock disponible', 'warning');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.productId === productId);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + qty);
          return prev.map((item) =>
            item.productId === productId ? { ...item, quantity: nextQty } : item
          );
        }
        return [...prev, { productId, quantity: Math.min(product.stock, qty) }];
      });
      showToast(`${product.name} agregado al carrito`);
    },
    [products, showToast]
  );

  const handleUpdateCartQty = useCallback(
    (productId: string, delta: number) => {
      const product = products.find((p) => p.id === productId);
      const maxStock = product ? product.stock : 99;
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId
            ? {
                ...item,
                quantity: Math.min(maxStock, Math.max(1, item.quantity + delta)),
              }
            : item
        )
      );
    },
    [products]
  );

  const handleRemoveCartItem = useCallback(
    (productId: string) => {
      setCart((prev) => prev.filter((item) => item.productId !== productId));
      showToast('Producto retirado del carrito', 'info');
    },
    [showToast]
  );

  const handleClearCart = useCallback(() => {
    setCart([]);
    showToast('Carrito vaciado', 'info');
  }, [showToast]);

  const handleSelectProduct = useCallback(
    (productId: string) => {
      setSelectedProductId(productId);
      navigate('product-detail');
    },
    [navigate]
  );

  const handleNavigateExplore = useCallback(
    (category: ProductCategory | 'Todos' = 'Todos', search = '') => {
      setExploreCategory(category);
      setExploreSearch(search);
      navigate('explore');
    },
    [navigate]
  );

  const handlePlaceOrder = useCallback(
    (newOrder: Order) => {
      setOrders((prev) => [newOrder, ...prev]);
      setProducts((prev) =>
        prev.map((p) => {
          const ordered = newOrder.items.find((it) => it.productId === p.id);
          if (!ordered) return p;
          return { ...p, stock: Math.max(0, p.stock - ordered.quantity) };
        })
      );
      setCart([]);
      setLastOrder(newOrder);
      setTrackingOrderId(newOrder.id);

      fetch(apiUrl('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder),
      }).catch(() => {
        // Ignore network warning in standalone preview
      });

      navigate('order-success');
      showToast(`Pedido #${newOrder.id} confirmado con éxito`);
    },
    [navigate, showToast]
  );

  const handleDeleteOrder = useCallback(
    (orderId: string) => {
      const order = orders.find((item) => item.id === orderId);
      if (!order || order.status !== 'completado') return;
      setHiddenOrderIdsByUser((prev) => {
        const hidden = prev[chatIdentityKey] || [];
        return hidden.includes(orderId)
          ? prev
          : { ...prev, [chatIdentityKey]: [...hidden, orderId] };
      });
      showToast(`Pedido #${orderId} eliminado de tu historial`, 'info');
    },
    [chatIdentityKey, orders, showToast]
  );

  const handleAuthenticate = useCallback(
    (newSession: UserSession) => {
      const cleanSession = sanitizeSession(newSession);
      setSession(cleanSession);
      navigate(
        cleanSession.role === 'producer' ? 'producer-dashboard' : 'home'
      );
      showToast(`¡Bienvenido, ${cleanSession.name}!`);
    },
    [navigate, showToast]
  );

  const handleUpdateStock = useCallback(
    (productId: string, newStock: number) => {
      const normalized = Math.max(0, Math.round(newStock));
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                stock: normalized,
                maxStock: Math.max(p.maxStock, normalized),
                paused: normalized > 0 ? false : p.paused,
              }
            : p
        )
      );
      fetch(apiUrl(`/api/products/${productId}/stock`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: normalized }),
      }).catch(() => {
        // Ignore network warning
      });
      showToast('Stock actualizado correctamente');
    },
    [showToast]
  );

  const handleUpdatePrice = useCallback(
    (productId: string, newPrice: number) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, price: newPrice } : p))
      );
      showToast('Precio actualizado correctamente');
    },
    [showToast]
  );

  const handleTogglePause = useCallback(
    (productId: string) => {
      let nextPaused = false;
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          nextPaused = !p.paused;
          return { ...p, paused: nextPaused };
        })
      );
      fetch(apiUrl(`/api/products/${productId}/stock`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paused: nextPaused }),
      }).catch(() => {
        // Ignore network warning
      });
      showToast('Estado de publicación actualizado', 'info');
    },
    [showToast]
  );

  const handlePublishProduct = useCallback(
    (newProduct: Product) => {
      setProducts((prev) => [newProduct, ...prev]);
      fetch(apiUrl('/api/products'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProduct),
      }).catch(() => {
        // Ignore network warning
      });
      navigate('producer-inventory');
      showToast(`"${newProduct.name}" publicado en el mercado`);
    },
    [navigate, showToast]
  );

  const handleAddReview = useCallback(
    (productId: string, reviewInput: { rating: number; comment: string }) => {
      const review: ProductReview = {
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author: session.name || 'Comprador verificado',
        dateLabel: 'Hoy',
        rating: reviewInput.rating,
        comment: reviewInput.comment,
      };
      applyServerStock(undefined, undefined, { [productId]: [review] });
      fetch(apiUrl(`/api/products/${productId}/reviews`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(review),
      }).catch(() => {
        // Ignore network warning
      });
      showToast('¡Gracias! Tu reseña ha sido publicada');
    },
    [applyServerStock, session.name, showToast]
  );

  const handleReorder = useCallback(
    (order: Order) => {
      let addedCount = 0;
      setCart((prev) => {
        let next = [...prev];
        for (const item of order.items) {
          const prod = products.find((p) => p.id === item.productId);
          if (!prod || prod.paused || prod.stock <= 0) continue;
          addedCount += 1;
          const existing = next.find((c) => c.productId === prod.id);
          if (existing) {
            next = next.map((c) =>
              c.productId === prod.id
                ? { ...c, quantity: Math.min(prod.stock, c.quantity + item.quantity) }
                : c
            );
          } else {
            next.push({
              productId: prod.id,
              quantity: Math.min(prod.stock, item.quantity),
            });
          }
        }
        return next;
      });
      if (addedCount > 0) {
        navigate('cart');
        showToast(`Productos del pedido #${order.id} agregados al carrito`);
      } else {
        showToast('Estos productos no tienen stock disponible ahora', 'warning');
      }
    },
    [navigate, products, showToast]
  );

  const handleSubmittedClaim = useCallback(
    (claimInput: Omit<ClaimItem, 'id' | 'createdAt' | 'status'>) => {
      const newClaim: ClaimItem = {
        ...claimInput,
        id: String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: 'Hace un momento',
        status: 'pendiente',
      };
      setClaims((prev) => [newClaim, ...prev]);
      showToast('Reclamación registrada con éxito. Te contactaremos pronto.');
    },
    [showToast]
  );

  const handleLogout = useCallback(() => {
    setSession((prev) => ({ ...prev, isAuthenticated: false }));
    setViewHistory([]);
    setCurrentView('login');
    showToast('Sesión cerrada', 'info');
  }, [showToast]);

  const handleAdvanceOrderStatus = useCallback(
    (orderId: string, nextStatus: OrderStatus) => {
      let updatedTracking: OrderTracking | undefined;
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          if (o.tracking) {
            const nextProg =
              nextStatus === 'preparacion'
                ? Math.max(o.tracking.progressPercent, 35)
                : nextStatus === 'enviado'
                ? Math.max(o.tracking.progressPercent, 65)
                : 100;
            updatedTracking = {
              ...o.tracking,
              progressPercent: nextProg,
              etaMinutes: nextStatus === 'completado' ? 0 : Math.max(5, Math.round(o.tracking.etaMinutes * 0.7)),
              currentCheckpoint:
                nextStatus === 'preparacion'
                  ? 'Preparando cosecha fresca en finca'
                  : nextStatus === 'enviado'
                  ? 'Flete en ruta hacia tu dirección'
                  : 'Entregado en destino',
              updatedAt: 'Ahora mismo',
            };
          }
          return {
            ...o,
            status: nextStatus,
            tracking: updatedTracking || o.tracking,
          };
        })
      );

      if (wsRef.current?.readyState === WebSocket.OPEN && updatedTracking) {
        wsRef.current.send(
          JSON.stringify({
            type: 'tracking:update',
            orderId,
            tracking: updatedTracking,
            status: nextStatus,
          })
        );
      }

      const label =
        nextStatus === 'preparacion'
          ? 'En preparación'
          : nextStatus === 'enviado'
          ? 'Enviado'
          : 'Completado';
      showToast(`Pedido #${orderId} actualizado a: ${label}`);
    },
    [showToast]
  );

  const handleUpdateTracking = useCallback(
    (orderId: string, tracking: OrderTracking, nextStatus?: OrderStatus) => {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus || o.status,
                tracking,
                estimatedDelivery:
                  tracking.etaMinutes === 0
                    ? 'Entregado en destino'
                    : `En ruta · Llega en ${tracking.etaMinutes} min`,
              }
            : o
        )
      );

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'tracking:update',
            orderId,
            tracking,
            status: nextStatus,
          })
        );
      } else {
        fetch(apiUrl(`/api/orders/${orderId}/tracking`), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tracking, status: nextStatus }),
        }).catch(() => {
          // Ignore network warning
        });
      }
    },
    []
  );

  const handleSelectThread = useCallback(
    (threadId: string) => {
      setHiddenChatIdsByUser((prev) => {
        const hidden = prev[chatIdentityKey] || [];
        return hidden.includes(threadId)
          ? {
              ...prev,
              [chatIdentityKey]: hidden.filter((id) => id !== threadId),
            }
          : prev;
      });
      setActiveThreadId(threadId);
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
      );
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'chat:read', threadId }));
      }
    },
    [chatIdentityKey]
  );

  const handleDeleteChat = useCallback(
    (threadId: string) => {
      setHiddenChatIdsByUser((prev) => {
        const hidden = prev[chatIdentityKey] || [];
        return hidden.includes(threadId)
          ? prev
          : { ...prev, [chatIdentityKey]: [...hidden, threadId] };
      });
      setActiveThreadId((current) => (current === threadId ? null : current));
      showToast('Conversación eliminada de tus chats', 'info');
    },
    [chatIdentityKey, showToast]
  );

  const openChatThread = useCallback(
    async (params: {
      producerId: string;
      producerName?: string;
      farmName?: string;
      productId?: string;
      productName?: string;
      orderId?: string;
      buyerName?: string;
      buyerLocation?: string;
    }) => {
      const producer =
        SEED_PRODUCERS.find((p) => p.id === params.producerId) || SEED_PRODUCERS[0];

      try {
        const res = await fetch(apiUrl('/api/chats/open'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            producerId: producer.id,
            producerName: params.producerName || producer.name,
            farmName: params.farmName || producer.farmName,
            buyerName: params.buyerName || session.name,
            buyerEmail: session.email,
            buyerLocation: params.buyerLocation || session.location,
            productId: params.productId,
            productName: params.productName,
            orderId: params.orderId,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { thread?: ChatThread };
          if (data.thread) {
            setThreads((prev) => {
              const exists = prev.some((t) => t.id === data.thread!.id);
              return exists
                ? prev.map((t) => (t.id === data.thread!.id ? data.thread! : t))
                : [data.thread!, ...prev];
            });
            handleSelectThread(data.thread.id);
            navigate('chat');
            return;
          }
        }
      } catch {
        // Fallback locally if server unreachable
      }

      const existingLocal = threads.find((t) => t.producerId === producer.id);
      if (existingLocal) {
        handleSelectThread(existingLocal.id);
      } else {
        const fallbackThread: ChatThread = {
          id: `chat-${producer.id}`,
          producerId: producer.id,
          producerName: producer.name,
          farmName: producer.farmName,
          producerPhone: producer.phone,
          producerProvince: producer.province,
          producerAvatarUrl: producer.avatarUrl,
          producerInitials: producer.initials,
          buyerName: params.buyerName || session.name,
          buyerEmail: session.email,
          buyerLocation: params.buyerLocation || session.location,
          productId: params.productId,
          productName: params.productName,
          orderId: params.orderId,
          unreadCount: 0,
          messages: [],
        };
        setThreads((prev) => [fallbackThread, ...prev]);
        setActiveThreadId(fallbackThread.id);
      }
      navigate('chat');
    },
    [handleSelectThread, navigate, session.email, session.location, session.name, threads]
  );

  const handleSendMessage = useCallback(
    (threadId: string, text: string) => {
      const nowLabel = new Date().toLocaleTimeString('es-DO', {
        hour: 'numeric',
        minute: '2-digit',
      });
      const newMsg: ChatMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        threadId,
        senderRole: session.role,
        senderName: session.name,
        text,
        timestamp: nowLabel,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, unreadCount: 0, messages: [...t.messages, newMsg] }
            : t
        )
      );

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'chat:send',
            threadId,
            message: newMsg,
          })
        );
      } else {
        fetch(apiUrl(`/api/chats/${threadId}/messages`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newMsg),
        }).catch(() => {
          // Ignore network warning
        });
      }
    },
    [session.name, session.role]
  );

  const handleTrackOrder = useCallback(
    (orderId: string) => {
      setTrackingOrderId(orderId);
      navigate('order-tracking');
    },
    [navigate]
  );

  const handleOpenChatForOrder = useCallback(
    (order: Order) => {
      const firstItem = order.items[0];
      const matchedProduct = products.find((p) => p.id === firstItem?.productId);
      const producerId =
        order.producerId ||
        order.tracking?.producerId ||
        matchedProduct?.producerId ||
        'prod-ramon';
      openChatThread({
        producerId,
        producerName: firstItem?.producerName,
        orderId: order.id,
        productId: firstItem?.productId,
        productName: firstItem?.productName,
        buyerName: order.buyerName,
        buyerLocation: `${order.municipality}, ${order.province}`,
      });
    },
    [openChatThread, products]
  );

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) || products[0];
  const selectedProducer = SEED_PRODUCERS.find(
    (pr) => pr.id === selectedProduct.producerId
  );
  const relatedProducts = products
    .filter((p) => p.id !== selectedProduct.id && !p.paused && p.stock > 0)
    .slice(0, 4);

  const trackedOrder =
    orders.find((o) => o.id === trackingOrderId) || orders[0] || SEED_ORDERS[0];

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadMessagesCount = visibleThreads.reduce((sum, t) => sum + (t.unreadCount || 0), 0);

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="w-full bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <AppShell
        currentView={currentView}
        onNavigate={navigate}
        onBack={handleBack}
        role={session.role}
        session={session}
        cartCount={totalCartItems}
        unreadMessagesCount={unreadMessagesCount}
      >
        {currentView === 'home' && (
          <BuyerHomeView
            session={session}
            products={products}
            producers={SEED_PRODUCERS}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleSelectProduct}
            onNavigateExplore={handleNavigateExplore}
            onOpenProducer={(pr) => setActiveProducerModal(pr)}
          />
        )}

        {currentView === 'explore' && (
          <ExploreCatalogView
            key={`${exploreCategory}-${exploreSearch}`}
            products={products}
            favorites={favorites}
            initialCategory={exploreCategory}
            initialSearch={exploreSearch}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {currentView === 'product-detail' && (
          <ProductDetailView
            product={selectedProduct}
            producer={selectedProducer}
            relatedProducts={relatedProducts}
            isFavorite={favorites.includes(selectedProduct.id)}
            onBack={handleBack}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleSelectProduct}
            onOpenProducer={(pr) => setActiveProducerModal(pr)}
              onOpenChat={(pr, prod) =>
                openChatThread({
                  producerId: pr.id,
                  producerName: pr.name,
                  farmName: pr.farmName,
                  productId: prod.id,
                  productName: prod.name,
                })
              }
              onAddReview={handleAddReview}
              onShare={(msg) => showToast(msg, 'info')}
            />
          )}

        {currentView === 'cart' && (
          <CartView
            cart={cart}
            products={products}
            onUpdateQty={handleUpdateCartQty}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={handleClearCart}
            onCheckout={() => navigate('checkout')}
            onExplore={() => navigate('explore')}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {currentView === 'checkout' && (
          <CheckoutView
            cart={cart}
            products={products}
            session={session}
            onBackToCart={() => navigate('cart')}
            onPlaceOrder={handlePlaceOrder}
          />
        )}

        {currentView === 'order-success' && (
          <OrderSuccessView
            order={lastOrder}
            onTrackOrder={handleTrackOrder}
            onViewOrders={() => navigate('buyer-orders')}
            onContinueShopping={() => navigate('explore')}
            onViewInvoice={(ord) => setInvoiceModalOrder(ord)}
          />
        )}

        {currentView === 'order-tracking' && (
          <OrderTrackingView
            order={trackedOrder}
            mapsApiKey={mapsApiKey}
            onBack={handleBack}
            onOpenChat={handleOpenChatForOrder}
            onUpdateTracking={handleUpdateTracking}
          />
        )}

        {currentView === 'chat' && (
          <ChatView
            session={session}
            threads={visibleThreads}
            activeThreadId={activeThreadId}
            orders={orders}
            onSelectThread={handleSelectThread}
            onSendMessage={handleSendMessage}
            onDeleteThread={handleDeleteChat}
            onTrackOrder={handleTrackOrder}
          />
        )}

        {currentView === 'favorites' && (
          <FavoritesView
            products={products}
            favorites={favorites}
            onToggleFavorite={handleToggleFavorite}
            onAddToCart={handleAddToCart}
            onSelectProduct={handleSelectProduct}
            onExplore={() => navigate('explore')}
          />
        )}

        {currentView === 'buyer-orders' && (
          <BuyerOrdersView
            orders={buyerVisibleOrders}
            onExplore={() => navigate('explore')}
            onTrackOrder={handleTrackOrder}
            onChatOrder={handleOpenChatForOrder}
            onReorder={handleReorder}
            onDeleteOrder={handleDeleteOrder}
            onViewInvoice={(ord) => setInvoiceModalOrder(ord)}
          />
        )}

        {currentView === 'claims' && (
          <ClaimsView
            session={session}
            orders={orders}
            claims={claims}
            onSubmitClaim={handleSubmittedClaim}
          />
        )}

        {currentView === 'profile' && (
          <ProfileView
            session={session}
            products={products}
            orders={session.role === 'buyer' ? buyerVisibleOrders : orders}
            favoritesCount={favorites.length}
            unreadMessagesCount={unreadMessagesCount}
            onNavigate={navigate}
            onSelectProduct={handleSelectProduct}
            onUpdateProfile={(updates) => {
              setSession((prev) => sanitizeSession({ ...prev, ...updates }));
              showToast('Datos del perfil actualizados correctamente');
            }}
            onLogout={handleLogout}
          />
        )}

        {currentView === 'login' && (
          <LoginView
            onAuthenticate={handleAuthenticate}
            onGoToRegister={() => navigate('register')}
          />
        )}

        {currentView === 'register' && (
          <RegisterView
            onAuthenticate={handleAuthenticate}
            onGoToLogin={() => navigate('login')}
          />
        )}

        {currentView === 'producer-dashboard' && (
          <ProducerDashboardView
            session={session}
            products={products}
            orders={orders}
            onNavigate={navigate}
            onRestockProduct={(id) => {
              handleUpdateStock(id, 60);
            }}
          />
        )}

        {currentView === 'producer-inventory' && (
          <ProducerInventoryView
            products={products}
            onUpdateStock={handleUpdateStock}
            onUpdatePrice={handleUpdatePrice}
            onTogglePause={handleTogglePause}
            onGoToPublish={() => navigate('producer-publish')}
          />
        )}

        {currentView === 'producer-publish' && (
          <ProducerPublishView
            session={session}
            onCancel={handleBack}
            onPublishProduct={handlePublishProduct}
            onSaveDraft={(msg) => showToast(msg, 'info')}
          />
        )}

        {currentView === 'producer-orders' && (
          <ProducerOrdersView
            orders={orders}
            onAdvanceOrderStatus={handleAdvanceOrderStatus}
            onChatWithBuyer={handleOpenChatForOrder}
            onTrackOrder={handleTrackOrder}
            onViewInvoice={(ord) => setInvoiceModalOrder(ord)}
          />
        )}

        {currentView === 'producer-analytics' && (
          <ProducerAnalyticsView
            products={products}
            orders={orders}
            onExportSuccess={(msg) => showToast(msg, 'success')}
          />
        )}
      </AppShell>

      <ProducerProfileModal
        producer={activeProducerModal}
        products={products}
        onClose={() => setActiveProducerModal(null)}
        onSelectProduct={handleSelectProduct}
        onStartChat={(pr) =>
          openChatThread({
            producerId: pr.id,
            producerName: pr.name,
            farmName: pr.farmName,
          })
        }
      />

      <InvoiceModal
        order={invoiceModalOrder}
        onClose={() => setInvoiceModalOrder(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
