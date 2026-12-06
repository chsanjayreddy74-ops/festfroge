// Code 39 barcode patterns. 9 elements per symbol (bar,space,bar,space,bar,space,bar,space,bar), '1' = wide, '0' = narrow.
export const PATTERNS = {
  '0': '000110100', '1': '100100001', '2': '001100001', '3': '101100000', '4': '000110001',
  '5': '100110000', '6': '001110000', '7': '000100101', '8': '100100100', '9': '001100100',
  A: '100001001', B: '001001001', C: '101001000', D: '000011001', E: '100011000',
  F: '001011000', G: '000001101', H: '100001100', I: '001001100', J: '000011100',
  K: '100000011', L: '001000011', M: '101000010', N: '000010011', O: '100010010',
  P: '001010010', Q: '000000111', R: '100000110', S: '001000110', T: '000010110',
  U: '110000001', V: '011000001', W: '111000000', X: '010010001', Y: '110010000',
  Z: '011010000', '-': '010000101', '.': '110000100', ' ': '011000100', '*': '010010100',
};

/**
 * Returns { width, bars: [{x, w}] } for a value (start/stop '*' added automatically).
 * Narrow element = 1 unit, wide = 3 units, one narrow space between symbols.
 */
export function code39Bars(value) {
  const text = `*${String(value).toUpperCase()}*`;
  const bars = [];
  let x = 0;
  for (let c = 0; c < text.length; c++) {
    const pattern = PATTERNS[text[c]];
    if (!pattern) throw new Error(`Character "${text[c]}" cannot be encoded in Code 39`);
    for (let i = 0; i < 9; i++) {
      const w = pattern[i] === '1' ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    }
    if (c < text.length - 1) x += 1;
  }
  return { width: x, bars };
}
