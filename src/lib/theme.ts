import type { AccentColor } from '../types/models';

export interface AccentPreset {
  id: AccentColor;
  label: string;
  swatchHex: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'slate', label: 'Classic Slate', swatchHex: '#0f172a' },
  { id: 'indigo', label: 'Indigo', swatchHex: '#4f46e5' },
  { id: 'blue', label: 'Cobalt Blue', swatchHex: '#2563eb' },
  { id: 'emerald', label: 'Emerald', swatchHex: '#059669' },
  { id: 'teal', label: 'Teal', swatchHex: '#0d9488' },
  { id: 'violet', label: 'Violet', swatchHex: '#7c3aed' },
  { id: 'amber', label: 'Amber', swatchHex: '#d97706' },
  { id: 'rose', label: 'Rose', swatchHex: '#e11d48' },
];

export function applyAccentToDom(accent: AccentColor | string | undefined) {
  const valid = ACCENT_PRESETS.some((p) => p.id === accent) ? (accent as AccentColor) : 'indigo';
  document.documentElement.setAttribute('data-accent', valid);
}
