import React, { useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Package,
  PlusCircle,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { DON_RAMON_IMAGE_URL, WEEKLY_SALES_DATA } from '../data/seedData';
import { AppView, Order, Product, UserSession } from '../types';
import { formatCurrencyCompact } from '../utils/format';

interface ProducerDashboardViewProps {
  session: UserSession;
  products: Product[];
  orders: Order[];
  onNavigate: (view: AppView) => void;
  onRestockProduct: (productId: string) => void;
}

export const ProducerDashboardView: React.FC<ProducerDashboardViewProps> = ({
  session,
  products,
  orders,
  onNavigate,
  onRestockProduct,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const activeProducts = products.filter((p) => !p.paused && p.stock > 0);
  const outOfStockProducts = products.filter((p) => p.stock === 0 || p.paused);
  const lowStockProduct = products.find((p) => p.stock > 0 && p.stock <= 15);
  const pendingOrders = orders.filter(
    (o) => o.status === 'nuevo' || o.status === 'preparacion'
  );
  const monthlyRevenue = 45800 + orders.reduce((acc, o) => acc + o.subtotal, 0) - 20100;

  return (
    <div className="flex flex-col gap-6">
      {/* Greeting & Verified Farm Header */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={DON_RAMON_IMAGE_URL}
            alt="Don Ramón Pérez en su finca"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-full object-cover shadow-sm shrink-0"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl md:text-2xl font-headline font-bold text-on-surface">
                {session.farmName || 'Finca Moca'}
              </h1>
              <BadgeCheck className="w-5 h-5 text-leaf-green shrink-0" />
            </div>
            <p className="text-xs md:text-sm text-on-surface-variant">
              {session.name || 'Don Ramón'} · {session.location || 'Santiago, Rep. Dominicana'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
          <span className="font-semibold text-leaf-green">Tienda verificada</span>
          <span aria-hidden="true">·</span>
          <span>{session.hasFreight ? 'Con flete propio' : 'Retiro en finca'}</span>
        </div>
      </section>

      {/* Low Stock Alert Banner */}
      {lowStockProduct && (
        <section className="bg-tertiary-fixed/70 border border-warm-orange/30 p-4 rounded-2xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-tertiary-container text-pure-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-headline font-bold text-tertiary">
                Alerta de Inventario
              </h2>
              <p className="text-xs md:text-sm text-on-tertiary-fixed-variant tabular-nums">
                {lowStockProduct.name} · Quedan {lowStockProduct.stock} {lowStockProduct.unit}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRestockProduct(lowStockProduct.id)}
            className="bg-tertiary text-pure-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
          >
            Reponer
          </button>
        </section>
      )}

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface-container-lowest p-4 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant">
              Ventas del mes
            </span>
            <div className="w-8 h-8 rounded-full bg-light-green text-leaf-green flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-headline font-bold text-on-surface tabular-nums">
              {formatCurrencyCompact(Math.max(45800, monthlyRevenue))}
            </p>
            <p className="text-xs text-leaf-green font-medium flex items-center gap-1 mt-1 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              +12% vs. mes ant.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('producer-orders')}
          className="bg-surface-container-lowest p-4 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3 text-left hover:bg-surface-container-low/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-medium text-on-surface-variant">
              Pendientes
            </span>
            <div className="w-8 h-8 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center">
              <ReceiptText className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-headline font-bold text-on-surface tabular-nums">
              {pendingOrders.length}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">
              Requieren acción
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('producer-inventory')}
          className="bg-surface-container-lowest p-4 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3 text-left hover:bg-surface-container-low/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-medium text-on-surface-variant">
              Activos
            </span>
            <div className="w-8 h-8 rounded-full bg-surface-container-high text-forest-green flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-headline font-bold text-on-surface tabular-nums">
              {activeProducts.length}
            </p>
            <p className="text-xs text-on-surface-variant mt-1">En catálogo</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('producer-inventory')}
          className="bg-surface-container-lowest p-4 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3 text-left hover:bg-surface-container-low/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-medium text-on-surface-variant">
              Agotados
            </span>
            <div className="w-8 h-8 rounded-full bg-error-container text-error flex items-center justify-center">
              <Ban className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl font-headline font-bold text-error tabular-nums">
              {outOfStockProducts.length}
            </p>
            <p className="text-xs text-on-error-container mt-1">
              Actualizar stock
            </p>
          </div>
        </button>
      </section>

      {/* Chart + Recent Orders */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Sales Bar Chart */}
        <div className="lg:col-span-7 bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-headline font-bold text-on-surface">
                Ventas Semanales
              </h2>
              <p className="text-xs text-on-surface-variant">
                Rendimiento de los últimos 7 días
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('producer-analytics')}
              className="text-xs font-semibold text-leaf-green bg-light-green px-3 py-1 rounded-lg hover:bg-secondary-container transition-colors tabular-nums cursor-pointer"
            >
              RD$ 31,500 esta semana
            </button>
          </div>

          <div className="h-44 flex items-end justify-between pt-8 px-2 gap-2.5">
            {WEEKLY_SALES_DATA.map((item) => {
              const isPeak = item.day === 'Sáb';
              const isHovered = hoveredDay === item.day;
              return (
                <button
                  key={item.day}
                  type="button"
                  onMouseEnter={() => setHoveredDay(item.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onClick={() => setHoveredDay(item.day)}
                  className="flex flex-col items-center flex-1 gap-2 h-full justify-end cursor-pointer"
                >
                  <div className="w-full flex-1 flex items-end justify-center relative">
                    <div
                      className={`w-full rounded-t-lg transition-all relative flex items-start justify-center ${
                        isPeak || isHovered ? 'bg-leaf-green' : 'bg-leaf-green/25'
                      }`}
                      style={{ height: `${item.percent}%` }}
                    >
                      {(isHovered || isPeak) && (
                        <span className="absolute -top-6 text-[10px] font-mono font-semibold bg-forest-green text-pure-white px-1.5 py-0.5 rounded whitespace-nowrap tabular-nums">
                          {(item.amount / 1000).toFixed(1)}k
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xs ${
                      isPeak ? 'font-bold text-on-surface' : 'text-on-surface-variant'
                    }`}
                  >
                    {item.day}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="lg:col-span-5 bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-headline font-bold text-on-surface">
                Pedidos Recientes
              </h2>
              <p className="text-xs text-on-surface-variant">
                Gestiona los pedidos de tus compradores
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('producer-orders')}
              className="text-leaf-green text-xs font-bold hover:underline cursor-pointer"
            >
              Ver todos
            </button>
          </div>

          <div className="space-y-3">
            {orders.slice(0, 3).map((order) => (
              <button
                key={order.id}
                type="button"
                onClick={() => onNavigate('producer-orders')}
                className="w-full p-3 bg-surface-container-low hover:bg-surface-container rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center font-headline font-bold text-xs shrink-0">
                    {order.buyerInitials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-headline font-bold text-on-surface truncate">
                      {order.buyerName}
                    </h3>
                    <p className="text-xs text-on-surface-variant truncate">
                      {order.items[0]?.quantity} {order.items[0]?.unit} de{' '}
                      {order.items[0]?.productName}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-sm font-semibold text-on-surface block">
                    {formatCurrencyCompact(order.total)}
                  </span>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold mt-0.5 ${
                      order.status === 'nuevo'
                        ? 'bg-warm-orange/20 text-warm-orange'
                        : 'bg-light-green text-leaf-green'
                    }`}
                  >
                    {order.status === 'nuevo'
                      ? 'Nuevo'
                      : order.status === 'preparacion'
                      ? 'En preparación'
                      : order.status === 'enviado'
                      ? 'Enviado'
                      : 'Completado'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Publish Quick Action Banner */}
      <section className="bg-forest-green text-pure-white p-6 rounded-2xl shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-inverse-primary text-xs font-semibold block mb-1">
            Cosecha Directa
          </span>
          <h2 className="text-lg md:text-xl font-headline font-bold text-pure-white">
            ¿Listo para publicar una nueva cosecha?
          </h2>
          <p className="text-xs md:text-sm text-inverse-on-surface/85 mt-1">
            Suma tus productos frescos y conéctate con compradores locales en segundos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('producer-publish')}
          className="bg-light-green text-forest-green font-headline font-bold text-sm px-5 py-3 rounded-xl shadow hover:bg-pure-white transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Publicar Producto</span>
        </button>
      </section>
    </div>
  );
};
