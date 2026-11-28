import React, { useState } from 'react';
import {
  Download,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  ANNUAL_SALES_DATA,
  AVOCADOS_IMAGE_URL,
  MONTHLY_SALES_DATA,
  PLANTAINS_IMAGE_URL,
  WEEKLY_SALES_DATA,
} from '../data/seedData';
import { Order, Product } from '../types';
import { formatCurrencyCompact } from '../utils/format';

interface ProducerAnalyticsViewProps {
  products: Product[];
  orders: Order[];
  onExportSuccess: (message: string) => void;
}

type PeriodKey = 'semana' | 'mes' | 'anio' | 'personalizado';

const PERIOD_KPI: Record<
  PeriodKey,
  { revenue: number; growth: string; completed: number; rating: number; reviews: number }
> = {
  semana: { revenue: 31500, growth: '+15% vs sem. ant.', completed: 18, rating: 4.9, reviews: 120 },
  mes: { revenue: 45800, growth: '+12% vs mes ant.', completed: 34, rating: 4.9, reviews: 120 },
  anio: { revenue: 512400, growth: '+28% vs año ant.', completed: 412, rating: 4.9, reviews: 120 },
  personalizado: { revenue: 78200, growth: '+19% período', completed: 56, rating: 4.9, reviews: 120 },
};

