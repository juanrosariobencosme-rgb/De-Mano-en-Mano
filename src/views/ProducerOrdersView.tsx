import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { formatCurrencyCompact } from '../utils/format';

interface ProducerOrdersViewProps {
  orders: Order[];
  onAdvanceOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onChatWithBuyer: (order: Order) => void;
  onTrackOrder: (orderId: string) => void;
  onViewInvoice?: (order: Order) => void;
}

const TABS: { id: OrderStatus; label: string }[] = [
  { id: 'nuevo', label: 'Nuevos' },
  { id: 'preparacion', label: 'En preparación' },
  { id: 'enviado', label: 'Enviados' },
  { id: 'completado', label: 'Completados' },
];

export const ProducerOrdersView: React.FC<ProducerOrdersViewProps> = ({
  orders,
  onAdvanceOrderStatus,
  onChatWithBuyer,
  onTrackOrder,
  onViewInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<OrderStatus>('nuevo');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const counts = useMemo(() => {
    return {
      nuevo: orders.filter((o) => o.status === 'nuevo').length,
      preparacion: orders.filter((o) => o.status === 'preparacion').length,
      enviado: orders.filter((o) => o.status === 'enviado').length,
      completado: orders.filter((o) => o.status === 'completado').length,
    };
  }, [orders]);

  const activeTotal = counts.nuevo + counts.preparacion + counts.enviado;

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === activeTab)
      .filter((o) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          o.buyerName.toLowerCase().includes(q) ||
          o.id.toLowerCase().includes(q) ||
          o.items.some((i) => i.productName.toLowerCase().includes(q))
        );
      });
  }, [orders, activeTab, search]);

  const getNextAction = (status: OrderStatus): { label: string; next: OrderStatus } | null => {
    if (status === 'nuevo') return { label: 'Aceptar pedido', next: 'preparacion' };
    if (status === 'preparacion') return { label: 'Marcar enviado', next: 'enviado' };
    if (status === 'enviado') return { label: 'Completar entrega', next: 'completado' };
    return null;
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Active Counter */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-headline font-bold text-on-surface">
            Pedidos Recibidos
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant">
            Gestiona y da seguimiento a las ventas de tu finca
          </p>
        </div>
        <span className="text-xs font-semibold text-leaf-green tabular-nums shrink-0">
          {activeTotal} pedidos activos
        </span>
      </div>

      {/* Horizontal Status Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = counts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full font-headline text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-primary text-pure-white shadow-xs'
                  : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-variant'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  isActive
                    ? tab.id === 'nuevo'
                      ? 'bg-warm-orange text-pure-white'
                      : 'bg-pure-white/20 text-pure-white'
                    : 'bg-surface-variant text-on-surface'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por comprador o # de pedido..."
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-low text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/25"
        />
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-surface-container-low rounded-2xl p-10 text-center text-sm text-on-surface-variant">
          No hay pedidos en esta etapa actualmente.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredOrders.map((order) => {
            const nextAction = getNextAction(order.status);
            return (
              <article
                key={order.id}
                className="bg-pure-white rounded-2xl p-4 md:p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-4"
              >
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-surface-container">
                  <div>
                    <span className="font-mono font-bold text-sm text-primary">
                      #{order.id}
                    </span>
                    <p className="text-xs text-on-surface-variant">
                      {order.createdAtLabel}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                      order.status === 'nuevo'
                        ? 'bg-light-green text-leaf-green'
                        : order.status === 'preparacion'
                        ? 'bg-secondary-fixed text-on-secondary-fixed'
                        : order.status === 'enviado'
                        ? 'bg-warm-orange/15 text-warm-orange'
                        : 'bg-surface-container-high text-on-surface'
                    }`}
                  >
                    {TABS.find((t) => t.id === order.status)?.label}
                  </span>
                </div>

                {/* Buyer Box */}
                <div className="flex items-center justify-between bg-surface-container-low p-3 rounded-xl gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline font-bold text-xs shrink-0">
                      {order.buyerInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-headline font-bold text-on-surface truncate">
                        {order.buyerName}
                      </p>
                      <p className="text-xs text-on-surface-variant flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-leaf-green shrink-0" />
                        <span className="truncate">{order.buyerAddress}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onChatWithBuyer(order)}
                      aria-label={`Chatear con ${order.buyerName}`}
                      className="w-9 h-9 rounded-full bg-light-green text-forest-green flex items-center justify-center hover:bg-secondary-container transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <a
                      href={`tel:${order.buyerPhone}`}
                      aria-label={`Llamar a ${order.buyerName}`}
                      className="w-9 h-9 rounded-full bg-primary text-pure-white flex items-center justify-center hover:bg-primary-container transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                {/* Items */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Productos solicitados:
                  </span>
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.id}-item-${idx}`}
                      className="flex justify-between items-center text-sm text-on-surface tabular-nums"
                    >
                      <span className="truncate pr-2">
                        {item.quantity} {item.unit} de {item.productName}
                      </span>
                      <span className="font-semibold shrink-0">
                        {formatCurrencyCompact(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Delivery & Total */}
                <div className="flex items-center justify-between pt-3 border-t border-surface-container">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                      {order.deliveryMethod === 'domicilio' ? (
                        <>
                          <Truck className="w-4 h-4 text-leaf-green" />
                          <span>Envío a domicilio</span>
                        </>
                      ) : (
                        <>
                          <Store className="w-4 h-4 text-warm-orange" />
                          <span>Retiro en finca</span>
                        </>
                      )}
                    </div>
                    {onViewInvoice && (
                      <button
                        type="button"
                        onClick={() => onViewInvoice(order)}
                        className="px-2 py-1 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        title="Ver y descargar factura oficial"
                      >
                        <FileText className="w-3.5 h-3.5 text-forest-green" />
                        <span>Factura</span>
                      </button>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="text-xs text-on-surface-variant block">Total</span>
                    <span className="text-lg font-headline font-bold text-primary">
                      {formatCurrencyCompact(order.total)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="h-10 rounded-xl bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-1 hover:bg-surface-variant transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Detalles</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTrackOrder(order.id)}
                    className="h-10 rounded-xl bg-light-green/75 text-forest-green text-xs font-semibold flex items-center justify-center gap-1 hover:bg-light-green transition-colors cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Ruta</span>
                  </button>

                  {nextAction ? (
                    <button
                      type="button"
                      onClick={() => onAdvanceOrderStatus(order.id, nextAction.next)}
                      className="h-10 rounded-xl bg-primary text-pure-white text-xs font-semibold flex items-center justify-center gap-1 hover:bg-primary-container transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{order.status === 'nuevo' ? 'Aceptar' : order.status === 'preparacion' ? 'Enviar' : 'Completar'}</span>
                    </button>
                  ) : (
                    <div className="h-10 rounded-xl bg-light-green/60 text-leaf-green text-xs font-semibold flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Listo</span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Order Details Modal / Bottom Sheet */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-pure-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="w-10 h-1.5 bg-outline-variant/50 rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-sm font-bold text-primary">
                  #{selectedOrder.id}
                </span>
                <h2 className="text-lg font-headline font-bold text-on-surface">
                  Detalle del Pedido
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-xl text-sm space-y-1">
              <p className="font-bold text-on-surface">{selectedOrder.buyerName}</p>
              <p className="text-xs text-on-surface-variant">
                Tel: {selectedOrder.buyerPhone}
              </p>
              <p className="text-xs text-on-surface-variant">
                {selectedOrder.buyerAddress} · {selectedOrder.municipality},{' '}
                {selectedOrder.province}
              </p>
              {selectedOrder.referencePoint && (
                <p className="text-xs text-leaf-green">
                  Ref: {selectedOrder.referencePoint}
                </p>
              )}
            </div>

            <div className="space-y-2 text-sm tabular-nums">
              {selectedOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.quantity} {it.unit} · {it.productName}
                  </span>
                  <span className="font-semibold">
                    {formatCurrencyCompact(it.subtotal)}
                  </span>
                </div>
              ))}
              <div className="h-px bg-surface-container my-2" />
              <div className="flex justify-between font-headline font-bold text-base text-primary">
                <span>Total</span>
                <span>{formatCurrencyCompact(selectedOrder.total)}</span>
              </div>
            </div>

            {onViewInvoice && (
              <button
                type="button"
                onClick={() => onViewInvoice(selectedOrder)}
                className="w-full h-11 rounded-xl bg-forest-green hover:bg-forest-green/90 text-pure-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
              >
                <FileText className="w-4 h-4" />
                <span>Ver y Descargar Factura Oficial</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="w-full h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-sm font-semibold cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
