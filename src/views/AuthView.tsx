import React, { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Sprout,
  Tractor,
  Truck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { DR_PROVINCES, getMunicipalitiesByProvince } from '../data/dominicanLocations';
import { UserRole, UserSession } from '../types';

const REGISTERED_ACCOUNTS_KEY = 'mano_a_mano_accounts_v1';

function loadSavedAccount(identifier: string): UserSession | null {
  try {
    const raw = localStorage.getItem(REGISTERED_ACCOUNTS_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw) as UserSession[];
    const q = identifier.trim().toLowerCase();
    return (
      list.find(
        (acc) =>
          acc.email.toLowerCase() === q ||
          acc.phone.replace(/\D/g, '') === q.replace(/\D/g, '')
      ) || null
    );
  } catch {
    return null;
  }
}

function saveAccount(session: UserSession) {
  try {
    const raw = localStorage.getItem(REGISTERED_ACCOUNTS_KEY);
    const list: UserSession[] = raw ? (JSON.parse(raw) as UserSession[]) : [];
    const next = [
      session,
      ...list.filter(
        (acc) => acc.email.toLowerCase() !== session.email.toLowerCase()
      ),
    ];
    localStorage.setItem(REGISTERED_ACCOUNTS_KEY, JSON.stringify(next.slice(0, 20)));
  } catch {
    // Ignore storage errors
  }
}

/* ==================== DEDICATED LOGIN VIEW ==================== */
interface LoginViewProps {
  onAuthenticate: (session: UserSession) => void;
  onGoToRegister: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onAuthenticate,
  onGoToRegister,
}) => {
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = loginIdentifier.trim();
    const matched = loadSavedAccount(trimmed);
    if (matched) {
      onAuthenticate({ ...matched, isAuthenticated: true });
      return;
    }

    const isProducerEmail =
      trimmed.toLowerCase().includes('finca') ||
      trimmed.toLowerCase().includes('ramon') ||
      trimmed.toLowerCase().includes('productor');

    const nextSession: UserSession = isProducerEmail
      ? {
          isAuthenticated: true,
          role: 'producer',
          name: 'Don Ramón Pérez',
          email: trimmed || 'ramon@fincamoca.do',
          phone: '809-555-2410',
          location: 'Moca, Espaillat',
          farmName: 'Finca Moca',
          hasFreight: true,
          freightNote: 'Camión refrigerado hacia todo el Cibao y Santo Domingo',
        }
      : {
          isAuthenticated: true,
          role: 'buyer',
          name: 'María Rodríguez',
          email: trimmed || 'maria@manoamano.do',
          phone: '829-555-1234',
          location: 'Santo Domingo de Guzmán, Distrito Nacional',
        };

    onAuthenticate(nextSession);
  };

  const handleGoogleContinue = () => {
    onAuthenticate({
      isAuthenticated: true,
      role: 'buyer',
      name: 'María Rodríguez',
      email: 'juanrosariobencosme@gmail.com',
      phone: '809-555-2026',
      location: 'Santo Domingo de Guzmán, Distrito Nacional',
    });
  };

  return (
    <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center py-4 sm:py-8">
      <div className="bg-pure-white rounded-2xl p-5 sm:p-6 shadow-[0_4px_16px_rgba(27,67,50,0.06)] flex flex-col gap-4">
        {/* Cabecera compacta con logo oficial */}
        <div className="flex flex-col items-center text-center">
          <img
            src="/logo-de-mano-en-mano.jpg"
            alt="De Mano en Mano Marketplace"
            className="w-48 max-w-[200px] h-auto max-h-24 object-contain mb-2.5 rounded-lg drop-shadow-xs"
          />
          <h1 className="text-xl font-headline font-bold text-on-surface tracking-tight">
            ¡Hola de nuevo!
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
            Ingresa con tu correo o teléfono para continuar
          </p>
        </div>

        {/* Formulario de Inicio de Sesión */}
        <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-headline font-semibold text-on-surface">
              Correo electrónico o teléfono
            </label>
            <div className="relative flex items-center">
              <Mail className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                required
                autoComplete="email"
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="ej. usuario@correo.do o 809-555-0123"
                className="w-full h-11 bg-surface-container-low pl-10 pr-4 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-headline font-semibold text-on-surface">
              Contraseña
            </label>
            <div className="relative flex items-center">
              <Lock className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none" />
              <input
                type={showLoginPwd ? 'text' : 'password'}
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 bg-surface-container-low pl-10 pr-11 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowLoginPwd((v) => !v)}
                className="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1.5 cursor-pointer"
                aria-label="Mostrar u ocultar contraseña"
              >
                {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-11 bg-forest-green text-pure-white rounded-xl font-headline font-bold text-sm hover:bg-primary transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer mt-0.5"
          >
            <span>Entrar a mi cuenta</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Separador */}
        <div className="relative flex items-center">
          <div className="flex-grow border-t border-outline-variant/30" />
          <span className="flex-shrink mx-3 text-xs text-on-surface-variant">
            o continúa con
          </span>
          <div className="flex-grow border-t border-outline-variant/30" />
        </div>

        <button
          type="button"
          onClick={handleGoogleContinue}
          className="w-full h-11 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-xl font-headline font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              fill="#EA4335"
            />
          </svg>
          <span>Continuar con Google</span>
        </button>

        {/* Acceso directo a Registro */}
        <div className="pt-3 border-t border-surface-container flex items-center justify-between gap-2 text-xs">
          <span className="text-on-surface-variant">¿No tienes cuenta?</span>
          <button
            type="button"
            onClick={onGoToRegister}
            className="px-3.5 py-2 rounded-xl bg-light-green text-forest-green hover:bg-secondary-container font-headline font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Regístrate aquí</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== DEDICATED REGISTER VIEW ==================== */
