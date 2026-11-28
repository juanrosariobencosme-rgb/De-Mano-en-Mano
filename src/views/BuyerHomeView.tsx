import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Egg,
  Fish,
  Heart,
  Leaf,
  Plus,
  Search,
  SlidersHorizontal,
  Sprout,
  Star,
  Wheat,
} from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/seedData';
import { Producer, Product, ProductCategory, UserSession } from '../types';
import { formatCurrencyCompact } from '../utils/format';
import { MediaCard } from '../components/MediaCard';

interface BuyerHomeViewProps {
  session: UserSession;
  products: Product[];
  producers: Producer[];
  favorites: string[];
  onToggleFavorite: (productId: string) => void;
  onAddToCart: (productId: string, qty?: number) => void;
  onSelectProduct: (productId: string) => void;
  onNavigateExplore: (category?: ProductCategory | 'Todos', search?: string) => void;
  onOpenProducer: (producer: Producer) => void;
}

export const BuyerHomeView: React.FC<BuyerHomeViewProps> = ({
  session,
  products,
  producers,
  favorites,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onNavigateExplore,
  onOpenProducer,
}) => {
  const [searchInput, setSearchInput] = useState('');

  const featuredProducts = products
    .filter((p) => !p.paused && p.stock > 0 && p.featured)
    .slice(0, 4);

  const comboOffer = products.find((p) => p.id === 'combo-sancochero');
  const recommendedProducers = producers.slice(0, 2);

  const categories: {
    label: string;
    target: ProductCategory;
    icon: React.ReactNode;
  }[] = [
    { label: 'Mariscos', target: 'Mariscos', icon: <Fish className="w-5 h-5 text-sky-600" /> },
    { label: 'Tubérculos', target: 'Tubérculos', icon: <Sprout className="w-5 h-5" /> },
    { label: 'Frutas', target: 'Frutas', icon: <Sprout className="w-5 h-5" /> },
    { label: 'Vegetales', target: 'Vegetales', icon: <Leaf className="w-5 h-5" /> },
    { label: 'Granos', target: 'Granos', icon: <Wheat className="w-5 h-5" /> },
    { label: 'Lácteos', target: 'Lácteos', icon: <BadgeCheck className="w-5 h-5" /> },
    { label: 'Huevos', target: 'Huevos', icon: <Egg className="w-5 h-5" /> },
  ];

  const firstName = session.name.split(' ')[0] || 'María';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigateExplore('Todos', searchInput.trim());
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Greeting & Search */}
      <section className="flex flex-col gap-3.5">
        <div>
          <div className="flex items-center gap-2 text-xs text-on-surface-variant mb-1">
            <span>Bienvenida de nuevo</span>
            <span aria-hidden="true">·</span>
            <span className="text-leaf-green font-medium">Comercio local verificado</span>
          </div>
          <h1 className="text-2xl font-headline font-bold text-on-background tracking-tight">
            ¡Hola, {firstName}!
          </h1>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="relative flex items-center w-full"
        >
          <Search className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar camarones, lambí, pulpo, chillo, plátanos..."
            className="w-full h-11 pl-10 pr-11 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-leaf-green/40 transition-all"
          />
          <button
            type="button"
            onClick={() => onNavigateExplore('Todos', searchInput.trim())}
            aria-label="Abrir filtros del catálogo"
            className="absolute right-1.5 w-8 h-8 rounded-lg bg-leaf-green text-pure-white flex items-center justify-center hover:bg-primary transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* Hero Banner */}
      <section className="relative w-full rounded-2xl overflow-hidden shadow-md min-h-[196px] sm:min-h-[230px] flex items-end">
        <img
          src={HERO_IMAGE_URL}
          alt="Finca agrícola dominicana con plantaciones de plátanos y aguacates al atardecer"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/45 to-transparent" />
        <div className="relative z-10 p-5 flex flex-col items-start gap-2">
          <span className="text-xs font-semibold tracking-wide text-secondary-fixed">
            Cosecha Directa · República Dominicana
          </span>
          <h2 className="text-xl font-headline font-bold text-pure-white leading-tight">
            Productos frescos, directamente de nuestros productores
          </h2>
          <button
            type="button"
            onClick={() => onNavigateExplore('Todos')}
            className="mt-1 px-4 py-2 rounded-xl bg-pure-white text-primary text-xs font-semibold hover:bg-light-green transition-colors shadow-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Explorar productos</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Popular Categories */}
      <section aria-labelledby="cat-heading">
        <div className="flex items-center justify-between mb-3">
          <h3 id="cat-heading" className="text-lg font-headline font-bold text-on-background">
            Categorías populares
          </h3>
          <button
            type="button"
            onClick={() => onNavigateExplore('Todos')}
            className="text-sm font-medium text-leaf-green hover:underline cursor-pointer"
          >
            Ver todo
          </button>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {categories.map((cat) => (
            <button
              key={cat.label}
              type="button"
              onClick={() => onNavigateExplore(cat.target)}
              className="flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-xl bg-surface-container-low hover:bg-light-green/70 transition-colors group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full bg-light-green text-leaf-green group-hover:bg-leaf-green group-hover:text-pure-white flex items-center justify-center transition-colors">
                {cat.icon}
              </div>
              <span className="text-[11px] font-medium text-on-surface whitespace-nowrap">
                {cat.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section aria-labelledby="featured-heading">
        <div className="flex items-center justify-between mb-3">
          <h3 id="featured-heading" className="text-lg font-headline font-bold text-on-background">
            Productos destacados
          </h3>
          <button
            type="button"
            onClick={() => onNavigateExplore('Todos')}
            className="text-sm font-medium text-leaf-green hover:underline cursor-pointer"
          >
            Ver todos
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {featuredProducts.map((product) => {
            const isFav = favorites.includes(product.id);
            return (
              <article
                key={product.id}
                className="flex flex-col bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_4px_12px_rgba(27,67,50,0.06)] hover:-translate-y-0.5 hover:shadow-md transition-all"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="w-full h-full block cursor-pointer"
                    aria-label={`Ver detalle de ${product.name}`}
                  >
                    <MediaCard
                      imageUrl={product.imageUrl}
                      illustration={product.illustration}
                      alt={product.name}
                      className="w-full h-full"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(product.id)}
                    aria-label={isFav ? `Quitar ${product.name} de favoritos` : `Agregar ${product.name} a favoritos`}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-pure-white/90 backdrop-blur-sm flex items-center justify-center shadow-sm transition-transform active:scale-90 cursor-pointer ${
                      isFav ? 'text-warm-orange' : 'text-leaf-green'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFav ? 'fill-warm-orange' : ''}`} />
                  </button>
                  {product.tagLabel && (
                    <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-primary/85 text-pure-white text-[11px] font-medium">
                      {product.tagLabel}
                    </span>
                  )}
                </div>

                <div className="p-3.5 flex flex-col flex-1 justify-between gap-3">
                  <div>
                    <p className="text-xs text-on-surface-variant truncate">
                      {product.producerName} · {product.province}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      className="text-left w-full cursor-pointer"
                    >
                      <h4 className="text-sm md:text-base font-headline font-bold text-on-background line-clamp-1 mt-0.5 hover:text-leaf-green transition-colors">
                        {product.name}
                      </h4>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="tabular-nums">
                      <span className="text-base font-headline font-bold text-leaf-green">
                        {formatCurrencyCompact(product.price)}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        {' '}
                        / {product.unit === 'libra' ? 'lb' : product.unit === 'unidad' ? 'un' : product.unit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToCart(product.id, 1)}
                      aria-label={`Agregar ${product.name} al carrito`}
                      className="w-9 h-9 rounded-xl bg-leaf-green text-pure-white flex items-center justify-center hover:bg-primary active:scale-95 transition-all cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Special Offer + Recommended Producers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {comboOffer && (
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-headline font-bold text-on-background">
                Ofertas especiales
              </h3>
              <span className="text-xs font-medium text-warm-orange inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Termina pronto
              </span>
            </div>
            <div className="flex-1 bg-secondary-container/45 p-5 rounded-2xl flex items-center justify-between gap-4 shadow-sm">
              <div className="flex flex-col gap-1.5 flex-1">
                <span className="text-xs font-semibold text-warm-orange">
                  Ahorra 20% en canasta directa
                </span>
                <h4 className="text-lg font-headline font-bold text-on-background">
                  {comboOffer.name}
                </h4>
                <p className="text-sm text-on-surface-variant">
                  {comboOffer.varietyNote}
                </p>
                <div className="flex items-center gap-3 mt-1 tabular-nums">
                  <span className="text-xl font-headline font-bold text-leaf-green">
                    {formatCurrencyCompact(comboOffer.price)}
                  </span>
                  {comboOffer.originalPrice && (
                    <span className="text-sm text-outline line-through">
                      {formatCurrencyCompact(comboOffer.originalPrice)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => onAddToCart(comboOffer.id, 1)}
                    className="px-4 py-2 rounded-xl bg-primary text-pure-white text-xs font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                  >
                    Agregar combo
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(comboOffer.id)}
                    className="px-3 py-2 rounded-xl bg-pure-white/80 text-primary text-xs font-semibold hover:bg-pure-white transition-colors cursor-pointer"
                  >
                    Ver contenido
                  </button>
                </div>
              </div>
              <div className="w-28 h-28 md:w-32 md:h-32 rounded-xl overflow-hidden shadow-sm shrink-0">
                <MediaCard
                  imageUrl={comboOffer.imageUrl}
                  illustration={comboOffer.illustration}
                  alt={comboOffer.name}
                  className="w-full h-full"
                />
              </div>
            </div>
          </div>
        )}

        <div className={`${comboOffer ? 'lg:col-span-5' : 'lg:col-span-12'} flex flex-col`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-headline font-bold text-on-background">
              Productores recomendados
            </h3>
            <button
              type="button"
              onClick={() => onNavigateExplore('Todos')}
              className="text-sm font-medium text-leaf-green hover:underline cursor-pointer"
            >
              Ver todos
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3.5 flex-1">
            {recommendedProducers.map((producer) => (
              <div
                key={producer.id}
                className="flex flex-col items-center justify-between bg-surface-container-lowest p-4 rounded-2xl shadow-[0_4px_12px_rgba(27,67,50,0.06)] text-center"
              >
                <div className="flex flex-col items-center">
                  {producer.avatarUrl ? (
                    <img
                      src={producer.avatarUrl}
                      alt={producer.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover mb-2.5 shadow-sm"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-light-green text-forest-green font-headline font-bold text-lg flex items-center justify-center mb-2.5 shadow-sm">
                      {producer.initials}
                    </div>
                  )}
                  <h4 className="text-sm md:text-base font-headline font-bold text-on-background">
                    {producer.name.replace(' Pérez', '').replace(' Rodríguez', '')}
                  </h4>
                  <span className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
                    {producer.province} · {producer.distanceKm} km
                  </span>
                  <div className="flex items-center gap-1 text-xs mt-1.5 mb-3 tabular-nums">
                    <Star className="w-3.5 h-3.5 text-warm-orange fill-warm-orange" />
                    <span className="font-semibold text-on-background">
                      {producer.rating} ({producer.reviewCount})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenProducer(producer)}
                  className="w-full py-2 rounded-xl bg-light-green text-leaf-green text-xs md:text-sm font-semibold hover:bg-leaf-green hover:text-pure-white transition-colors cursor-pointer"
                >
                  Ver perfil
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
