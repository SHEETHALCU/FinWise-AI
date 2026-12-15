function resolveCurrencyCode(currency) {
  return currency || 'USD';
}

export function getCurrencySymbol(currency = 'USD') {
  const safeCurrency = resolveCurrencyCode(currency);
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
    }).formatToParts(0);
    return parts.find((part) => part.type === 'currency')?.value || '$';
  } catch {
    return '$';
  }
}

export function formatCurrency(amount, currency = 'USD') {
  const num = Number(amount) || 0;
  const safeCurrency = resolveCurrencyCode(currency);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: Math.abs(num) >= 1000 ? 0 : 2,
    }).format(num);
  } catch {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: Math.abs(num) >= 1000 ? 0 : 2,
    }).format(num);
  }
}

export function formatExactCurrency(amount, currency = 'USD') {
  const num = Number(amount) || 0;
  const safeCurrency = resolveCurrencyCode(currency);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
  }
}

export function formatInsightCurrency(text, currency = 'USD') {
  const safeCurrency = resolveCurrencyCode(currency);
  if (!text || safeCurrency === 'USD') return text;
  return String(text).replace(/\$(\d+(?:,\d{3})*(?:\.\d{1,2})?)/g, (_, rawNum) => {
    const parsed = Number(rawNum.replace(/,/g, ''));
    if (!Number.isFinite(parsed)) return `$${rawNum}`;
    return rawNum.includes('.')
      ? formatExactCurrency(parsed, safeCurrency)
      : formatCurrency(parsed, safeCurrency);
  });
}

function parseLocalDate(dateStr) {
  if (!dateStr) return null;
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (isoDateOnly) {
    const [, y, m, d] = isoDateOnly;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const date = parseLocalDate(dateStr);
  if (!date) return dateStr;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function daysUntil(dateStr) {
  const target = parseLocalDate(dateStr);
  if (!target) return null;
  const now = new Date();
  const diffMs = target.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0);
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}