interface RegisterViewProps {
  onAuthenticate: (session: UserSession) => void;
  onGoToLogin: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  onAuthenticate,
  onGoToLogin,
}) => {
  const [role, setRole] = useState<UserRole>('producer');
  const [name, setName] = useState('');
  const [farmName, setFarmName] = useState('');
  const [province, setProvince] = useState('Espaillat');
  const [municipality, setMunicipality] = useState('Moca');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [hasFreight, setHasFreight] = useState(true);
  const [freightNote, setFreightNote] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const municipalities = getMunicipalitiesByProvince(province);

  const handleProvinceChange = (newProv: string) => {
    setProvince(newProv);
    const list = getMunicipalitiesByProvince(newProv);
    setMunicipality(list[0] || '');
  };

  const getStrength = (val: string) => {
    if (!val) return { score: 0, label: 'Mínimo 8 caracteres', color: 'text-on-surface-variant' };
    let score = 0;
    if (val.length >= 6) score++;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[0-9]/.test(val)) score++;
    if (/[^A-Za-z0-9]/.test(val)) score++;
    if (score <= 1) return { score: 1, label: 'Seguridad básica', color: 'text-warm-orange' };
    if (score === 2) return { score: 2, label: 'Aceptable', color: 'text-warm-orange' };
    if (score === 3) return { score: 3, label: 'Buena seguridad', color: 'text-leaf-green' };
    return { score: 4, label: '¡Contraseña muy segura!', color: 'text-forest-green' };
  };

  const strength = getStrength(password);

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) return;
    const formattedLocation = municipality ? `${municipality}, ${province}` : province;
    const newSession: UserSession =
      role === 'producer'
        ? {
            isAuthenticated: true,
            role: 'producer',
            name: name.trim() || 'Don Pedro Ramírez',
            email: email.trim() || 'usuario@manoamano.do',
            phone: phone.trim() || '809-555-0140',
            location: formattedLocation,
            farmName: farmName.trim() || 'Finca La Esperanza',
            hasFreight,
            freightNote: hasFreight
              ? freightNote.trim() || `Flete disponible en ${province}`
              : 'Solo retiro en finca o transporte coordinado aparte',
          }
        : {
            isAuthenticated: true,
            role: 'buyer',
            name: name.trim() || 'Laura Gómez',
            email: email.trim() || 'usuario@manoamano.do',
            phone: phone.trim() || '809-555-0140',
            location: formattedLocation,
          };
    saveAccount(newSession);
    onAuthenticate(newSession);
  };

  const handleGoogleRegister = () => {
    const formattedLocation = municipality ? `${municipality}, ${province}` : province;
    const newSession: UserSession =
      role === 'producer'
        ? {
            isAuthenticated: true,
            role: 'producer',
            name: 'Don Ramón Pérez',
            email: 'juanrosariobencosme@gmail.com',
            phone: '809-555-2026',
            location: formattedLocation,
            farmName: farmName.trim() || 'Finca Moca',
            hasFreight,
            freightNote: hasFreight
              ? freightNote.trim() || `Flete disponible en ${province}`
              : 'Solo retiro en finca',
          }
        : {
            isAuthenticated: true,
            role: 'buyer',
            name: 'María Rodríguez',
            email: 'juanrosariobencosme@gmail.com',
            phone: '809-555-2026',
            location: formattedLocation,
          };
    saveAccount(newSession);
    onAuthenticate(newSession);
  };

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col gap-4 py-2 sm:py-4">
      {/* Brand Header con logo oficial */}
      <div className="flex flex-col items-center text-center">
        <img
          src="/logo-de-mano-en-mano.jpg"
          alt="De Mano en Mano Marketplace"
          className="w-52 max-w-[220px] h-auto max-h-24 object-contain mb-2 rounded-lg drop-shadow-xs"
        />
        <h1 className="text-xl sm:text-2xl font-headline font-extrabold text-on-surface tracking-tight">
          Únete a Mano a Mano
        </h1>
        <p className="text-xs md:text-sm text-on-surface-variant mt-1">
          El mercado agrícola directo y justo de la República Dominicana
        </p>
      </div>

      {/* Role Selector */}
      <div>
        <label className="text-xs font-headline font-bold text-on-surface-variant block mb-2">
          Selecciona tu perfil en la plataforma
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole('producer')}
            className={`p-3.5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between cursor-pointer ${
              role === 'producer'
                ? 'border-forest-green bg-light-green/30 shadow-xs'
                : 'border-outline-variant/50 bg-pure-white hover:border-forest-green/40'
            }`}
          >
            <div className="flex items-center justify-between w-full mb-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  role === 'producer'
                    ? 'bg-forest-green text-light-green'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                <Tractor className="w-5 h-5" />
              </div>
              {role === 'producer' && (
                <CheckCircle2 className="w-5 h-5 text-forest-green" />
              )}
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-forest-green">
                Soy Productor
              </p>
              <p className="text-[11px] leading-4 text-on-surface-variant mt-0.5">
                Vendo cosechas y productos directamente
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole('buyer')}
            className={`p-3.5 rounded-2xl border-2 text-left transition-all flex flex-col justify-between cursor-pointer ${
              role === 'buyer'
                ? 'border-forest-green bg-light-green/30 shadow-xs'
                : 'border-outline-variant/50 bg-pure-white hover:border-forest-green/40'
            }`}
          >
            <div className="flex items-center justify-between w-full mb-2">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  role === 'buyer'
                    ? 'bg-forest-green text-light-green'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                <ShoppingCart className="w-5 h-5" />
              </div>
              {role === 'buyer' && (
                <CheckCircle2 className="w-5 h-5 text-forest-green" />
              )}
            </div>
            <div>
              <p className="font-headline font-bold text-sm text-on-surface">
                Soy Comprador
              </p>
              <p className="text-[11px] leading-4 text-on-surface-variant mt-0.5">
                Compro cosechas al por mayor o detalle
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Registration Form */}
      <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-headline font-semibold text-on-surface">
            Nombre completo
          </label>
          <div className="relative flex items-center">
            <BadgeCheck className="w-4 h-4 text-on-surface-variant absolute left-3.5" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                role === 'producer'
                  ? 'ej. Don Pedro Ramírez'
                  : 'ej. Laura Gómez'
              }
              className="w-full h-11 bg-surface-container-low pl-10 pr-4 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
            />
          </div>
        </div>

        {role === 'producer' && (
          <div className="flex flex-col gap-1">
            <label className="text-xs font-headline font-semibold text-on-surface">
              Nombre de tu finca o parcela
            </label>
            <div className="relative flex items-center">
              <Sprout className="w-4 h-4 text-on-surface-variant absolute left-3.5" />
              <input
                type="text"
                required
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                placeholder="ej. Finca La Esperanza"
                className="w-full h-11 bg-surface-container-low pl-10 pr-4 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
              />
            </div>
          </div>
        )}

        {/* Provincia & Subprovincia / Municipio (All 32 provinces) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-headline font-semibold text-on-surface">
              Provincia
            </label>
            <div className="relative flex items-center">
              <MapPin className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none" />
              <select
                value={province}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className="w-full h-11 bg-surface-container-low pl-10 pr-3 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green outline-none"
              >
                {DR_PROVINCES.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-headline font-semibold text-on-surface">
              Municipio / Subprovincia
            </label>
            <div className="relative flex items-center">
              <Building2 className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none" />
              <select
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                className="w-full h-11 bg-surface-container-low pl-10 pr-3 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green outline-none"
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

        <div className="flex flex-col gap-1">
          <label className="text-xs font-headline font-semibold text-on-surface">
            Correo electrónico
          </label>
          <div className="relative flex items-center">
            <Mail className="w-4 h-4 text-on-surface-variant absolute left-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ejemplo@productor.do"
              className="w-full h-11 bg-surface-container-low pl-10 pr-4 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-headline font-semibold text-on-surface">
            Teléfono / WhatsApp
          </label>
          <div className="relative flex items-center">
            <Phone className="w-4 h-4 text-on-surface-variant absolute left-3.5" />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (809) 000-0000"
              className="w-full h-11 bg-surface-container-low pl-10 pr-4 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
            />
          </div>
        </div>

        {/* Disponibilidad de Flete (solo para productores) */}
        {role === 'producer' && (
          <div className="flex flex-col gap-2">
            <label className="text-xs font-headline font-semibold text-on-surface">
              ¿Cuenta con servicio de flete?
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setHasFreight(true)}
                className={`h-11 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  hasFreight
                    ? 'border-forest-green bg-light-green/45 text-forest-green'
                    : 'border-outline-variant/40 bg-surface-container-low text-on-surface-variant'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>Sí, tengo flete</span>
              </button>
              <button
                type="button"
                onClick={() => setHasFreight(false)}
                className={`h-11 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  !hasFreight
                    ? 'border-forest-green bg-surface-container text-on-surface'
                    : 'border-outline-variant/40 bg-surface-container-low text-on-surface-variant'
                }`}
              >
                <span>No tengo flete</span>
              </button>
            </div>
            {hasFreight && (
              <input
                type="text"
                value={freightNote}
                onChange={(e) => setFreightNote(e.target.value)}
                placeholder="Ej. Entregas en camión propio en todo el Cibao"
                className="w-full h-10 bg-surface-container-low px-3.5 rounded-xl text-xs text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
              />
            )}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-center text-xs">
            <label className="font-headline font-semibold text-on-surface">
              Crea tu contraseña
            </label>
            <span className={`font-medium ${strength.color}`}>
              {strength.label}
            </span>
          </div>
          <div className="relative flex items-center">
            <Lock className="w-4 h-4 text-on-surface-variant absolute left-3.5" />
            <input
              type={showPwd ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 bg-surface-container-low pl-10 pr-11 rounded-xl text-sm text-on-surface border border-outline-variant/30 focus:border-forest-green focus:bg-pure-white outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-3 text-on-surface-variant hover:text-on-surface p-1 cursor-pointer"
              aria-label="Mostrar contraseña"
            >
              {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mt-1">
            {[1, 2, 3, 4].map((bar) => (
              <div
                key={bar}
                className={`h-1 rounded-full transition-colors ${
                  strength.score >= bar
                    ? strength.score >= 3
                      ? 'bg-leaf-green'
                      : 'bg-warm-orange'
                    : 'bg-outline-variant/40'
                }`}
              />
            ))}
          </div>
        </div>

        <label className="flex items-start gap-2.5 mt-1 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            required
            className="mt-0.5 rounded text-forest-green accent-forest-green w-4 h-4"
          />
          <span className="text-xs text-on-surface-variant leading-4">
            Acepto los Términos del Servicio y el compromiso de{' '}
            <strong className="text-forest-green">
              Comercio Justo Dominicano
            </strong>{' '}
            de Mano a Mano.
          </span>
        </label>

        <button
          type="submit"
          className="w-full py-3 bg-forest-green text-pure-white rounded-xl font-headline font-bold text-sm hover:bg-primary transition-colors flex flex-col items-center justify-center shadow-sm mt-1 cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <span>
              {role === 'producer'
                ? 'Crear Cuenta de Productor'
                : 'Crear Cuenta de Comprador'}
            </span>
            <UserCheck className="w-4 h-4" />
          </span>
          <span className="text-[11px] font-normal text-light-green/90 mt-0.5">
            Acceso inmediato a tu panel principal
          </span>
        </button>
      </form>

      {/* Separador */}
      <div className="relative flex py-1 items-center">
        <div className="flex-grow border-t border-outline-variant/30" />
        <span className="flex-shrink mx-3 text-xs text-on-surface-variant">
          o regístrate con
        </span>
        <div className="flex-grow border-t border-outline-variant/30" />
      </div>

      <button
        type="button"
        onClick={handleGoogleRegister}
        className="w-full h-11 bg-pure-white hover:bg-surface-container border border-outline-variant/40 text-on-surface rounded-xl font-headline font-semibold text-sm transition-colors flex items-center justify-center gap-2.5 shadow-xs cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            fill="#EA4335"
          />
        </svg>
        <span>Registrarse con Google</span>
      </button>

      {/* Enlace de retorno al Login */}
      <div className="flex justify-center items-center gap-1.5 text-sm">
        <span className="text-on-surface-variant">¿Ya tienes una cuenta?</span>
        <button
          type="button"
          onClick={onGoToLogin}
          className="font-headline font-bold text-leaf-green hover:underline cursor-pointer"
        >
          Inicia sesión aquí
        </button>
      </div>

      {/* Community Guarantee Card */}
      <div className="bg-surface-container-low border border-outline-variant/30 p-4 rounded-2xl flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-light-green/70 text-forest-green flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-headline font-bold text-forest-green">
            Garantía Mano a Mano
          </p>
          <p className="text-xs text-on-surface-variant mt-0.5 leading-4">
            Comercio 100% transparente sin intermediarios innecesarios. Pagos seguros y productos frescos directo del campo dominicano.
          </p>
        </div>
      </div>
    </div>
  );
};
