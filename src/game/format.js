const UNITS = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

export function money(n) {
  const v = Math.abs(n);
  for (const [size, suffix] of UNITS) {
    if (v >= size) {
      const scaled = n / size;
      return `$${scaled.toFixed(Math.abs(scaled) >= 100 ? 0 : Math.abs(scaled) >= 10 ? 1 : 2)}${suffix}`;
    }
  }
  return `$${Math.round(n)}`;
}

export function count(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function distance(metres) {
  if (metres == null) return 'remote';
  const feet = metres * 3.281;
  return feet < 1000 ? `${Math.round(feet / 50) * 50} ft` : `${(metres / 1609.34).toFixed(1)} mi`;
}

export function power(mw) {
  return mw >= 1000 ? `${(mw / 1000).toFixed(mw % 1000 ? 1 : 0)} GW` : `${mw} MW`;
}
