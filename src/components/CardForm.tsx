import React, { useState } from 'react';
import { CreditCard, Check, AlertCircle } from 'lucide-react';

interface CardFormProps {
  onSuccess: () => void;
}

// Simple Luhn check for credit card numbers
const luhnCheck = (num: string) => {
  let sum = 0;
  let shouldDouble = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let digit = parseInt(num.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};

export const CardForm: React.FC<CardFormProps> = ({ onSuccess }) => {
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState(''); // MM/AA
  const [cvv, setCvv] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const cleanNumber = cardNumber.replace(/\s+/g, '');
    if (!/^[0-9]{13,19}$/.test(cleanNumber) || !luhnCheck(cleanNumber)) {
      return 'Número de tarjeta inválido.';
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      return 'Formato de fecha de expiración inválido (MM/AA).';
    }
    if (!/^[0-9]{3,4}$/.test(cvv)) {
      return 'CVV inválido.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const response = await fetch(import.meta.env.VITE_API_URL + '/api/payments/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardNumber: cardNumber.replace(/\s+/g, ''),
          expiry,
          cvv,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Error al procesar el pago.');
      }
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4 bg-surface-container-low rounded-xl">
      <div className="flex items-center gap-2 text-primary">
        <CreditCard className="w-5 h-5" />
        <h3 className="text-sm font-medium">Pago con tarjeta</h3>
      </div>
      {error && (
        <p className="text-sm text-error flex items-center gap-1">
          <AlertCircle className="w-4 h-4" /> {error}
        </p>
      )}
      <input
        type="text"
        placeholder="Número de tarjeta"
        value={cardNumber}
        onChange={e => setCardNumber(e.target.value)}
        className="p-2 bg-surface rounded border focus:outline-none focus:ring-2 focus:ring-primary"
        required
      />
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="MM/AA"
          value={expiry}
          onChange={e => setExpiry(e.target.value)}
          className="flex-1 p-2 bg-surface rounded border focus:outline-none focus:ring-2 focus:ring-primary"
          required
        />
        <input
          type="password"
          placeholder="CVV"
          value={cvv}
          onChange={e => setCvv(e.target.value)}
          className="w-24 p-2 bg-surface rounded border focus:outline-none focus:ring-2 focus:ring-primary"
          required
        />
      </div>
      <button
        type="submit"
        disabled={loading}
        className="flex items-center justify-center gap-2 px-4 py-2 bg-primary text-on-primary rounded disabled:opacity-50"
      >
        {loading ? 'Procesando...' : <><Check className="w-4 h-4" /> Pagar</>}
      </button>
    </form>
  );
};
