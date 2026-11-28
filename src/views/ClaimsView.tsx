import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, MessageSquareWarning, Plus, ShieldAlert } from 'lucide-react';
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
              Todas tus transacciones y entregas directas se realizan de forma transparente y segura.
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
