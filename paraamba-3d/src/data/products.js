// Pack colours & copy defaults (hero tint, arch colour, labels), matched by Shopify product handle.
//
// Shopify doesn't know what a pack should look like in 3D, so each product's
// look lives here. To override it from Shopify Admin without code, add a
// product metafield  paraamba.pack  (type: JSON) with any of these keys:
//   { "type": "pouch" | "jhola", "line": "Gud Ki Chai", "name": "Elaichi",
//     "sub": "Cardamom Jaggery Tea", "notes": ["…","…","…"],
//     "top": "#F3EBDD", "band": "#1F4A2E", "ink": "#1B3B26", "accent": "#B8893A" }

export const PACK_DEFAULTS = {
  'jaggery-tea-cardamom': {
    line: 'Gud Ki Chai', name: 'Elaichi', sub: 'Cardamom Jaggery Tea',
    notes: ['Natural jaggery', 'Green cardamom', 'Zero refined sugar'],
    type: 'pouch', top: '#F3EBDD', band: '#1F4A2E', ink: '#1B3B26', accent: '#B8893A',
  },
  'jaggery-tea-ginger': {
    line: 'Gud Ki Chai', name: 'Adrak', sub: 'Ginger Jaggery Tea',
    notes: ['Natural jaggery', 'Real ginger', 'Warming spice'],
    type: 'pouch', top: '#F3EBDD', band: '#5E5213', ink: '#4A2510', accent: '#D4A34A',
  },
  'jaggery-tea-coffee': {
    line: 'Gud Ki Chai', name: 'Coffee', sub: 'Coffee Jaggery Tea',
    notes: ['Natural jaggery', 'Rich coffee', 'Instant energy'],
    type: 'pouch', top: '#F3EBDD', band: '#4A2C1C', ink: '#2A170F', accent: '#C9965A',
  },
  'black-gold-elaichi-tea': {
    line: 'Elaichi Tea', name: 'Black Gold', sub: 'Garden-fresh loose leaf',
    notes: ['Garden fresh', 'Bold liquor', 'Cardamom'],
    type: 'pouch', top: '#151515', band: '#5B2A6E', ink: '#E2B85C', accent: '#E8B23A',
  },
  'classic-tea': {
    line: 'Garden Tea', name: 'Classic', sub: 'Everyday Tea · gift box',
    notes: ['Balanced strength', 'Everyday freshness', 'Loose leaf'],
    type: 'pouch', top: '#F3EBDD', band: '#15181C', ink: '#1B3B26', accent: '#D4A34A',
  },
  'super-gold-kadak-chai': {
    line: 'Jhola Pack', name: 'Super Gold', sub: 'Kadak Chai · 1kg',
    notes: ['Kadak CTC', '1kg woven jhola', 'Best value'],
    type: 'jhola', top: '#6E1423', band: '#5A0F1C', ink: '#E2B85C', accent: '#E2B85C',
  },
  'sugar-tea-readymix-ginger': {
    line: 'Readymix', name: 'Ginger', sub: 'Sugar Tea Premix',
    notes: ['Instant', 'Zesty adrak', 'Consistent taste'],
    type: 'pouch', top: '#FFF6E4', band: '#C67C2E', ink: '#5A3410', accent: '#1B3B26',
  },
  'sugar-tea-readymix-masala': {
    line: 'Readymix', name: 'Masala', sub: 'Sugar Tea Premix',
    notes: ['Instant', 'Indian masala', 'Spiced'],
    type: 'pouch', top: '#FFF6E4', band: '#A3341F', ink: '#4E1609', accent: '#D4A34A',
  },
};

// Used for any new product that has neither a default above nor a metafield.
const FALLBACKS = [
  { top: '#F3EBDD', band: '#1F4A2E', ink: '#1B3B26', accent: '#B8893A' },
  { top: '#F3EBDD', band: '#5E5213', ink: '#4A2510', accent: '#D4A34A' },
  { top: '#FFF6E4', band: '#A3341F', ink: '#4E1609', accent: '#D4A34A' },
  { top: '#151515', band: '#0A0A0A', ink: '#E2B85C', accent: '#E2B85C' },
];

/** Merge a Shopify product (from the section JSON) with its 3D pack design. */
export function withPack(p, i) {
  const d = PACK_DEFAULTS[p.handle] || {};
  const m = (p.pack && typeof p.pack === 'object') ? p.pack : {};
  const fb = FALLBACKS[i % FALLBACKS.length];
  const short = p.title.split(/[—(–-]/)[0].trim();
  const merged = {
    line: m.line || d.line || p.type || 'Paraamba',
    name: m.name || d.name || short,
    sub: m.sub || d.sub || '',
    notes: m.notes || d.notes || ['Pure', 'Natural', 'Healthy'],
  };
  const pack = {
    type: m.type || d.type || 'pouch',
    top: m.top || d.top || fb.top,
    band: m.band || d.band || fb.band,
    ink: m.ink || d.ink || fb.ink,
    accent: m.accent || d.accent || fb.accent,
  };
  const variant = p.variants.find((v) => v.available) || p.variants[0];
  return { ...p, ...merged, pack, size: variant?.title === 'Default Title' ? '' : variant?.title || '', variant };
}
