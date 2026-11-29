function getLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((channel) => channel + channel)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return 0.1;

  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  const toLinear = (value: number) =>
    value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getContrastRatio(first: string, second: string): number {
  const firstLuminance = getLuminance(first);
  const secondLuminance = getLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function normalizeHexColor(color: string) {
  const clean = color.replace('#', '');
  if (/^[\da-f]{3}$/i.test(clean)) {
    return `#${clean.split('').map((channel) => channel + channel).join('')}`.toUpperCase();
  }
  return /^[\da-f]{6}$/i.test(clean) ? `#${clean}`.toUpperCase() : null;
}

function blendHexColors(first: string, second: string, amount: number) {
  const firstHex = first.replace('#', '');
  const secondHex = second.replace('#', '');
  const channels = [0, 2, 4].map((offset) => {
    const start = parseInt(firstHex.slice(offset, offset + 2), 16);
    const end = parseInt(secondHex.slice(offset, offset + 2), 16);
    return Math.round(start + (end - start) * amount)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${channels.join('')}`.toUpperCase();
}

export function getAccessibleCardColor(color: string) {
  const normalized = normalizeHexColor(color);
  if (!normalized) return '#16181D';

  const graphiteContrast = getContrastRatio(normalized, '#16181D');
  const whiteContrast = getContrastRatio(normalized, '#FFFFFF');
  if (Math.max(graphiteContrast, whiteContrast) >= 4.6) return normalized;

  const textColor = graphiteContrast >= whiteContrast ? '#16181D' : '#FFFFFF';
  const targetColor = textColor === '#16181D' ? '#FFFFFF' : '#000000';
  let low = 0;
  let high = 1;
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const amount = (low + high) / 2;
    const candidate = blendHexColors(normalized, targetColor, amount);
    if (getContrastRatio(candidate, textColor) >= 4.6) high = amount;
    else low = amount;
  }
  return blendHexColors(normalized, targetColor, high);
}

export function getReadableTextColor(background: string): string {
  return getContrastRatio(background, '#16181D') >=
    getContrastRatio(background, '#FFFFFF')
    ? '#16181D'
    : '#FFFFFF';
}
