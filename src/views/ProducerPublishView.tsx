import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  FileEdit,
  Leaf,
  LocateFixed,
  MapPin,
  Package,
  ScanLine,
  Sprout,
  Tag,
  X,
} from 'lucide-react';
import { DR_PROVINCES, getMunicipalitiesByProvince } from '../data/dominicanLocations';
import { getProductVarieties } from '../data/productVarieties';
import {
  IllustrationKind,
  Product,
  ProductCategory,
  UserSession,
  ProductQualityAssessment,
  ProductQualityGrade,
  WarrantyPolicy,
} from '../types';
import { getWarrantyPolicyDescription, warrantyPolicyOptions } from '../utils/warranty';
import { apiUrl } from '../utils/api';

interface ProducerPublishViewProps {
  session: UserSession;
  onCancel: () => void;
  onPublishProduct: (product: Product) => Promise<void>;
  onSaveDraft: (message: string) => void;
}

export const ProducerPublishView: React.FC<ProducerPublishViewProps> = ({
  session,
  onCancel,
  onPublishProduct,
  onSaveDraft,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [variety, setVariety] = useState('');
  const [customVariety, setCustomVariety] = useState('');
  const [price, setPrice] = useState('');
  const [unit, setUnit] = useState('');
  const [stock, setStock] = useState('');
  const [province, setProvince] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [description, setDescription] = useState('');
  const municipalities = getMunicipalitiesByProvince(province);

  const handleProvinceChange = (newProv: string) => {
    setProvince(newProv);
    setMunicipality('');
  };
  const [availability, setAvailability] = useState<'inmediata' | 'programada'>('inmediata');
  const [organic, setOrganic] = useState(false);
  const [selectedImage, setSelectedImage] = useState('');
  const [illustration, setIllustration] = useState<IllustrationKind>('farm');
  const [warrantyPolicy, setWarrantyPolicy] = useState<WarrantyPolicy | ''>('');
  const [warrantyCustomTerms, setWarrantyCustomTerms] = useState('');
  const [warrantyConsent, setWarrantyConsent] = useState(false);
  const [qualityAssessment, setQualityAssessment] = useState<ProductQualityAssessment | null>(null);
  const [isScanningQuality, setIsScanningQuality] = useState(false);
  const [qualityError, setQualityError] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const varietyOptions = getProductVarieties(name);
  const selectedVariety = variety === '__other__' ? customVariety.trim() : variety;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
      setQualityError('Elige una imagen de hasta 8 MB para revisar la calidad.');
      e.target.value = '';
      return;
    }
    setQualityAssessment(null);
    setQualityError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const image = new Image();
        image.onload = () => {
          const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) {
            setQualityError('No se pudo procesar la foto seleccionada.');
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          const compressedImage = canvas.toDataURL('image/jpeg', 0.68);
          if (compressedImage.length > 1_800_000) {
            setQualityError('La imagen comprimida todavía es demasiado grande. Prueba con otra foto.');
            return;
          }
          setSelectedImage(compressedImage);
        };
        image.onerror = () => setQualityError('No se pudo abrir la imagen seleccionada.');
        image.src = reader.result;
      }
    };
    reader.onerror = () => setQualityError('No se pudo leer la imagen seleccionada.');
    reader.readAsDataURL(file);
  };

  const handleQualityScan = async () => {
    if (!selectedImage || isScanningQuality) return;
    setIsScanningQuality(true);
    setQualityError('');
    setQualityAssessment(null);
    try {
      const response = await fetch(apiUrl('/api/products/quality-scan'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: selectedImage }),
      });
      const result = await response.json() as {
        grade?: ProductQualityGrade;
        reason?: string;
        scannedAt?: string;
        scanToken?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || 'No se pudo completar la revisión visual.');
      }
      if (
        !result.grade ||
        !['alta', 'buena', 'regular', 'mala'].includes(result.grade) ||
        typeof result.reason !== 'string' ||
        typeof result.scanToken !== 'string'
      ) {
        throw new Error('El servicio de IA devolvió una evaluación inválida.');
      }
      setQualityAssessment({
        grade: result.grade,
        reason: result.reason,
        scannedAt: result.scannedAt || new Date().toISOString(),
        scanToken: result.scanToken,
      });
    } catch (error: unknown) {
      setQualityError(
        error instanceof Error ? error.message : 'No se pudo completar la revisión visual.'
      );
    } finally {
      setIsScanningQuality(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPublishing) return;
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);
    if (!category || !selectedVariety || !Number.isFinite(parsedPrice) || parsedPrice <= 0 ||
      !Number.isFinite(parsedStock) || parsedStock <= 0 || !province || !municipality || !unit ||
      !warrantyPolicy || !warrantyConsent ||
      (warrantyPolicy === 'custom' && !warrantyCustomTerms.trim()) ||
      !selectedImage ||
      !qualityAssessment ||
      !['alta', 'buena'].includes(qualityAssessment.grade)) {
      setPublishError('Completa los campos, escanea una foto y acepta la garantía para publicar.');
      return;
    }
    setPublishError('');

    const newProduct: Product = {
      id: `product-${crypto.randomUUID()}`,
      name: name.trim(),
      varietyNote: selectedVariety,
      category,
      price: parsedPrice,
      unit,
      stock: parsedStock,
      maxStock: parsedStock,
      producerId: `producer:${session.email.trim().toLowerCase()}`,
      producerName: session.name,
      producerPhone: session.phone,
      producerAvatarUrl: session.avatarUrl,
      producerDrivers: session.hasFreight ? session.drivers : [],
      producerHasFreight: session.hasFreight,
      producerFreightNote: session.freightNote,
      farmName: session.farmName || session.name,
      location: `${municipality}, ${province}`,
      province,
      rating: 0,
      reviewCount: 0,
      organic,
      featured: false,
      description: description.trim(),
      imageUrl: selectedImage || undefined,
      illustration,
      availability,
      warrantyPolicy,
      warrantyCustomTerms: warrantyPolicy === 'custom' ? warrantyCustomTerms.trim() : undefined,
      producerWarrantyAcceptedAt: new Date().toISOString(),
      qualityAssessment,
      publishedAgo: 'Ahora mismo',
      reviews: [],
    };

    setIsPublishing(true);
    try {
      await onPublishProduct(newProduct);
    } catch (error: unknown) {
      setPublishError(
        error instanceof Error ? error.message : 'No se pudo guardar el producto en el catálogo.'
      );
    } finally {
      setIsPublishing(false);
    }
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
        {publishError && (
          <p role="alert" className="rounded-xl bg-error-container px-4 py-3 text-sm text-error">
            {publishError}
          </p>
        )}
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
              onChange={(e) => {
                setName(e.target.value);
                setVariety('');
                setCustomVariety('');
              }}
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
              onChange={(e) => {
                const nextCategory = e.target.value as ProductCategory | '';
                setCategory(nextCategory);
                setOrganic(false);
                setIllustration(nextCategory === 'Mariscos' ? 'seafood' : 'farm');
              }}
              required
              className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Selecciona una categoría</option>
              <option value="Mariscos">Pescados y mariscos</option>
              <option value="Tubérculos">Tubérculos y Raíces</option>
              <option value="Frutas">Frutas</option>
              <option value="Vegetales">Vegetales</option>
              <option value="Granos">Granos y Cereales</option>
              <option value="Lácteos">Quesos y Lácteos</option>
              <option value="Huevos">Huevos de Campo</option>
              <option value="Ganado">Ganado</option>
            </select>
            <ChevronDown className="w-4 h-4 text-outline absolute right-3.5 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-on-surface">
            Variedad o tipo del producto
          </label>
          <select
            value={variety}
            onChange={(e) => {
              setVariety(e.target.value);
              setCustomVariety('');
            }}
            required
            disabled={!name.trim()}
            className="w-full h-12 px-4 bg-surface-container-low rounded-xl text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
          >
            <option value="">
              {name.trim() ? 'Selecciona una variedad' : 'Primero escribe el nombre del producto'}
            </option>
            {varietyOptions.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
            <option value="__other__">Otra variedad / no aparece</option>
          </select>
          {variety === '__other__' && (
            <input
              type="text"
              required
              value={customVariety}
              onChange={(e) => setCustomVariety(e.target.value)}
              placeholder="Escribe la variedad"
              className="w-full h-12 px-4 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          )}
          <p className="text-xs text-on-surface-variant">
            Las opciones se ajustan al nombre que escribas. Si no encuentras tu variedad, selecciónala como otra y escríbela.
          </p>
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
                required
                className="w-full h-12 px-4 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">Selecciona una unidad</option>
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
                required
                className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">Selecciona una provincia</option>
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
                required
                className="w-full h-12 pl-10 pr-10 bg-surface-container-low rounded-xl text-sm text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">Selecciona un municipio</option>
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
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={category === 'Mariscos'
                ? 'Indica la especie, si proviene del mar o río, su estado y cómo se entrega. No publiques filetes ni carne procesada en esta categoría.'
                : 'Describe el producto, su calidad, origen y forma de entrega.'}
              className="w-full pl-10 pr-4 py-3 bg-surface-container-low rounded-xl text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
            />
          </div>
        </div>

        <section className="rounded-2xl border border-outline-variant/30 bg-pure-white p-4 flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold text-on-surface">Garantía del producto</h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              Elige las condiciones que aceptas ofrecer. El comprador las verá y deberá aceptarlas antes de ordenar.
            </p>
          </div>
          <select
            required
            value={warrantyPolicy}
            onChange={(event) => {
              setWarrantyPolicy(event.target.value as WarrantyPolicy | '');
              setWarrantyConsent(false);
            }}
            className="w-full h-12 px-3 rounded-xl bg-surface-container-low text-sm text-on-surface"
          >
            <option value="">Selecciona una condición</option>
            {warrantyPolicyOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          {warrantyPolicy && (
            <p className="rounded-xl bg-light-green/35 p-3 text-sm text-on-surface">
              {getWarrantyPolicyDescription(warrantyPolicy, warrantyCustomTerms)}
            </p>
          )}
          {warrantyPolicy === 'custom' && (
            <textarea
              required
              rows={3}
              value={warrantyCustomTerms}
              onChange={(event) => setWarrantyCustomTerms(event.target.value)}
              placeholder="Escribe cuándo aplica, qué cubre y cómo se solicita la garantía."
              className="w-full p-3 rounded-xl bg-surface-container-low text-sm text-on-surface resize-y"
            />
          )}
          {warrantyPolicy === 'protection_fee_7_percent' && (
            <p className="text-xs text-amber-900">
              Se añadirá y mostrará un recargo del 7% sobre este producto en el resumen de compra.
            </p>
          )}
          <label className="flex items-start gap-3 rounded-xl bg-surface-container-low p-3 text-sm text-on-surface">
            <input
              type="checkbox"
              required
              checked={warrantyConsent}
              onChange={(event) => setWarrantyConsent(event.target.checked)}
              className="mt-1 h-5 w-5 accent-forest-green"
            />
            <span>Acepto cumplir estas condiciones para este producto y atender los reclamos que correspondan.</span>
          </label>
        </section>

        {/* Photos Section */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-on-surface">
            Fotografías de la cosecha
          </label>
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 flex flex-col gap-2.5">
            <p className="text-sm text-on-surface">
              Revisión visual preliminar con IA. No certifica inocuidad ni calidad interna del alimento.
            </p>
            <p className="text-xs text-on-surface-variant">
              Al escanear, la foto se envía temporalmente a Gemini para evaluarla. No incluyas personas ni documentos.
            </p>
            <button
              type="button"
              onClick={() => void handleQualityScan()}
              disabled={!selectedImage || isScanningQuality}
              className="min-h-11 rounded-xl bg-forest-green px-4 text-sm font-semibold text-pure-white inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <ScanLine className="h-4 w-4" />
              {isScanningQuality ? 'Revisando foto…' : 'Escanear calidad con IA'}
            </button>
            {qualityAssessment && (
              <p className={`rounded-lg p-3 text-sm font-semibold ${
                qualityAssessment.grade === 'alta' || qualityAssessment.grade === 'buena'
                  ? 'bg-light-green text-forest-green'
                  : 'bg-error-container text-error'
              }`}>
                Calidad visual: {qualityAssessment.grade.toUpperCase()} · {qualityAssessment.reason}
                {qualityAssessment.grade === 'regular' || qualityAssessment.grade === 'mala'
                  ? ' · No se puede publicar.'
                  : ' · Puedes publicar.'}
              </p>
            )}
            {qualityError && <p role="alert" className="text-sm text-error">{qualityError}</p>}
          </div>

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
                  onClick={() => {
                    setSelectedImage('');
                    setQualityAssessment(null);
                    setQualityError('');
                  }}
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
            disabled={
              isPublishing ||
              !qualityAssessment ||
              (qualityAssessment.grade !== 'alta' && qualityAssessment.grade !== 'buena') ||
              isScanningQuality
            }
            className="flex-1 h-12 rounded-xl bg-primary text-pure-white text-sm font-semibold shadow-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{isPublishing ? 'Publicando…' : 'Publicar producto'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
