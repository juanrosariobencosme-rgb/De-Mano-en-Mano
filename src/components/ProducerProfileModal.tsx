import React from 'react';
import {
  BadgeCheck,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import { Producer, Product } from '../types';
import { formatCurrencyCompact } from '../utils/format';
import { MediaCard } from './MediaCard';

interface ProducerProfileModalProps {
  producer: Producer | null;
  products: Product[];
  onClose: () => void;
  onSelectProduct: (productId: string) => void;
  onStartChat: (producer: Producer) => void;
}

export const ProducerProfileModal: React.FC<ProducerProfileModalProps> = ({
  producer,
  products,
  onClose,
  onSelectProduct,
  onStartChat,
}) => {
  if (!producer) return null;

  const producerProducts = products
    .filter((p) => p.producerId === producer.id && !p.paused)
    .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));

  const topSelling = producerProducts.slice(0, 3);

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${producer.farmName}`}
      onClick={onClose}
    >
      <div
        className="bg-surface-container-lowest w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[88vh] overflow-y-auto flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-outline-variant/50 rounded-full mx-auto -mt-1 mb-1 shrink-0 sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {producer.avatarUrl ? (
              <img
                src={producer.avatarUrl}
                alt={producer.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover shadow-sm shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-primary text-pure-white font-headline font-bold text-lg flex items-center justify-center shrink-0">
                {producer.initials}
              </div>
            )}
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-headline font-bold text-on-surface">
                  {producer.farmName}
                </h2>
                {producer.verified && (
                  <BadgeCheck className="w-5 h-5 text-leaf-green shrink-0" />
                )}
              </div>
              <p className="text-sm text-on-surface-variant">{producer.name}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant mt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-leaf-green" />
                  {producer.location}
                </span>
                {producer.distanceKm > 0 && <span>{producer.distanceKm} km</span>}
                {producer.reviewCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-medium text-on-surface tabular-nums">
                    <Star className="w-3.5 h-3.5 text-warm-orange fill-warm-orange" />
                    {producer.rating} ({producer.reviewCount})
                  </span>
                ) : (
                  <span>Sin reseñas</span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar perfil"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contact & Freight Availability */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {producer.phone && (
          <a
            href={`tel:${producer.phone}`}
            className="bg-surface-container-low hover:bg-surface-container rounded-xl p-3.5 flex items-center gap-3 transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-pure-white text-forest-green flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-on-surface-variant">Teléfono directo</p>
              <p className="text-sm font-semibold text-on-surface tabular-nums truncate">
                {producer.phone}
              </p>
            </div>
          </a>
          )}

          <div
            className={`rounded-xl p-3.5 flex items-center gap-3 ${
              producer.hasFreight
                ? 'bg-light-green/45 text-forest-green'
                : 'bg-surface-container-low text-on-surface'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                producer.hasFreight
                  ? 'bg-forest-green text-pure-white'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
            >
              <Truck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] opacity-80">Servicio de flete</p>
              <p className="text-sm font-semibold truncate">
                {producer.hasFreight === undefined
                  ? 'Por coordinar'
                  : producer.hasFreight
                  ? 'Sí tiene flete'
                  : 'No tiene flete'}
              </p>
            </div>
          </div>
        </div>

        {producer.freightNote && (
          <p className="text-xs text-on-surface-variant -mt-2 px-1">
            {producer.freightNote}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            onClose();
            onStartChat(producer);
          }}
          className="w-full h-11 rounded-xl bg-forest-green hover:bg-primary text-pure-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Chatear con {producer.name.split(' ').slice(0, 2).join(' ')}</span>
        </button>

        {(producer.specialty || producer.bio) && (
          <div className="bg-surface-container-low rounded-xl p-4">
            {producer.specialty && (
              <p className="text-xs font-semibold text-leaf-green mb-1">
                {producer.specialty}
              </p>
            )}
            {producer.bio && (
              <p className="text-sm text-on-surface-variant leading-relaxed">
                {producer.bio}
              </p>
            )}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-headline font-bold text-on-surface flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-leaf-green" />
              <span>Productos que más vende</span>
            </h3>
            <span className="text-xs text-on-surface-variant tabular-nums">
              {producerProducts.length} activos
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(topSelling.length > 0 ? topSelling : producerProducts).map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectProduct(item.id);
                }}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low hover:bg-light-green/40 transition-colors text-left cursor-pointer"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                  <MediaCard
                    imageUrl={item.imageUrl}
                    illustration={item.illustration}
                    alt={item.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-on-surface truncate">
                    #{idx + 1} · {item.name}
                  </p>
                  <p className="text-xs text-on-surface-variant tabular-nums">
                    {item.soldCount || 0} {item.unit} vendidas ·{' '}
                    <span className="font-bold text-leaf-green">
                      {formatCurrencyCompact(item.price)}
                    </span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
