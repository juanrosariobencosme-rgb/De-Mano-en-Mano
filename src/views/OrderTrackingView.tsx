/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Sprout,
  Truck,
} from 'lucide-react';
import { getLocationCoords } from '../data/dominicanLocations';
import { LatLngPoint, Order, OrderStatus, OrderTracking } from '../types';
import { formatCurrency } from '../utils/format';

interface OrderTrackingViewProps {
  order: Order;
  mapsApiKey: string;
  onBack: () => void;
  onOpenChat: (order: Order) => void;
  onUpdateTracking: (
    orderId: string,
    tracking: OrderTracking,
    nextStatus?: OrderStatus
  ) => void;
}

const CHECKPOINTS = [
  { progress: 15, label: 'Cosecha empacada y verificada en finca', status: 'nuevo' as OrderStatus },
  { progress: 35, label: 'Cargado en transporte refrigerado · Saliendo de finca', status: 'preparacion' as OrderStatus },
  { progress: 65, label: 'En tránsito por carretera principal hacia tu provincia', status: 'enviado' as OrderStatus },
  { progress: 88, label: 'A pocos minutos de tu dirección de entrega', status: 'enviado' as OrderStatus },
  { progress: 100, label: 'Pedido entregado en destino', status: 'completado' as OrderStatus },
];

interface RouteLayerProps {
  origin: LatLngPoint;
  destination: LatLngPoint;
  currentPosition: LatLngPoint;
  originName: string;
  destinationLabel: string;
  driverName: string;
  progressPercent: number;
  onRouteComputed: (data: {
    distanceKm: number;
    durationMinutes: number;
    pathPoints: LatLngPoint[];
  }) => void;
}

