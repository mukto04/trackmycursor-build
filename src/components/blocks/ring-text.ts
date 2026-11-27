/** Usable path length of the r=37 badge rings (circumference ≈ 232.5, minus a small gap). */
export const RING_LENGTH = 228;

/** Rough advance of one bold uppercase Fira Sans glyph, in em. */
const GLYPH_EM = 0.64;

/**
 * Text + font size for a rotating circular badge label. Short labels repeat
 * twice around the ring; long ones (e.g. French, Spanish) appear once, and the
 * font shrinks if even one copy would not fit, so `textLength` only ever widens
 * the spacing instead of squeezing glyphs on top of each other.
 */
export function ringText(label: string, baseSize = 9) {
  const once = `${label} • `;
  const text = once.length * 2 * GLYPH_EM * baseSize <= RING_LENGTH ? once.repeat(2) : once;
  const fontSize = Math.max(6, Math.min(baseSize, RING_LENGTH / (text.length * GLYPH_EM)));
  return { text, fontSize };
}