export const ProducerAnalyticsView: React.FC<ProducerAnalyticsViewProps> = ({
  products,
  orders,
  onExportSuccess,
}) => {
  const [period, setPeriod] = useState<PeriodKey>('semana');
  const [chartTab, setChartTab] = useState<'semana' | 'mes' | 'anio'>('semana');
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(5);

  const liveOrdersRevenue = orders.reduce((acc, o) => acc + o.subtotal, 0);
  const completedOrdersCount = orders.filter((o) => o.status === 'completado').length;
  const kpiBase = PERIOD_KPI[period];
  const kpi = {
    ...kpiBase,
    revenue: period === 'semana' || period === 'mes' ? Math.max(kpiBase.revenue, kpiBase.revenue + liveOrdersRevenue - 8000) : kpiBase.revenue,
    completed: kpiBase.completed + completedOrdersCount,
  };
  const chartData =
    chartTab === 'semana'
      ? WEEKLY_SALES_DATA
      : chartTab === 'mes'
      ? MONTHLY_SALES_DATA
      : ANNUAL_SALES_DATA;

  const orderVolumeByProduct = new Map<string, { qty: number; rev: number }>();
  orders.forEach((o) => {
    o.items.forEach((it) => {
      const prev = orderVolumeByProduct.get(it.productId) || { qty: 0, rev: 0 };
      orderVolumeByProduct.set(it.productId, {
        qty: prev.qty + it.quantity,
        rev: prev.rev + it.subtotal,
      });
    });
  });

  const ranked = products
    .map((p) => {
      const ord = orderVolumeByProduct.get(p.id) || { qty: 0, rev: 0 };
      const totalUnits = (p.soldCount || 0) + ord.qty;
      const revenue = totalUnits * p.price + ord.rev;
      return {
        name: p.name,
        volume: `${totalUnits} ${p.unit} vendidas`,
        revenue,
        img: p.imageUrl || (p.illustration === 'avocados' ? AVOCADOS_IMAGE_URL : PLANTAINS_IMAGE_URL),
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 3);

  const totalTopRev = Math.max(1, ranked.reduce((s, r) => s + r.revenue, 0));
  const topProducts = ranked.map((r) => ({
    ...r,
    share: `${Math.max(1, Math.round((r.revenue / totalTopRev) * 100))}% del top`,
  }));

  const handleExportCsv = () => {
    const rows = [
      ['Periodo', 'Producto', 'Volumen', 'Ingresos_RDS', 'Participacion'],
      ...topProducts.map((p) => [
        period,
        p.name,
        p.volume,
        String(p.revenue),
        p.share,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mano-a-mano-ventas-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onExportSuccess('Reporte de ventas descargado en formato CSV.');
  };

  // Build SVG coordinates dynamically based on chartData
  const points = chartData.map((d, idx) => {
    const x = 15 + (idx * 310) / Math.max(1, chartData.length - 1);
    const y = 115 - (d.percent / 100) * 90;
    return { x, y, ...d };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(
    1
  )} 120 L ${points[0].x.toFixed(1)} 120 Z`;

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Export */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-headline font-bold text-on-surface">
            Ventas y Estadísticas
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant">
            Rendimiento financiero de tu producción
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-pure-white rounded-xl text-xs md:text-sm font-semibold shadow-sm hover:bg-primary-container active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Exportar</span>
        </button>
      </div>

      {/* Period Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'semana' as PeriodKey, label: 'Esta semana' },
          { id: 'mes' as PeriodKey, label: 'Este mes' },
          { id: 'anio' as PeriodKey, label: 'Este año' },
          { id: 'personalizado' as PeriodKey, label: 'Últimos 60 días' },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPeriod(p.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              period === p.id
                ? 'bg-primary text-pure-white shadow-xs'
                : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Revenue & Satisfaction KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant">
              Ingresos Totales
            </span>
            <div className="w-9 h-9 rounded-full bg-light-green flex items-center justify-center text-leaf-green">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-2xl font-headline font-bold text-on-surface tabular-nums">
              {formatCurrencyCompact(kpi.revenue)}
            </p>
            <p className="text-xs text-leaf-green font-semibold flex items-center gap-1 mt-1 tabular-nums">
              <TrendingUp className="w-3.5 h-3.5" />
              {kpi.growth}
            </p>
          </div>
          <div className="pt-2.5 border-t border-surface-container text-xs text-on-surface-variant tabular-nums">
            {kpi.completed} pedidos completados
          </div>
        </div>

        <div className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-on-surface-variant">
              Satisfacción
            </span>
            <div className="w-9 h-9 rounded-full bg-tertiary-fixed flex items-center justify-center text-warm-orange">
              <Star className="w-4 h-4 fill-warm-orange" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 tabular-nums">
              <span className="text-2xl font-headline font-bold text-on-surface">
                {kpi.rating}
              </span>
              <Star className="w-5 h-5 text-warm-orange fill-warm-orange" />
            </div>
            <p className="text-xs text-on-surface-variant mt-1 tabular-nums">
              Basado en {kpi.reviews} reseñas
            </p>
          </div>
          <div className="pt-2.5 border-t border-surface-container text-xs text-leaf-green font-semibold tabular-nums">
            98% compradores satisfechos
          </div>
        </div>
      </div>

      {/* Chart + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive Revenue SVG Area Chart */}
        <div className="lg:col-span-7 bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-headline font-bold text-on-surface">
                Flujo de Ingresos
              </h2>
              <p className="text-xs text-on-surface-variant">
                {points[selectedPointIdx]
                  ? `${points[selectedPointIdx].day}: ${formatCurrencyCompact(
                      points[selectedPointIdx].amount
                    )}`
                  : 'Evolución de ventas'}
              </p>
            </div>
            <div className="flex items-center gap-1 bg-surface-container p-1 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setChartTab('semana');
                  setSelectedPointIdx(5);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartTab === 'semana'
                    ? 'bg-pure-white text-on-surface shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Semana
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartTab('mes');
                  setSelectedPointIdx(3);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartTab === 'mes'
                    ? 'bg-pure-white text-on-surface shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Mes
              </button>
              <button
                type="button"
                onClick={() => {
                  setChartTab('anio');
                  setSelectedPointIdx(2);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  chartTab === 'anio'
                    ? 'bg-pure-white text-on-surface shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Anual
              </button>
            </div>
          </div>

          <div className="w-full h-48 flex flex-col justify-end">
            <svg className="w-full h-36 overflow-visible" viewBox="0 0 340 130">
              <defs>
                <linearGradient id="chartGradientReact" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#1B4332" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#1B4332" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              <line stroke="#efeeeb" strokeDasharray="4" x1="0" x2="340" y1="25" y2="25" />
              <line stroke="#efeeeb" strokeDasharray="4" x1="0" x2="340" y1="68" y2="68" />
              <line stroke="#efeeeb" strokeDasharray="4" x1="0" x2="340" y1="110" y2="110" />
              <path d={areaPath} fill="url(#chartGradientReact)" />
              <path
                d={linePath}
                fill="none"
                stroke="#1B4332"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
              />
              {points.map((pt, idx) => {
                const active = selectedPointIdx === idx;
                return (
                  <g
                    key={pt.day}
                    className="cursor-pointer"
                    onClick={() => setSelectedPointIdx(idx)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={active ? 6 : 4}
                      fill={active ? '#E07A5F' : '#012d1d'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            <div className="flex justify-between text-xs text-on-surface-variant px-2 pt-2 border-t border-surface-container">
              {points.map((pt, idx) => (
                <button
                  key={pt.day}
                  type="button"
                  onClick={() => setSelectedPointIdx(idx)}
                  className={`cursor-pointer ${
                    selectedPointIdx === idx ? 'font-bold text-primary' : ''
                  }`}
                >
                  {pt.day}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="lg:col-span-5 bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-headline font-bold text-on-surface">
              Productos Más Vendidos
            </h2>
            <span className="text-xs font-semibold text-leaf-green">Top 3</span>
          </div>

          <div className="flex flex-col gap-3">
            {topProducts.map((prod) => (
              <div
                key={prod.name}
                className="flex items-center justify-between p-3 bg-surface-container-low rounded-xl gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prod.img}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-on-surface truncate">
                      {prod.name}
                    </h3>
                    <p className="text-xs text-on-surface-variant tabular-nums">
                      {prod.volume}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-sm font-bold text-primary block">
                    {formatCurrencyCompact(prod.revenue)}
                  </span>
                  <span className="text-[11px] text-leaf-green">{prod.share}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
