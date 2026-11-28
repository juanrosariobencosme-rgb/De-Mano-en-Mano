import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  FileEdit,
  ImagePlus,
  Leaf,
  LocateFixed,
  MapPin,
  Package,
  Sprout,
  Tag,
  X,
} from 'lucide-react';
import { DR_PROVINCES, getMunicipalitiesByProvince } from '../data/dominicanLocations';
import {
  AVOCADOS_IMAGE_URL,
  COFFEE_CHEESE_IMAGE_URL,
  PLANTAINS_IMAGE_URL,
  TOMATOES_IMAGE_URL,
} from '../data/seedData';
import { IllustrationKind, Product, ProductCategory, UserSession } from '../types';

interface ProducerPublishViewProps {
  session: UserSession;
  onCancel: () => void;
  onPublishProduct: (product: Product) => void;
  onSaveDraft: (message: string) => void;
}

const PHOTO_PRESETS: {
  label: string;
  url: string;
  illustration: IllustrationKind;
}[] = [
  { label: 'Camarones', url: 'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&q=80', illustration: 'shrimp' },
  { label: 'Pescado / Chillo', url: 'https://images.unsplash.com/photo-1534482421-64566f976cfa?auto=format&fit=crop&w=800&q=80', illustration: 'fish' },
  { label: 'Langosta / Pulpo', url: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=800&q=80', illustration: 'lobster' },
  { label: 'Plátanos verdes', url: PLANTAINS_IMAGE_URL, illustration: 'plantains' },
  { label: 'Aguacates Jalao', url: AVOCADOS_IMAGE_URL, illustration: 'avocados' },
  { label: 'Tomates Bugalú', url: TOMATOES_IMAGE_URL, illustration: 'tomatoes' },
  { label: 'Café / Lácteos', url: COFFEE_CHEESE_IMAGE_URL, illustration: 'coffee' },
];

export const ProducerPublishView: React.FC<ProducerPublishViewProps> = ({
  session,
  onCancel,
  onPublishProduct,
  onSaveDraft,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Tubérculos');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('libra');
  const [stock, setStock] = useState('');
  const [province, setProvince] = useState('Espaillat');
  const [municipality, setMunicipality] = useState('Moca');
  const [description, setDescription] = useState('');
  const municipalities = getMunicipalitiesByProvince(province);

  const handleProvinceChange = (newProv: string) => {
    setProvince(newProv);
    const list = getMunicipalitiesByProvince(newProv);
    setMunicipality(list[0] || '');
  };
  const [availability, setAvailability] = useState<'inmediata' | 'programada'>('inmediata');
  const [organic, setOrganic] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string>(PLANTAINS_IMAGE_URL);
  const [illustration, setIllustration] = useState<IllustrationKind>('plantains');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Math.max(1, Number(price) || 25);
    const parsedStock = Math.max(1, Number(stock) || 50);

    const newProduct: Product = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      varietyNote: organic ? 'Cultivo orgánico · Cosecha directa' : 'Cosecha directa del campo',
      category,
      price: parsedPrice,
      unit,
      stock: parsedStock,
      maxStock: Math.max(parsedStock, 100),
      producerId: 'prod-ramon',
      producerName: session.name || 'Don Ramón',
      farmName: session.farmName || 'Finca Moca',
      location: municipality ? `${municipality}, ${province}` : province,
      province,
      rating: 5.0,
      reviewCount: 1,
      organic,
      featured: true,
      tagLabel: organic ? 'Orgánico' : 'Nuevo',
      description:
        description.trim() ||
        'Cosecha fresca recién recolectada directamente de nuestra finca familiar.',
      imageUrl: selectedImage || undefined,
      illustration,
      availability,
      publishedAgo: 'Ahora mismo',
      reviews: [],
    };

    onPublishProduct(newProduct);
  };

  return (
    <div className="flex flex-col gap-5 max-w-2xl w-full mx-auto">

      {/* Intro Banner */}
      <div className="bg-surface-container-low p-4 rounded-2xl flex items-center gap-3.5 shadow-xs">
        <div className="w-11 h-11 rounded-full bg-primary-fixed flex items-center justify-center text-primary shrink-0">
          <Leaf className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-sm font-headline font-bold text-on-surface">
            ¡Comparte tu cosecha!
          </h2>
          <p className="text-xs text-on-surface-variant">
            Llega directo a compradores locales en la República Dominicana.
          </p>
        </div>
      </div>

      <form
        id="publish-product-form"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-on-surface flex items-center justify-between">
            <span>Nombre del producto</span>
            <span className="text-xs text-primary font-medium">Requerido</span>
          </label>
          <div className="relative flex items-center">
            <Sprout className="w-4 h-4 text-outline absolute left-3.5" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Camarones Jumbo de Samaná, Chillo o Pulpo"
              className="w-full h-12 pl-10 pr-4 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-on-surface">Categoría</label>
          <div className="relative flex items-center">
            <Tag className="w-4 h-4 text-outline absolute left-3.5" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="Mariscos">Pescados, camarones, langostas, cangrejos, calamares y moluscos</option>
              <option value="Tubérculos">Tubérculos y Raíces</option>
              <option value="Frutas">Frutas</option>
              <option value="Vegetales">Vegetales</option>
              <option value="Granos">Granos y Cereales</option>
              <option value="Lácteos">Quesos y Lácteos</option>
              <option value="Huevos">Huevos de Campo</option>
            </select>
            <ChevronDown className="w-4 h-4 text-outline absolute right-3.5 pointer-events-none" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-surface">
              Precio (RD$)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-xs font-semibold text-outline">
                RD$
              </span>
              <input
                type="number"
                min={1}
                step="0.5"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="25.00"
                className="w-full h-12 pl-12 pr-4 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-surface">Unidad</label>
            <div className="relative flex items-center">
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full h-12 px-4 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="libra">por libra</option>
                <option value="quintal">por quintal</option>
                <option value="tonelada">por tonelada</option>
                <option value="unidad">por unidad</option>
                <option value="saco">por saco</option>
                <option value="caja">por caja</option>
                <option value="docena">por docena</option>
                <option value="racimo">por racimo</option>
                <option value="kilo">por kilo</option>
                <option value="cartón">por cartón</option>
              </select>
              <ChevronDown className="w-4 h-4 text-outline absolute right-3.5 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-on-surface">
            Cantidad disponible ({unit})
          </label>
          <div className="relative flex items-center">
            <Package className="w-4 h-4 text-outline absolute left-3.5" />
            <input
              type="number"
              min={1}
              required
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder={`Ej. 50 ${unit}`}
              className="w-full h-12 pl-10 pr-4 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-surface">
              Provincia de la cosecha
            </label>
            <div className="relative flex items-center">
              <MapPin className="w-4 h-4 text-outline absolute left-3.5 pointer-events-none" />
              <select
                value={province}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {DR_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-outline absolute right-3.5 pointer-events-none" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-on-surface">
              Municipio / Subprovincia
            </label>
            <div className="relative flex items-center">
              <LocateFixed className="w-4 h-4 text-leaf-green absolute left-3.5 pointer-events-none" />
              <select
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {municipalities.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-outline absolute right-3.5 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-on-surface">
            Descripción detallada
          </label>
          <div className="relative flex">
            <FileEdit className="w-4 h-4 text-outline absolute left-3.5 top-3.5" />
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cuéntanos sobre el cultivo, nivel de madurez, calidad y si usas abono orgánico..."
              className="w-full pl-10 pr-4 py-3 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>
        </div>

        {/* Photos Section */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-on-surface">
            Fotografías de la cosecha
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="grid grid-cols-3 gap-3">
            {selectedImage ? (
              <div className="relative aspect-square rounded-xl overflow-hidden bg-surface-container-high shadow-xs">
                <img
                  src={selectedImage}
                  alt="Vista previa de cosecha"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedImage('')}
                  aria-label="Quitar foto"
                  className="absolute top-1.5 right-1.5 w-6 h-6 bg-inverse-surface/80 text-pure-white rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="aspect-square rounded-xl bg-surface-container-low flex items-center justify-center text-xs text-on-surface-variant p-2 text-center">
                Sin foto seleccionada
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="aspect-square rounded-xl bg-surface-container-low border-2 border-dashed border-outline-variant flex flex-col items-center justify-center gap-1.5 text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
            >
              <Camera className="w-6 h-6 text-primary" />
              <span className="text-xs font-medium">Subir foto</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const idx = PHOTO_PRESETS.findIndex((p) => p.url === selectedImage);
                const next = PHOTO_PRESETS[(idx + 1) % PHOTO_PRESETS.length];
                setSelectedImage(next.url);
                setIllustration(next.illustration);
              }}
              className="aspect-square rounded-xl bg-surface-container-low border-2 border-dashed border-outline-variant flex flex-col items-center justify-center gap-1.5 text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
            >
              <ImagePlus className="w-6 h-6 text-primary" />
              <span className="text-xs font-medium text-center px-1">
                Usar muestra
              </span>
            </button>
          </div>
        </div>

        {/* Organic toggle + Availability */}
        <label className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-on-surface">
              Cultivo orgánico certificado / natural
            </p>
            <p className="text-xs text-on-surface-variant">
              Destaca tu cosecha para compradores orgánicos
            </p>
          </div>
          <input
            type="checkbox"
            checked={organic}
            onChange={(e) => setOrganic(e.target.checked)}
            className="w-5 h-5 accent-primary rounded"
          />
        </label>

        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-on-surface">
            Disponibilidad
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label
              className={`flex items-center gap-3 p-3.5 rounded-xl cursor-pointer border ${
                availability === 'inmediata'
                  ? 'bg-light-green/30 border-leaf-green'
                  : 'bg-surface-container-low border-transparent'
              }`}
            >
              <input
                type="radio"
                name="availability"
                checked={availability === 'inmediata'}
                onChange={() => setAvailability('inmediata')}
                className="accent-primary"
              />
              <div>
                <p className="text-sm font-semibold text-on-surface">Inmediata</p>
                <p className="text-xs text-on-surface-variant">Listo para despachar</p>
              </div>
            </label>

            <label
              className={`flex items-center gap-3 p-3.5 rounded-xl cursor-pointer border ${
                availability === 'programada'
                  ? 'bg-light-green/30 border-leaf-green'
                  : 'bg-surface-container-low border-transparent'
              }`}
            >
              <input
                type="radio"
                name="availability"
                checked={availability === 'programada'}
                onChange={() => setAvailability('programada')}
                className="accent-primary"
              />
              <div>
                <p className="text-sm font-semibold text-on-surface">Programada</p>
                <p className="text-xs text-on-surface-variant">Próximos días</p>
              </div>
            </label>
          </div>
        </div>

        {/* Responsive Sticky Bottom Bar */}
        <div className="sticky bottom-0 -mx-3.5 sm:mx-0 sm:rounded-2xl bg-surface/95 backdrop-blur-xl p-4 border-t sm:border border-outline-variant/30 flex items-center gap-3 z-30 pb-safe mt-2">
          <button
            type="button"
            onClick={() => onSaveDraft('Borrador guardado exitosamente en tu finca.')}
            className="flex-1 h-12 rounded-xl bg-surface-container text-on-surface text-sm font-semibold hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            Guardar borrador
          </button>
          <button
            type="submit"
            className="flex-1 h-12 rounded-xl bg-primary text-pure-white text-sm font-semibold shadow-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Publicar producto</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