const DeliveryRouteMapContent: React.FC<RouteLayerProps> = ({
  origin,
  destination,
  currentPosition,
  originName,
  destinationLabel,
  driverName,
  progressPercent,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);

  useEffect(() => {
    if (!routesLib || !map) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    let cancelled = false;

    const request = {
      origin,
      destination,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    };

    const RouteClass = (routesLib as unknown as { Route?: { computeRoutes: (req: unknown) => Promise<{ routes: any[] }> } }).Route;

    if (!RouteClass?.computeRoutes) {
      return;
    }

    RouteClass.computeRoutes(request)
      .then(({ routes }) => {
        if (cancelled || !routes || routes.length === 0) return;

        const primaryRoute = routes[0];
        if (typeof primaryRoute.createPolylines === 'function') {
          const newPolylines: google.maps.Polyline[] = primaryRoute.createPolylines();
          newPolylines.forEach((polyline) => {
            polyline.setOptions({
              strokeColor: '#1B4332',
              strokeOpacity: 0.9,
              strokeWeight: 6,
            });
            polyline.setMap(map);
          });
          polylinesRef.current = newPolylines;
        }

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const extractedPoints: LatLngPoint[] = [];
        const routePath = primaryRoute.path;
        if (Array.isArray(routePath)) {
          routePath.forEach((pt: google.maps.LatLng | { lat: () => number; lng: () => number }) => {
            if (typeof pt.lat === 'function' && typeof pt.lng === 'function') {
              extractedPoints.push({ lat: pt.lat(), lng: pt.lng() });
            }
          });
        }

        const distanceKm = Number(((primaryRoute.distanceMeters || 0) / 1000).toFixed(1));
        const durationMinutes = Math.max(
          1,
          Math.round((primaryRoute.durationMillis || 0) / 60000)
        );

        onRouteComputed({
          distanceKm,
          durationMinutes,
          pathPoints: extractedPoints,
        });
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429') ||
          msg.toLowerCase().includes('quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Error computing route with Routes API:', err);
      });

    return () => {
      cancelled = true;
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng, onRouteComputed]);

  return (
    <>
      {/* Origin Farm Marker */}
      <AdvancedMarker position={origin} title={originName}>
        <div className="flex flex-col items-center">
          <div className="px-2.5 py-1 rounded-lg bg-forest-green text-pure-white text-[11px] font-headline font-bold shadow-md whitespace-nowrap mb-1">
            {originName}
          </div>
          <div className="w-8 h-8 rounded-full bg-forest-green text-pure-white border-2 border-pure-white shadow-md flex items-center justify-center">
            <Sprout className="w-4 h-4" />
          </div>
        </div>
      </AdvancedMarker>

      {/* Live Delivery Vehicle Marker */}
      <AdvancedMarker
        position={currentPosition}
        title={`${driverName} (${progressPercent}%)`}
        zIndex={30}
      >
        <div className="flex flex-col items-center">
          <div className="px-2.5 py-1 rounded-lg bg-warm-orange text-pure-white text-[11px] font-headline font-bold shadow-lg whitespace-nowrap mb-1">
            Flete en camino
          </div>
          <div className="w-10 h-10 rounded-full bg-warm-orange text-pure-white border-[3px] border-pure-white shadow-xl flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
        </div>
      </AdvancedMarker>

      {/* Buyer Destination Marker */}
      <AdvancedMarker position={destination} title={destinationLabel}>
        <div className="flex flex-col items-center">
          <div className="px-2.5 py-1 rounded-lg bg-pure-white text-on-surface text-[11px] font-headline font-bold shadow-md border border-outline-variant/40 whitespace-nowrap mb-1">
            Tu destino
          </div>
          <div className="w-8 h-8 rounded-full bg-on-surface text-pure-white border-2 border-pure-white shadow-md flex items-center justify-center">
            <MapPin className="w-4 h-4" />
          </div>
        </div>
      </AdvancedMarker>
    </>
  );
};

function interpolatePoint(
  origin: LatLngPoint,
  destination: LatLngPoint,
  pathPoints: LatLngPoint[],
  progressPercent: number
): LatLngPoint {
  const ratio = Math.min(1, Math.max(0, progressPercent / 100));
  if (pathPoints.length >= 2) {
    const idx = Math.min(
      pathPoints.length - 1,
      Math.round(ratio * (pathPoints.length - 1))
    );
    return pathPoints[idx];
  }
  return {
    lat: origin.lat + (destination.lat - origin.lat) * ratio,
    lng: origin.lng + (destination.lng - origin.lng) * ratio,
  };
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  order,
  mapsApiKey,
  onBack,
  onOpenChat,
  onUpdateTracking,
}) => {
  const defaultTracking: OrderTracking = useMemo(() => {
    if (order.tracking) return order.tracking;
    const destCoords = getLocationCoords(order.province, order.municipality);
    const origCoords = getLocationCoords('Espaillat', 'Moca');
    const baseProgress =
      order.status === 'completado'
        ? 100
        : order.status === 'enviado'
        ? 65
        : order.status === 'preparacion'
        ? 30
        : 12;
    return {
      orderId: order.id,
      producerId: order.producerId || 'prod-ramon',
      originName: order.items[0]?.producerName || 'Finca Productora',
      originLocation: 'Moca, Espaillat',
      originCoords: origCoords,
      destinationCoords: destCoords,
      currentCoords: interpolatePoint(origCoords, destCoords, [], baseProgress),
      progressPercent: baseProgress,
      etaMinutes: order.status === 'completado' ? 0 : 28,
      distanceKm: order.status === 'completado' ? 0 : 18.4,
      driverName: `${order.items[0]?.producerName || 'Productor'} · Flete Directo`,
      driverPhone: '809-555-2410',
      vehicleLabel: 'Camioneta de carga agrícola',
      currentCheckpoint:
        order.status === 'completado'
          ? 'Entregado en tu dirección'
          : 'En ruta hacia tu destino',
      updatedAt: 'Ahora mismo',
    };
  }, [order]);

  const [routePath, setRoutePath] = useState<LatLngPoint[]>([]);
  const [totalRouteKm, setTotalRouteKm] = useState<number>(
    defaultTracking.distanceKm > 0 ? Math.round(defaultTracking.distanceKm * 2.2) : 45
  );
  const [totalRouteMinutes, setTotalRouteMinutes] = useState<number>(
    defaultTracking.etaMinutes > 0 ? Math.round(defaultTracking.etaMinutes * 2.1) : 60
  );

  const handleRouteComputed = useMemo(
    () =>
      (data: { distanceKm: number; durationMinutes: number; pathPoints: LatLngPoint[] }) => {
        if (data.distanceKm > 0) setTotalRouteKm(data.distanceKm);
        if (data.durationMinutes > 0) setTotalRouteMinutes(data.durationMinutes);
        if (data.pathPoints.length > 0) setRoutePath(data.pathPoints);
      },
    []
  );

  const currentPosition = useMemo(() => {
    if (routePath.length >= 2) {
      return interpolatePoint(
        defaultTracking.originCoords,
        defaultTracking.destinationCoords,
        routePath,
        defaultTracking.progressPercent
      );
    }
    return defaultTracking.currentCoords;
  }, [defaultTracking, routePath]);

  const remainingFraction = Math.max(0, 1 - defaultTracking.progressPercent / 100);
  const liveEtaMinutes =
    order.status === 'completado' || defaultTracking.progressPercent >= 100
      ? 0
      : Math.max(2, Math.round(totalRouteMinutes * remainingFraction));
  const liveDistanceKm =
    order.status === 'completado' || defaultTracking.progressPercent >= 100
      ? 0
      : Number((totalRouteKm * remainingFraction).toFixed(1));

  const arrivalTimeLabel = useMemo(() => {
    if (liveEtaMinutes === 0) return 'Entregado';
    const arrival = new Date(Date.now() + liveEtaMinutes * 60000);
    return arrival.toLocaleTimeString('es-DO', {
      hour: 'numeric',
      minute: '2-digit',
    });
  }, [liveEtaMinutes]);

  const steps: { id: OrderStatus; label: string; sub: string }[] = [
    { id: 'nuevo', label: 'Pedido confirmado', sub: 'Recibido por la finca' },
    { id: 'preparacion', label: 'Cosecha y empaque', sub: 'Seleccionado fresco del día' },
    { id: 'enviado', label: 'En camino hacia ti', sub: 'Flete en ruta activa' },
    { id: 'completado', label: 'Entregado', sub: 'Recibido en tu dirección' },
  ];

  const activeStepIdx = steps.findIndex((s) => s.id === order.status);

  const handleAdvanceRoute = () => {
    const nextCheckpoint =
      CHECKPOINTS.find((cp) => cp.progress > defaultTracking.progressPercent) ||
      CHECKPOINTS[CHECKPOINTS.length - 1];
    const nextCoords = interpolatePoint(
      defaultTracking.originCoords,
      defaultTracking.destinationCoords,
      routePath,
      nextCheckpoint.progress
    );
    const nextRemain = Math.max(0, 1 - nextCheckpoint.progress / 100);
    const updated: OrderTracking = {
      ...defaultTracking,
      currentCoords: nextCoords,
      progressPercent: nextCheckpoint.progress,
      etaMinutes: nextCheckpoint.progress >= 100 ? 0 : Math.max(2, Math.round(totalRouteMinutes * nextRemain)),
      distanceKm: nextCheckpoint.progress >= 100 ? 0 : Number((totalRouteKm * nextRemain).toFixed(1)),
      currentCheckpoint: nextCheckpoint.label,
      updatedAt: 'Ahora mismo',
    };
    onUpdateTracking(order.id, updated, nextCheckpoint.status);
  };

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Top summary bar */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-primary bg-light-green px-2.5 py-0.5 rounded-md">
            #{order.id}
          </span>
          <span className="text-xs font-medium text-on-surface-variant">
            Actualizado {defaultTracking.updatedAt}
          </span>
        </div>
        <h1 className="text-xl font-headline font-bold text-on-surface mt-0.5">
          {liveEtaMinutes === 0
            ? '¡Pedido entregado en tu destino!'
            : `Llega en ${liveEtaMinutes} min · ${arrivalTimeLabel}`}
        </h1>
      </div>

      {/* Uber-style Responsive Split: Live Map + Driver Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Live Interactive Google Map */}
        <div className="lg:col-span-7 relative rounded-2xl overflow-hidden shadow-[0_6px_20px_rgba(27,67,50,0.1)] bg-surface-container border border-outline-variant/30">
          <div className="w-full h-[300px] sm:h-[380px] lg:h-[460px]">
            {mapsApiKey ? (
              <APIProvider
                apiKey={mapsApiKey}
                libraries={['routes']}
                language="es"
                region="DO"
              >
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  defaultCenter={currentPosition}
                  defaultZoom={10}
                  gestureHandling="greedy"
                  disableDefaultUI
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="w-full h-full"
                >
                  <DeliveryRouteMapContent
                    origin={defaultTracking.originCoords}
                    destination={defaultTracking.destinationCoords}
                    currentPosition={currentPosition}
                    originName={defaultTracking.originName}
                    destinationLabel={`${order.municipality}, ${order.province}`}
                    driverName={defaultTracking.driverName}
                    progressPercent={defaultTracking.progressPercent}
                    onRouteComputed={handleRouteComputed}
                  />
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-surface-container-low gap-2">
                <Navigation className="w-8 h-8 text-leaf-green" />
                <p className="text-sm font-headline font-bold text-on-surface">
                  Cargando mapa de ruta en vivo...
                </p>
                <p className="text-xs text-on-surface-variant max-w-xs">
                  {defaultTracking.originLocation} → {order.municipality}, {order.province}
                </p>
              </div>
            )}
          </div>

          {/* Floating Uber-style ETA & Checkpoint Banner */}
          <div className="absolute top-3.5 left-3.5 right-3.5 bg-pure-white/95 backdrop-blur-md rounded-xl p-3.5 shadow-lg border border-outline-variant/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-forest-green text-pure-white flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-leaf-green truncate">
                  {defaultTracking.currentCheckpoint}
                </p>
                <p className="text-sm font-headline font-bold text-on-surface tabular-nums">
                  {liveEtaMinutes === 0
                    ? 'Entrega completada'
                    : `${liveEtaMinutes} min estimados · ${liveDistanceKm} km restantes`}
                </p>
              </div>
            </div>
            <span className="text-xs font-headline font-bold text-forest-green bg-light-green px-2.5 py-1 rounded-md tabular-nums shrink-0">
              {defaultTracking.progressPercent}%
            </span>
          </div>

          {/* Bottom Map Progress Strip */}
          <div className="bg-pure-white p-3.5 border-t border-surface-container flex items-center justify-between gap-3">
            <div className="flex-1">
              <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full bg-forest-green rounded-full transition-all duration-500"
                  style={{ width: `${defaultTracking.progressPercent}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-on-surface-variant mt-1.5">
                <span className="truncate">{defaultTracking.originLocation}</span>
                <span className="truncate font-semibold text-on-surface">
                  {order.municipality}, {order.province}
                </span>
              </div>
            </div>

            {defaultTracking.progressPercent < 100 && (
              <button
                type="button"
                onClick={handleAdvanceRoute}
                className="px-3 py-2 rounded-xl bg-light-green hover:bg-secondary-container text-forest-green text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Actualizar tramo
              </button>
            )}
          </div>
        </div>

        {/* Driver Card, Timeline & Order Summary */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Driver & Vehicle Card */}
          <section className="bg-pure-white rounded-2xl p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-forest-green text-pure-white flex items-center justify-center shrink-0">
                  <Truck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-on-surface-variant">Unidad de entrega</p>
                  <h2 className="text-sm md:text-base font-headline font-bold text-on-surface truncate">
                    {defaultTracking.driverName}
                  </h2>
                  <p className="text-xs text-leaf-green font-medium truncate">
                    {defaultTracking.vehicleLabel}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`tel:${defaultTracking.driverPhone}`}
                className="h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4 text-forest-green" />
                <span>Llamar</span>
              </a>
              <button
                type="button"
                onClick={() => onOpenChat(order)}
                className="h-11 rounded-xl bg-forest-green hover:bg-primary text-pure-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chatear</span>
              </button>
            </div>
          </section>

          {/* 4-Step Live Status Timeline */}
          <section className="bg-pure-white rounded-2xl p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)]">
            <h3 className="text-sm font-headline font-bold text-on-surface mb-4">
              Estado del envío en tiempo real
            </h3>
            <div className="flex flex-col gap-3.5">
              {steps.map((step, idx) => {
                const isDone = idx <= activeStepIdx;
                const isCurrent = idx === activeStepIdx;
                return (
                  <div key={step.id} className="flex items-start gap-3">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        isDone
                          ? 'bg-forest-green text-pure-white'
                          : 'bg-surface-container text-outline'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold ${
                          isCurrent
                            ? 'text-forest-green'
                            : isDone
                            ? 'text-on-surface'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-on-surface-variant">{step.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Destination & Items */}
          <section className="bg-pure-white rounded-2xl p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-3">
            <div className="flex items-start gap-2.5 text-xs text-on-surface-variant pb-3 border-b border-surface-container">
              <MapPin className="w-4 h-4 text-leaf-green shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-on-surface">
                  {order.buyerAddress}
                </p>
                <p>
                  {order.municipality}, {order.province}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-on-surface-variant flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-leaf-green" />
                Productos en camino
              </span>
              {order.items.map((item, idx) => (
                <div
                  key={`${order.id}-${idx}`}
                  className="flex justify-between text-xs md:text-sm tabular-nums"
                >
                  <span className="text-on-surface truncate">
                    {item.quantity} {item.unit} · {item.productName}
                  </span>
                  <span className="font-semibold text-on-surface shrink-0 ml-2">
                    {formatCurrency(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2.5 border-t border-surface-container flex items-center justify-between tabular-nums">
              <span className="text-xs text-on-surface-variant">Total del pedido</span>
              <span className="text-base font-headline font-bold text-primary">
                {formatCurrency(order.total)}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
