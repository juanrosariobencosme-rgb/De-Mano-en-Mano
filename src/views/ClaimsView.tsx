import React, { useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Mail,
  MessageSquareWarning,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { Order, UserSession } from '../types';

export interface ClaimItem {
  id: string;
  orderId: string;
  subject: string;
  description: string;
  status: 'pendiente' | 'en_revision' | 'resuelto';
  createdAt: string;
  authorName: string;
}

interface ClaimsViewProps {
  session: UserSession;
  orders: Order[];
  claims: ClaimItem[];
  onSubmitClaim: (claim: Omit<ClaimItem, 'id' | 'createdAt' | 'status'>) => void;
}

export const ClaimsView: React.FC<ClaimsViewProps> = ({
  session,
  orders,
  claims,
  onSubmitClaim,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(orders[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');

  if (session.role === 'producer') {
    return <DeliveryNoticeComposer session={session} orders={orders} />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    onSubmitClaim({
      orderId: selectedOrderId || 'General',
      subject: subject.trim(),
      description: description.trim(),
      authorName: session.name,
    });
    setSubject('');
    setDescription('');
    setShowForm(false);
  };

  return (
    <div className="flex flex-col gap-5 max-w-3xl w-full mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-headline font-bold text-on-surface">
            Reclamaciones y Soporte
          </h1>
          <p className="text-xs md:text-sm text-on-surface-variant">
            Mediación directa para entregas, calidad de cosecha y pagos justos
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-pure-white rounded-xl text-xs md:text-sm font-semibold shadow-sm hover:bg-primary-container active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva reclamación</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-pure-white rounded-2xl p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4 border border-outline-variant/30"
        >
          <div className="flex items-center gap-2 text-primary font-headline font-bold text-sm">
            <MessageSquareWarning className="w-5 h-5 text-warm-orange" />
            <span>Registrar incidencia o reclamación</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Pedido asociado
            </label>
            <select
              value={selectedOrderId}
              onChange={(e) => setSelectedOrderId(e.target.value)}
              className="h-11 px-3 rounded-xl bg-surface-container-low text-sm text-on-surface border border-outline-variant/30 outline-none focus:border-forest-green"
            >
              <option value="General">Consulta general / Sin pedido específico</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  Pedido #{o.id} · RD$ {o.total.toLocaleString()} ({o.estimatedDelivery})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Asunto del reclamo
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Demora en flete, detalle de calidad, etc."
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-11 px-3.5 rounded-xl bg-surface-container-low text-sm text-on-surface border border-outline-variant/30 outline-none focus:border-forest-green"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-on-surface">
              Descripción detallada
            </label>
            <textarea
              required
              rows={3}
              placeholder="Explica los detalles para que nuestro equipo de mediación agrícola te ayude..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="p-3.5 rounded-xl bg-surface-container-low text-sm text-on-surface border border-outline-variant/30 outline-none focus:border-forest-green resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 rounded-xl bg-surface-container text-xs font-semibold text-on-surface cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-forest-green hover:bg-primary text-pure-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              Enviar reclamación
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        {claims.length === 0 ? (
          <div className="bg-surface-container-low rounded-2xl p-10 text-center flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-light-green text-forest-green flex items-center justify-center">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h2 className="text-base font-headline font-bold text-on-surface">
              No tienes reclamaciones abiertas
            </h2>
            <p className="text-sm text-on-surface-variant max-w-sm">
              Las reclamaciones relacionadas con tus pedidos aparecerán aquí.
            </p>
          </div>
        ) : (
          claims.map((claim) => (
            <div
              key={claim.id}
              className="bg-pure-white rounded-2xl p-4 sm:p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-leaf-green">
                      Reclamo #{claim.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs text-on-surface-variant">
                      Pedido: {claim.orderId}
                    </span>
                  </div>
                  <h3 className="text-base font-headline font-bold text-on-surface mt-0.5">
                    {claim.subject}
                  </h3>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold capitalize inline-flex items-center gap-1 ${
                    claim.status === 'resuelto'
                      ? 'bg-light-green text-forest-green'
                      : claim.status === 'en_revision'
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-warm-orange/15 text-warm-orange'
                  }`}
                >
                  {claim.status === 'resuelto' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  {claim.status.replace('_', ' ')}
                </span>
              </div>

              <p className="text-sm text-on-surface-variant leading-relaxed">
                {claim.description}
              </p>

              <div className="flex items-center justify-between text-xs text-on-surface-variant pt-2 border-t border-surface-container">
                <span>Iniciado por {claim.authorName}</span>
                <span className="tabular-nums">{claim.createdAt}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const DeliveryNoticeComposer: React.FC<{
  session: UserSession;
  orders: Order[];
}> = ({ session, orders }) => {
  const activeOrders = orders.filter(
    (order) => order.status !== 'cancelado' && order.status !== 'completado'
  );
  const [selectedOrderId, setSelectedOrderId] = useState(
    activeOrders[0]?.id || ''
  );
  const [channel, setChannel] = useState<'whatsapp' | 'email'>('whatsapp');
  const [newDeliveryTime, setNewDeliveryTime] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [preparedLink, setPreparedLink] = useState<{
    href: string;
    channel: 'whatsapp' | 'email';
  } | null>(null);

  const order = activeOrders.find((entry) => entry.id === selectedOrderId);
  const hasEmail = Boolean(order?.buyerEmail);

  const handlePrepareNotice = (event: React.FormEvent) => {
    event.preventDefault();
    if (!order || !newDeliveryTime.trim() || !subject.trim() || !description.trim()) {
      return;
    }

    const message = [
      `Hola ${order.buyerName},`,
      `Te contactamos sobre tu pedido #${order.id}.`,
      `Horario anterior: ${order.estimatedDelivery}.`,
      `Nuevo horario de entrega: ${newDeliveryTime.trim()}.`,
      `Asunto: ${subject.trim()}.`,
      `Detalle: ${description.trim()}`,
      `Atentamente, ${session.name}${session.farmName ? ` · ${session.farmName}` : ''}.`,
    ].join('\n\n');

    if (channel === 'email') {
      if (!order.buyerEmail) return;
      const params = new URLSearchParams({ subject: subject.trim(), body: message });
      setPreparedLink({
        href: `mailto:${encodeURIComponent(order.buyerEmail)}?${params.toString()}`,
        channel,
      });
      return;
    }

    const phone = order.buyerPhone.replace(/\D/g, '');
    const whatsappNumber = phone.length === 10 ? `1${phone}` : phone;
    setPreparedLink({
      href: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`,
      channel,
    });
  };

  return (
    <div className="flex flex-col gap-5 max-w-3xl w-full mx-auto">
      <div>
        <h1 className="text-2xl font-headline font-bold text-on-surface">
          Avisar cambio de horario
        </h1>
        <p className="text-xs md:text-sm text-on-surface-variant">
          Prepara un aviso detallado asociado al pedido y envíalo por correo o WhatsApp.
        </p>
      </div>

      {activeOrders.length === 0 ? (
        <div className="bg-surface-container-low rounded-2xl p-8 text-center text-sm text-on-surface-variant">
          No tienes pedidos activos para notificar.
        </div>
      ) : (
        <form
          onSubmit={handlePrepareNotice}
          className="bg-pure-white rounded-2xl p-5 shadow-[0_4px_12px_rgba(27,67,50,0.06)] flex flex-col gap-4"
        >
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface">
            Pedido asociado
            <select
              value={selectedOrderId}
              onChange={(event) => {
                setSelectedOrderId(event.target.value);
                setPreparedLink(null);
              }}
              className="h-11 px-3 rounded-xl bg-surface-container-low text-sm font-normal border border-outline-variant/30"
            >
              {activeOrders.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  #{entry.id} · {entry.buyerName} · {entry.estimatedDelivery}
                </option>
              ))}
            </select>
          </label>

          {order && (
            <div className="rounded-xl bg-surface-container-low p-3 text-xs text-on-surface-variant">
              <p className="font-semibold text-on-surface">
                Cliente: {order.buyerName} · {order.buyerPhone}
              </p>
              <p className="mt-1">
                Correo: {order.buyerEmail || 'No registrado'} · Horario actual: {order.estimatedDelivery}
              </p>
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface">
            Nuevo horario de entrega
            <input
              required
              value={newDeliveryTime}
              onChange={(event) => {
                setNewDeliveryTime(event.target.value);
                setPreparedLink(null);
              }}
              placeholder="Ej. Hoy a las 5:00 p. m."
              className="h-11 px-3.5 rounded-xl bg-surface-container-low text-sm font-normal border border-outline-variant/30"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface">
            Asunto
            <input
              required
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value);
                setPreparedLink(null);
              }}
              placeholder="Ej. Cambio de horario de entrega"
              className="h-11 px-3.5 rounded-xl bg-surface-container-low text-sm font-normal border border-outline-variant/30"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-xs font-semibold text-on-surface">
            Descripción detallada
            <textarea
              required
              rows={4}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setPreparedLink(null);
              }}
              placeholder="Explica por qué cambió el horario, qué debe esperar el cliente y cómo contactarte."
              className="p-3.5 rounded-xl bg-surface-container-low text-sm font-normal border border-outline-variant/30 resize-y"
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-semibold text-on-surface mb-1">
              Enviar por
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setChannel('whatsapp');
                  setPreparedLink(null);
                }}
                className={`h-10 rounded-xl text-xs font-semibold ${
                  channel === 'whatsapp'
                    ? 'bg-forest-green text-pure-white'
                    : 'bg-surface-container text-on-surface'
                }`}
              >
                WhatsApp
              </button>
              <button
                type="button"
                disabled={!hasEmail}
                onClick={() => {
                  setChannel('email');
                  setPreparedLink(null);
                }}
                className={`h-10 rounded-xl text-xs font-semibold disabled:opacity-40 ${
                  channel === 'email'
                    ? 'bg-forest-green text-pure-white'
                    : 'bg-surface-container text-on-surface'
                }`}
              >
                Correo
              </button>
            </div>
            {!hasEmail && (
              <p className="text-[11px] text-on-surface-variant">
                Este pedido no tiene correo registrado; puedes avisar por WhatsApp.
              </p>
            )}
          </fieldset>

          <p className="text-[11px] text-on-surface-variant">
            Se abrirá la aplicación con el mensaje preparado. Confirma el envío allí.
          </p>

          {preparedLink ? (
            <a
              href={preparedLink.href}
              target={preparedLink.channel === 'whatsapp' ? '_blank' : undefined}
              rel={preparedLink.channel === 'whatsapp' ? 'noopener noreferrer' : undefined}
              className="h-11 rounded-xl bg-primary text-pure-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              {preparedLink.channel === 'email' ? (
                <Mail className="w-4 h-4" />
              ) : (
                <BellRing className="w-4 h-4" />
              )}
              {preparedLink.channel === 'email'
                ? 'Abrir correo preparado'
                : 'Abrir WhatsApp preparado'}
            </a>
          ) : (
            <button
              type="submit"
              disabled={!order || (channel === 'email' && !hasEmail)}
              className="h-11 rounded-xl bg-primary text-pure-white text-sm font-semibold disabled:opacity-40"
            >
              Preparar aviso
            </button>
          )}
        </form>
      )}
    </div>
  );
};
