import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Handshake,
  Info,
  Landmark,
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
import { SEED_PRODUCERS } from '../data/seedData';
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
        municipality: muniMatch || matched.municipalities[0],
      };
    }
  }
  return { province: 'Distrito Nacional', municipality: 'Santo Domingo de Guzmán' };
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
  const [fullName, setFullName] = useState(session.name || 'María Gómez');
  const [phone, setPhone] = useState(session.phone || '829-555-1234');
  const [province, setProvince] = useState(defaultLoc.province);
  const [municipality, setMunicipality] = useState(defaultLoc.municipality);
  const [deliveryWindow, setDeliveryWindow] = useState<'manana' | 'tarde'>('manana');
  const municipalities = getMunicipalitiesByProvince(province);

  const handleProvinceChange = (newProv: string) => {
    setProvince(newProv);
    const list = getMunicipalitiesByProvince(newProv);
    setMunicipality(list[0] || '');
  };
  const [address, setAddress] = useState('Calle Principal #14, Urbanización del Valle');
  const [referencePoint, setReferencePoint] = useState('Frente a la pequeña plaza comercial');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('domicilio');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('contra_entrega');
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
    transferencia: 'Transferencia bancaria (BHD León / Banreservas)',
    tarjeta: 'Tarjeta de crédito o débito (•4892)',
  };

  const handleNext = () => {
    if (step === 1) {
      if (!fullName.trim() || !phone.trim() || !address.trim()) {
        setFormError('Completa tu nombre, teléfono y dirección exacta para continuar.');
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

    const randomCode = Math.floor(84921 + Math.random() * 900);
    const initials = fullName
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    const orderId = `MM-${randomCode}`;
    const firstProduct = lineItems[0]?.product;
    const producer = SEED_PRODUCERS.find((p) => p.id === firstProduct?.producerId) || SEED_PRODUCERS[0];
    const origCoords = getLocationCoords(
      firstProduct?.province || producer.province,
      firstProduct?.location.split(',')[0]?.trim()
    );
    const destCoords = getLocationCoords(province, municipality);

    const newOrder: Order = {
      id: orderId,
      createdAtLabel: 'Ahora mismo',
      status: 'nuevo',
      producerId: producer.id,
      buyerName: fullName.trim(),
      buyerInitials: initials || 'MM',
      buyerPhone: phone.trim(),
      buyerAddress:
        deliveryMethod === 'domicilio'
          ? address.trim()
          : 'Retiro en Centro de Acopio Comunitario',
      province,
      municipality,
      referencePoint: referencePoint.trim(),
      deliveryMethod,
      paymentMethod,
      deliveryCost,
      subtotal,
      total,
      estimatedDelivery:
        deliveryMethod === 'domicilio'
          ? `En preparación · Ventana ${deliveryWindow === 'manana' ? '8:00 AM - 12:00 PM' : '2:00 PM - 6:00 PM'}`
          : 'Disponible mañana, 9:00 AM - 5:00 PM',
      tracking: {
        orderId,
        producerId: producer.id,
        originName: producer.farmName,
        originLocation: producer.location,
        originCoords: origCoords,
        destinationCoords: destCoords,
        currentCoords: origCoords,
        progressPercent: 15,
        etaMinutes: 45,
        distanceKm: 34.5,
        driverName: producer.hasFreight
          ? `${producer.name} (Flete Directo)`
          : `${producer.farmName} · Despacho`,
        driverPhone: producer.phone,
        vehicleLabel: producer.freightNote || 'Transporte agrícola verificado',
        currentCheckpoint: `Confirmado en ${producer.farmName} (${producer.location})`,
        updatedAt: 'Ahora mismo',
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
                placeholder="Ej. Juan Pérez"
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
                placeholder="Ej. 809-000-0000"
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
                >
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

          <label
            className={`flex items-center gap-3.5 p-4 rounded-xl cursor-pointer transition-colors border ${
              paymentMethod === 'contra_entrega'
                ? 'bg-light-green/30 border-leaf-green'
                : 'bg-surface-container-low border-transparent'
            }`}
          >
            <input
              type="radio"
              name="payment_method"
              checked={paymentMethod === 'contra_entrega'}
              onChange={() => setPaymentMethod('contra_entrega')}
              className="accent-forest-green"
            />
            <Handshake className="w-5 h-5 text-forest-green shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm text-on-surface">
                Pago contra entrega
              </span>
              <span className="text-xs text-on-surface-variant">
                Paga en efectivo al recibir tu pedido en casa.
              </span>
            </div>
          </label>

          <label
            className={`flex items-center gap-3.5 p-4 rounded-xl cursor-pointer transition-colors border ${
              paymentMethod === 'transferencia'
                ? 'bg-light-green/30 border-leaf-green'
                : 'bg-surface-container-low border-transparent'
            }`}
          >
            <input
              type="radio"
              name="payment_method"
              checked={paymentMethod === 'transferencia'}
              onChange={() => setPaymentMethod('transferencia')}
              className="accent-forest-green"
            />
            <Landmark className="w-5 h-5 text-forest-green shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm text-on-surface">
                Transferencia bancaria
              </span>
              <span className="text-xs text-on-surface-variant">
                BHD León / Banreservas con comprobante directo.
              </span>
            </div>
          </label>

          <label
            className={`flex items-center gap-3.5 p-4 rounded-xl cursor-pointer transition-colors border ${
              paymentMethod === 'tarjeta'
                ? 'bg-light-green/30 border-leaf-green'
                : 'bg-surface-container-low border-transparent'
            }`}
          >
            <input
              type="radio"
              name="payment_method"
              checked={paymentMethod === 'tarjeta'}
              onChange={() => setPaymentMethod('tarjeta')}
              className="accent-forest-green"
            />
            <CreditCard className="w-5 h-5 text-forest-green shrink-0" />
            <div className="flex flex-col">
              <span className="font-headline font-bold text-sm text-on-surface">
                Tarjeta de crédito o débito
              </span>
              <span className="text-xs text-on-surface-variant">
                Pago cifrado con verificación inmediata.
              </span>
            </div>
          </label>

          {paymentMethod === 'transferencia' && (
            <div className="bg-light-green/35 border border-leaf-green/25 rounded-xl p-3.5 text-xs space-y-1">
              <p className="font-bold text-forest-green">
                Cuentas autorizadas para transferencia directa
              </p>
              <p className="text-on-surface-variant">
                Banreservas: <span className="font-mono font-semibold text-on-surface">960-441820-3</span> · BHD: <span className="font-mono font-semibold text-on-surface">210-994012-7</span>
              </p>
              <p className="text-on-surface-variant">
                Envía el comprobante al chat del productor tras confirmar el pedido.
              </p>
            </div>
          )}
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
