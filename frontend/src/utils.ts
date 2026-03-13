export function formatCurrency(amountCents: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountCents / 100);
}

export function formatSignedCurrency(amountCents: number): string {
  const sign = amountCents >= 0 ? '+' : '-';
  return `${sign}${formatCurrency(Math.abs(amountCents))}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function accentBg(accent: string): string {
  const map: Record<string, string> = {
    sunset: 'bg-orange-50 border-orange-200',
    lagoon: 'bg-teal-50 border-teal-200',
    forest: 'bg-green-50 border-green-200',
    violet: 'bg-violet-50 border-violet-200',
  };
  return map[accent] ?? 'bg-gray-50 border-gray-200';
}

export function accentText(accent: string): string {
  const map: Record<string, string> = {
    sunset: 'text-orange-600',
    lagoon: 'text-teal-600',
    forest: 'text-green-600',
    violet: 'text-violet-600',
  };
  return map[accent] ?? 'text-gray-600';
}

export function accentDot(accent: string): string {
  const map: Record<string, string> = {
    sunset: 'bg-orange-400',
    lagoon: 'bg-teal-400',
    forest: 'bg-green-400',
    violet: 'bg-violet-400',
  };
  return map[accent] ?? 'bg-gray-400';
}

const AVATAR_COLORS = [
  '#ff7052', '#1f7a8c', '#f5b700', '#4f772d',
  '#6366f1', '#ec4899', '#14b8a6', '#f97316',
];
let colorIndex = 0;
export function nextAvatarColor(): string {
  return AVATAR_COLORS[colorIndex++ % AVATAR_COLORS.length];
}
