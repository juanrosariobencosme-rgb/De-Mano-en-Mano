import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Handshake,
  Info,
  Map as MapIcon,
  Navigation,
  PackageCheck,
  Phone,
  ReceiptText,
  Truck,
  User,
} from 'lucide-react';
import {
  DR_PROVINCES,
  getLocationCoords,
  getMunicipalitiesByProvince,
} from '../data/dominicanLocations';
import {
  CartItem,
  DeliveryMethod,
  Order,
  PaymentMethod,
  Product,
  UserSession,
} from '../types';
import { formatCurrency } from '../utils/format';
import { MediaCard } from '../components/MediaCard';

interface CheckoutViewProps {
  cart: CartItem[];
  products: Product[];
  session: UserSession;
  onBackToCart: () => void;
  onPlaceOrder: (order: Order) => void;
}

function parseSessionProvince(loc: string): { province: string; municipality: string } {
  const parts = loc.split(',').map((s) => s.trim());
  if (parts.length >= 2) {
    const maybeProv = parts[parts.length - 1];
    const maybeMuni = parts.slice(0, -1).join(', ');
    if (maybeProv === 'D.N.' || maybeProv === 'Distrito Nacional') {
      return { province: 'Distrito Nacional', municipality: 'Santo Domingo de Guzmán' };
    }
    const matched = DR_PROVINCES.find((p) => p.name.toLowerCase() === maybeProv.toLowerCase());
    if (matched) {
      const muniMatch = matched.municipalities.find(
        (m) => m.toLowerCase() === maybeMuni.toLowerCase()
      );
      return {
        province: matched.name,
        municipality: muniMatch || '',
      };
    }
  }
  return { province: '', municipality: '' };
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  cart,
  products,
  session,
  onBackToCart,
  onPlaceOrder,
}) => {
  const defaultLoc = useMemo(() => parseSessionProvince(session.location), [session.location]);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fullName, setFullName] = useState(session.name || '');
  const [phone, setPhone] = useState(session.phone || '');
  const [province, setProvince] = useState(defaultLoc.province);
  const [municipality, setMunicipality] = useState(defaultLoc.municipality);
  const [deliveryWindow, setDeliveryWindow] = useState<'manana' | 'tarde'>('manana');
  const municipalities = getMunicipalitiesByProvince(province);

  const handleProvinceChange = (newProv: string) => {
    setProvince(newProv);
    setMunicipality('');
  };
  const [address, setAddress] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('domicilio');
  const paymentMethod: PaymentMethod = 'contra_entrega';
  const [formError, setFormError] = useState<string | null>(null);

  const lineItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        return {
          product,
          quantity: item.quantity,
          subtotal: product.price * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, products]);

  const subtotal = lineItems.reduce((sum, item) => sum + item.subtotal, 0);
  const deliveryCost = deliveryMethod === 'domicilio' ? 150 : 0;
  const total = subtotal + deliveryCost;

  const steps = [
    { num: 1, label: 'Entrega' },
    { num: 2, label: 'Método' },
    { num: 3, label: 'Pago' },
    { num: 4, label: 'Resumen' },
  ] as const;

  const nextButtonLabel =
    step === 1
      ? 'Continuar al método'
      : step === 2
      ? 'Continuar al pago'
      : step === 3
      ? 'Revisar resumen'
      : 'Confirmar pedido';

  const paymentLabels: Record<PaymentMethod, string> = {
    contra_entrega: 'Pago contra entrega en efectivo',
    transferencia: 'Transferencia bancaria',
    tarjeta: 'Tarjeta',
  };

  const handleNext = () => {
    if (step === 1) {
      if (!fullName.trim() || !phone.trim() || !address.trim() || !province || !municipality) {
        setFormError('Completa tu nombre, teléfono, dirección, provincia y municipio para continuar.');
        return;
      }
      setFormError(null);
      setStep(2);
      return;
    }
    if (step === 2) {
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep(4);
      return;
    }

    const unavailableItem = cart.find((item) => {
      const product = products.find((entry) => entry.id === item.productId);
      return (
        !product ||
        product.paused ||
        product.stock <= 5 ||
        item.quantity > product.stock
      );
    });
    if (unavailableItem) {
      setFormError(
        'Hay un producto pausado o con existencias insuficientes. Vuelve al carrito para ajustar tu pedido.'
      );
      return;
    }

    const initials = fullName
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const orderId = `MM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const firstProduct = lineItems[0]?.product;
    if (!firstProduct) {
      setFormError('No hay productos válidos para crear el pedido.');
      return;
    }
    const origCoords = getLocationCoords(
      firstProduct.province,
      firstProduct.location.split(',')[0]?.trim()
    );
    const destCoords = getLocationCoords(province, municipality);

    const newOrder: Order = {
      id: orderId,
      createdAt: new Date().toISOString(),
      createdAtLabel: 'Ahora mismo',
      status: 'nuevo',
      producerId: firstProduct.producerId,
      buyerName: fullName.trim(),
      buyerEmail: session.email,
      buyerInitials: initials,
      buyerPhone: phone.trim(),
      buyerAddress:
        deliveryMethod === 'domicilio'
          ? address.trim()
          : 'Retiro coordinado con el productor',
      province,
      municipality,
      referencePoint: referencePoint.trim(),
      deliveryMethod,
      paymentMethod,
      deliveryCost,
      subtotal,
      total,
      estimatedDelivery: 'Pendiente de confirmación del productor',
      tracking: {
        orderId,
        producerId: firstProduct.producerId,
        originName: firstProduct.farmName,
        originLocation: firstProduct.location,
        originCoords: origCoords,
        destinationCoords: destCoords,
        currentCoords: origCoords,
        progressPercent: 0,
        etaMinutes: 0,
        distanceKm: 0,
        driverName: '',
        driverPhone: '',
        vehicleLabel: 'Pendiente de confirmación',
        currentCheckpoint: 'Esperando confirmación del productor',
        updatedAt: new Date().toISOString(),
      },
      items: lineItems.map(({ product, quantity, subtotal: itemSub }) => ({
        productId: product.id,
        productName: product.name,
        producerName: product.producerName,
        quantity,
        unit: product.unit,
        unitPrice: product.price,
        subtotal: itemSub,
        imageUrl: product.imageUrl,
        illustration: product.illustration,
      })),
    };

    onPlaceOrder(newOrder);
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl w-full mx-auto">

      {/* Stepper */}
      <div className="flex items-center justify-between px-2">
        {steps.map((s, idx) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <React.Fragment key={s.num}>
              <button
                type="button"
                onClick={() => {
                  if (s.num < step) setStep(s.num);
                }}
                className="flex flex-col items-center gap-1 cursor-pointer"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-headline font-bold transition-colors tabular-nums ${
                    isCurrent
                      ? 'bg-forest-green text-pure-white shadow-sm'
                      : isDone
                      ? 'bg-light-green text-forest-green'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4" /> : s.num}
                </div>
                <span
                  className={`text-xs ${
                    isCurrent
                      ? 'text-forest-green font-semibold'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {s.label}
                </span>
              </button>
              {idx < steps.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 -mt-4 ${
                    step > s.num ? 'bg-leaf-green' : 'bg-surface-container-high'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {formError && (
        <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl text-sm font-medium">
          {formError}
        </div>
      )}

      {/* Step 1: Entrega */}
      {step === 1 && (
        <section className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-forest-green" />
            <h2 className="font-headline font-bold text-base text-forest-green">
              Información de Destino
            </h2>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Nombre completo
            </label>
            <div className="flex items-center bg-surface-container-low rounded-xl px-3.5 h-12 gap-2.5">
              <User className="w-4 h-4 text-outline shrink-0" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Tu nombre completo"
                className="bg-transparent w-full outline-none text-sm text-on-surface"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Teléfono de contacto
            </label>
            <div className="flex items-center bg-surface-container-low rounded-xl px-3.5 h-12 gap-2.5">
              <Phone className="w-4 h-4 text-outline shrink-0" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Tu número de teléfono"
                className="bg-transparent w-full outline-none text-sm text-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-on-surface">
                Provincia
              </label>
              <div className="flex items-center bg-surface-container-low rounded-xl px-3.5 h-12 gap-2.5">
                <MapIcon className="w-4 h-4 text-outline shrink-0" />
                <select
                  value={province}
                  onChange={(e) => handleProvinceChange(e.target.value)}
                  className="bg-transparent w-full outline-none text-sm text-on-surface"
                >
                  <option value="">Selecciona una provincia</option>
                  {DR_PROVINCES.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-on-surface">
                Municipio / Subprovincia
              </label>
              <div className="flex items-center bg-surface-container-low rounded-xl px-3.5 h-12 gap-2.5">
                <Building2 className="w-4 h-4 text-outline shrink-0" />
                <select
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                  className="bg-transparent w-full outline-none text-sm text-on-surface"
                  disabled={!province}
                >
                  <option value="">Selecciona un municipio</option>
                  {municipalities.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Dirección exacta
            </label>
            <div className="flex items-center bg-surface-container-low rounded-xl px-3.5 h-12 gap-2.5">
              <Navigation className="w-4 h-4 text-outline shrink-0" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle, número, edificio..."
                className="bg-transparent w-full outline-none text-sm text-on-surface"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Punto de referencia
            </label>
            <input
              type="text"
              value={referencePoint}
              onChange={(e) => setReferencePoint(e.target.value)}
              placeholder="Ej. Al lado del colmado"
              className="bg-surface-container-low rounded-xl px-3.5 h-12 outline-none text-sm text-on-surface"
            />
          </div>
        </section>
      )}

      {/* Step 2: Método de entrega */}
      {step === 2 && (
        <section className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-forest-green" />
            <h2 className="font-headline font-bold text-base text-forest-green">
              ¿Cómo deseas recibirlo?
            </h2>
          </div>

          <label
            className={`flex items-start gap-3.5 p-4 rounded-xl cursor-pointer transition-colors border ${
              deliveryMethod === 'domicilio'
                ? 'bg-light-green/30 border-leaf-green'
                : 'bg-surface-container-low border-transparent'
            }`}
          >
            <input
              type="radio"
              name="delivery_method"
              checked={deliveryMethod === 'domicilio'}
              onChange={() => setDeliveryMethod('domicilio')}
              className="mt-1 accent-forest-green"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-headline font-bold text-sm text-on-surface">
                Envío a domicilio directo
              </span>
              <span className="text-xs text-on-surface-variant">
                Recibe directo en la puerta de tu hogar u oficina en la ruta asignada.
              </span>
              <span className="text-xs text-forest-green font-bold mt-1 tabular-nums">
                RD$ 150.00 · Entrega estimada mañana
              </span>
            </div>
          </label>

          <label
            className={`flex items-start gap-3.5 p-4 rounded-xl cursor-pointer transition-colors border ${
              deliveryMethod === 'retiro'
                ? 'bg-light-green/30 border-leaf-green'
                : 'bg-surface-container-low border-transparent'
            }`}
          >
            <input
              type="radio"
              name="delivery_method"
              checked={deliveryMethod === 'retiro'}
              onChange={() => setDeliveryMethod('retiro')}
              className="mt-1 accent-forest-green"
            />
              <div className="flex flex-col gap-0.5">
                <span className="font-headline font-bold text-sm text-on-surface">
                  Retiro en punto de entrega local
                </span>
                <span className="text-xs text-on-surface-variant">
                  Pasa a retirar tu pedido sin costo por el centro de acopio comunitario.
                </span>
                <span className="text-xs text-forest-green font-bold mt-1">
                  Gratis · Disponible de 9:00 AM a 5:00 PM
                </span>
              </div>
            </label>

          {deliveryMethod === 'domicilio' && (
            <div className="pt-2 border-t border-surface-container flex flex-col gap-2">
              <span className="text-xs font-semibold text-on-surface">
                Horario preferido de entrega
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryWindow('manana')}
                  className={`h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    deliveryWindow === 'manana'
                      ? 'border-forest-green bg-light-green/45 text-forest-green'
                      : 'border-outline-variant/40 bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  Mañana (8 AM – 12 PM)
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryWindow('tarde')}
                  className={`h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    deliveryWindow === 'tarde'
                      ? 'border-forest-green bg-light-green/45 text-forest-green'
                      : 'border-outline-variant/40 bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  Tarde (2 PM – 6 PM)
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Step 3: Pago */}
      {step === 3 && (
        <section className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-forest-green" />
            <h2 className="font-headline font-bold text-base text-forest-green">
              Selecciona tu pago
            </h2>
          </div>

          <div className="flex items-center gap-3.5 p-4 rounded-xl border bg-light-green/30 border-leaf-green">
            <Handshake className="w-5 h-5 text-forest-green shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm text-on-surface">
                Pago contra entrega
              </span>
              <span className="text-xs text-on-surface-variant">
                Paga en efectivo al recibir tu pedido en casa.
              </span>
            </div>
          </div>
          <p className="text-xs text-on-surface-variant">
            Actualmente no hay pasarela de pago con tarjeta ni cuentas bancarias configuradas.
          </p>
        </section>
      )}

      {/* Step 4: Resumen */}
      {step === 4 && (
        <section className="bg-surface-container-lowest p-5 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-forest-green" />
            <h2 className="font-headline font-bold text-base text-forest-green">
              Resumen del Pedido
            </h2>
          </div>

          <div className="flex flex-col gap-2.5">
            {lineItems.map(({ product, quantity, subtotal: itemSub }) => (
              <div
                key={product.id}
                className="flex items-center justify-between py-2.5 px-3 bg-surface-container-low rounded-xl gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                    <MediaCard
                      imageUrl={product.imageUrl}
                      illustration={product.illustration}
                      alt={product.name}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-headline font-bold text-on-surface truncate">
                      {product.name} ({quantity} {product.unit})
                    </p>
                    <p className="text-xs text-on-surface-variant truncate">
                      Prod. {product.producerName} · {product.province}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-headline font-bold text-forest-green tabular-nums shrink-0">
                  {formatCurrency(itemSub)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 pt-3 border-t border-surface-container-high text-sm tabular-nums">
            <div className="flex justify-between text-on-surface-variant">
              <span>Subtotal productos</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-on-surface-variant">
              <span>
                {deliveryMethod === 'domicilio'
                  ? 'Entrega a domicilio'
                  : 'Retiro en centro local'}
              </span>
              <span>{deliveryCost === 0 ? 'Gratis' : formatCurrency(deliveryCost)}</span>
            </div>
            <div className="flex justify-between text-lg font-headline font-bold text-forest-green pt-1">
              <span>Total a pagar</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>

          <div className="bg-light-green/40 p-3.5 rounded-xl flex items-start gap-2.5 text-xs text-on-surface">
            <Info className="w-4 h-4 text-forest-green shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Entrega y pago seleccionados</p>
              <p className="text-on-surface-variant mt-0.5">
                {fullName} · {municipality}, {province} · {paymentLabels[paymentMethod]}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Responsive Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 -mx-3.5 sm:mx-0 sm:rounded-2xl bg-surface/95 backdrop-blur-md p-4 pb-safe border-t sm:border border-outline-variant/30 flex items-center justify-between gap-3 z-30">
        <button
          type="button"
          onClick={() => (step === 1 ? onBackToCart() : setStep((s) => (s - 1) as 1 | 2 | 3))}
          className="px-4 py-3 rounded-xl bg-surface-container text-on-surface font-headline text-sm font-semibold flex items-center gap-1.5 hover:bg-surface-container-high transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{step === 1 ? 'Carrito' : 'Atrás'}</span>
        </button>

        <button
          type="button"
          onClick={handleNext}
          className={`flex-1 py-3 px-5 rounded-xl text-pure-white font-headline text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer ${
            step === 4
              ? 'bg-warm-orange hover:opacity-95'
              : 'bg-forest-green hover:bg-primary'
          }`}
        >
          <span>{nextButtonLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
