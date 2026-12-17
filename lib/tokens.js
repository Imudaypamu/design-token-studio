'use strict';
/** Design token extraction and analysis for CSS / SCSS / LESS / HTML / JSX / Vue. */

// ------------------------------------------------------------------ colour maths
const NAMED = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#008000', blue: '#0000ff', gray: '#808080', grey: '#808080', silver: '#c0c0c0', navy: '#000080', teal: '#008080', orange: '#ffa500', purple: '#800080', yellow: '#ffff00', maroon: '#800000', olive: '#808000', lime: '#00ff00', aqua: '#00ffff', fuchsia: '#ff00ff', whitesmoke: '#f5f5f5', gainsboro: '#dcdcdc', lightgray: '#d3d3d3', lightgrey: '#d3d3d3', darkgray: '#a9a9a9', dimgray: '#696969', crimson: '#dc143c', tomato: '#ff6347', gold: '#ffd700', indigo: '#4b0082', coral: '#ff7f50', salmon: '#fa8072', tan: '#d2b48c', beige: '#f5f5dc', ivory: '#fffff0', royalblue: '#4169e1', steelblue: '#4682b4', slategray: '#708090', rebeccapurple: '#663399' };
const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
function hslToRgb(h, s, l) { s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; }
/** Normalize any CSS colour literal to #rrggbb or #rrggbbaa (lowercase); null if not a colour. */
function normColor(v) {
  let s = String(v).trim().toLowerCase();
  if (NAMED[s]) return NAMED[s];
  let m = s.match(/^#([0-9a-f]{3,4})$/); if (m) s = '#' + m[1].split('').map((c) => c + c).join('');
  m = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/); if (m) return m[2] === 'ff' || !m[2] ? '#' + m[1] : s;
  m = s.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) { const ch = (x) => (x.endsWith('%') ? parseFloat(x) * 2.55 : +x); const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]; return '#' + [m[1], m[2], m[3]].map((x) => hex2(ch(x))).join('') + (a < 1 ? hex2(a * 255) : ''); }
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) { const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]; return '#' + hslToRgb(+m[1], +m[2], +m[3]).map(hex2).join('') + (a < 1 ? hex2(a * 255) : ''); }
  return null;
}
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16));
function oklab(hex) {
  const [r, g, b] = rgbOf(hex).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b); const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b); const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function deltaE(a, b) { const x = oklab(a); const y = oklab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100; }
function luminance(hex) { const [r, g, b] = rgbOf(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
function contrast(a, b) { const l1 = luminance(a); const l2 = luminance(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
function hueOf(hex) { const [r, g, b] = rgbOf(hex).map((v) => v / 255); const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); const d = mx - mn; if (!d) return { h: 0, s: 0, l: (mx + mn) / 2 }; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; const l = (mx + mn) / 2; return { h, s: d / (1 - Math.abs(2 * l - 1)), l }; }
function hueGroup(hex) { const { h, s, l } = hueOf(hex.slice(0, 7)); if (s < 0.12) return l > 0.92 ? 'White' : l < 0.1 ? 'Black' : 'Gray'; return h < 15 || h >= 345 ? 'Red' : h < 45 ? 'Orange' : h < 70 ? 'Yellow' : h < 160 ? 'Green' : h < 200 ? 'Teal' : h < 255 ? 'Blue' : h < 290 ? 'Purple' : 'Pink'; }

// ------------------------------------------------------------------ extraction
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\([^)]*\)/g;
const SPACING_PROPS = /^(margin|padding|gap|row-gap|column-gap|top|right|bottom|left|inset)(-|$)/;
function toPx(v) { const m = String(v).trim().match(/^(-?[\d.]+)(px|rem|em)?$/); if (!m) return null; const n = +m[1]; return m[2] === 'rem' || m[2] === 'em' ? n * 16 : m[2] === 'px' || n === 0 ? n : null; }

/** Extract declarations from CSS-like text (works for <style>, style="", styled-components). */
function extract(text, file = '') {
  const occ = []; const vars = [];
  const lineOf = (() => { const starts = [0]; for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1); return (off) => { let lo = 0; let hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= off) lo = mid; else hi = mid - 1; } return lo; }; })();
  const clean = text.replace(/\/\*[\s\S]*?\*\//g, (m) => ' '.repeat(m.length));
  const declRe = /(--[\w-]+|\$[\w-]+|@[\w-]+|[a-zA-Z-]+)\s*:\s*((?:"[^"\n]*"|'[^'\n]*'|[^;{}"\n])+?)\s*(?=;|}|"|\n|$)/g; let m;
  while ((m = declRe.exec(clean))) {
    const prop = m[1].toLowerCase(); const val = m[2].trim(); const vStart = m.index + m[0].indexOf(m[2]);
    if (/^(https?|data|url)$/.test(prop) || /^[a-z]+$/.test(prop) && !/^(color|background|border|outline|fill|stroke|font|margin|padding|gap|top|right|bottom|left|inset|width|height|box-shadow|text-shadow|line-height|letter-spacing|z-index)/.test(prop) && !prop.startsWith('--')) { /* still scan colours below */ }
    if (prop.startsWith('--') || prop.startsWith('$') || prop.startsWith('@')) {
      const c = normColor(val); vars.push({ name: prop, value: val, color: c, file, line: lineOf(m.index), start: m.index, end: m.index + m[0].length });
    }
    if (val.includes('var(') && !prop.startsWith('--')) occ.push({ type: 'var-usage', value: (val.match(/var\(\s*(--[\w-]+)/) || [])[1], prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length });
    // colours inside the value
    const cv = val.replace(/var\([^)]*\)/g, (x) => ' '.repeat(x.length));
    let c; COLOR_RE.lastIndex = 0;
    while ((c = COLOR_RE.exec(cv))) { const n = normColor(c[0]); if (n) occ.push({ type: 'color', value: n, raw: c[0], prop, file, line: lineOf(vStart + c.index), start: vStart + c.index, end: vStart + c.index + c[0].length, isVar: prop.startsWith('--') || prop.startsWith('$') }); }
    if (/^(color|background|background-color|border|border-color|outline|fill|stroke|border-(top|right|bottom|left)(-color)?)$/.test(prop)) {
      val.split(/\s+/).forEach((w) => { if (NAMED[w.toLowerCase()]) { const off = vStart + val.indexOf(w); occ.push({ type: 'color', value: NAMED[w.toLowerCase()], raw: w, prop, file, line: lineOf(off), start: off, end: off + w.length }); } });
    }
    if (prop === 'font-family') occ.push({ type: 'font-family', value: val.split(',')[0].replace(/["']/g, '').trim(), raw: val, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length });
    else if (prop === 'font-size') { const px = toPx(val); occ.push({ type: 'font-size', value: px !== null ? px + 'px' : val, px, raw: val, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length }); }
    else if (prop === 'font-weight') occ.push({ type: 'font-weight', value: { normal: '400', bold: '700' }[val] || val, raw: val, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length });
    else if (prop === 'line-height') occ.push({ type: 'line-height', value: val, raw: val, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length });
    else if (/radius/.test(prop)) val.split(/\s+/).forEach((w) => { const px = toPx(w); if (px !== null) occ.push({ type: 'radius', value: px + 'px', px, raw: w, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length }); });
    else if (prop === 'box-shadow' && val !== 'none') occ.push({ type: 'shadow', value: val.replace(/\s+/g, ' '), raw: val, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length });
    else if (SPACING_PROPS.test(prop)) val.split(/\s+/).forEach((w) => { const px = toPx(w); if (px !== null && px !== 0) occ.push({ type: 'spacing', value: Math.abs(px) + 'px', px: Math.abs(px), raw: w, prop, file, line: lineOf(vStart), start: vStart, end: vStart + val.length }); });
  }
  // Tailwind arbitrary values e.g. bg-[#1e293b]
  const tw = /\b(?:bg|text|border|from|to|via|fill|stroke|ring)-\[(#[0-9a-fA-F]{3,8})\]/g;
  while ((m = tw.exec(text))) { const n = normColor(m[1]); if (n) occ.push({ type: 'color', value: n, raw: m[1], prop: 'tailwind', file, line: lineOf(m.index), start: m.index + m[0].indexOf(m[1]), end: m.index + m[0].indexOf(m[1]) + m[1].length }); }
  return { occ, vars };
}

// ------------------------------------------------------------------ analysis
function analyze(files) {
  const occ = files.flatMap((f) => f.occ); const vars = files.flatMap((f) => f.vars);
  const group = (type) => { const map = new Map(); occ.filter((o) => o.type === type).forEach((o) => { const g = map.get(o.value) || { value: o.value, count: 0, files: new Set(), locations: [], px: o.px }; g.count++; g.files.add(o.file); if (g.locations.length < 50) g.locations.push({ file: o.file, line: o.line, raw: o.raw }); map.set(o.value, g); }); return [...map.values()].map((g) => ({ ...g, files: g.files.size })).sort((a, b) => b.count - a.count); };
  const colors = group('color');
  const varByColor = new Map(); vars.filter((v) => v.color).sort((x, y) => (y.name.startsWith('--') ? 1 : 0) - (x.name.startsWith('--') ? 1 : 0)).forEach((v) => { if (!varByColor.has(v.color)) varByColor.set(v.color, v.name); });
  colors.forEach((c) => { c.group = hueGroup(c.value); c.token = varByColor.get(c.value) || null; c.hardcoded = occ.filter((o) => o.type === 'color' && o.value === c.value && !o.isVar).length; });
  // near-duplicates
  const near = [];
  const cs = colors.filter((c) => c.value.length === 7);
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const d = deltaE(cs[i].value, cs[j].value); if (d > 0 && d < 2.5) near.push({ a: cs[i].value, b: cs[j].value, deltaE: +d.toFixed(2), keep: cs[i].count >= cs[j].count ? cs[i].value : cs[j].value, uses: cs[i].count + cs[j].count }); }
  near.sort((x, y) => x.deltaE - y.deltaE);
  const usage = occ.filter((o) => o.type === 'var-usage').length; const hard = occ.filter((o) => o.type === 'color' && !o.isVar).length;
  const spacing = group('spacing'); const sizes = group('font-size');
  const onGrid = spacing.filter((s) => s.px % 4 === 0).reduce((a, s) => a + s.count, 0); const spTotal = spacing.reduce((a, s) => a + s.count, 0);
  const insights = [];
  if (near.length) insights.push({ severity: 'warning', title: `${near.length} near-duplicate colour pair${near.length > 1 ? 's' : ''}`, detail: near.slice(0, 4).map((n) => `${n.a} ≈ ${n.b} (ΔE ${n.deltaE})`).join(', '), fix: 'Merge each pair into one token.' });
  if (colors.length > 24) insights.push({ severity: 'warning', title: `${colors.length} distinct colours`, detail: 'Large palettes are hard to keep consistent and accessible.', fix: 'Consolidate into a 10–20 colour palette with semantic tokens.' });
  if (hard > usage && hard > 10) insights.push({ severity: 'warning', title: `${hard} hard-coded colour values`, detail: `Only ${usage} var(--…) usages: changing the theme means find-and-replace.`, fix: 'Use CSS custom properties; quick fixes replace literals that match a variable.' });
  if (spTotal && onGrid / spTotal < 0.8) insights.push({ severity: 'info', title: `${Math.round((1 - onGrid / spTotal) * 100)}% of spacing values are off the 4px grid`, detail: spacing.filter((s) => s.px % 4).slice(0, 8).map((s) => s.value).join(', '), fix: 'Snap spacing to a 4/8px scale.' });
  if (sizes.length > 10) insights.push({ severity: 'info', title: `${sizes.length} font sizes`, detail: sizes.map((s) => s.value).slice(0, 12).join(', '), fix: 'Adopt a modular type scale (e.g. 12/14/16/20/24/32/40).' });
  const fams = group('font-family'); if (fams.length > 3) insights.push({ severity: 'info', title: `${fams.length} font families`, detail: fams.map((f) => f.value).join(', '), fix: 'Most products need 1–2 families plus a monospace.' });
  const unusedVars = vars.filter((v) => v.name.startsWith('--') && !occ.some((o) => o.type === 'var-usage' && o.value === v.name));
  if (unusedVars.length) insights.push({ severity: 'info', title: `${unusedVars.length} unused CSS variable${unusedVars.length > 1 ? 's' : ''}`, detail: unusedVars.slice(0, 8).map((v) => v.name).join(', '), fix: 'Remove dead tokens.' });
  return {
    colors, near, vars: vars.map((v) => ({ ...v, used: occ.filter((o) => o.type === 'var-usage' && o.value === v.name).length })),
    fonts: fams, sizes: sizes.sort((a, b) => (a.px || 0) - (b.px || 0)), weights: group('font-weight'), lineHeights: group('line-height'),
    spacing: spacing.sort((a, b) => a.px - b.px), radii: group('radius').sort((a, b) => a.px - b.px), shadows: group('shadow'),
    stats: { files: files.length, colors: colors.length, hardcoded: hard, varUsages: usage, variables: vars.length, spacingOnGrid: spTotal ? onGrid / spTotal : 1, declarations: occ.length },
    insights
  };
}

/** Contrast matrix for the most used colours. */
function contrastMatrix(colors, n = 10) {
  const top = colors.filter((c) => c.value.length === 7).slice(0, n).map((c) => c.value);
  return { colors: top, values: top.map((fg) => top.map((bg) => +contrast(fg, bg).toFixed(2))) };
}

/** Suggested token names and exports. */
function suggestNames(a) {
  const used = new Set(); const name = (base) => { let n = base; let i = 2; while (used.has(n)) n = `${base}-${i++}`; used.add(n); return n; };
  const groups = {}; a.colors.filter((c) => c.value.length >= 7).forEach((c) => { (groups[c.group] = groups[c.group] || []).push(c); });
  const colorTokens = [];
  Object.entries(groups).forEach(([g, list]) => { list.sort((x, y) => luminance(y.value.slice(0, 7)) - luminance(x.value.slice(0, 7))); const steps = list.length === 1 ? [500] : list.map((_, i) => Math.round((100 + (800 * i) / (list.length - 1)) / 50) * 50); list.forEach((c, i) => colorTokens.push({ name: c.token ? c.token.replace(/^[-$@]+/, '') : name(`color-${g.toLowerCase()}-${steps[i]}`), value: c.value, count: c.count })); });
  const spacing = a.spacing.slice(0, 16).map((s, i) => ({ name: `space-${i + 1}`, value: s.value }));
  const sizes = a.sizes.filter((s) => s.px).map((s) => ({ name: `font-size-${s.px}`, value: s.value }));
  const radii = a.radii.map((r, i) => ({ name: `radius-${['sm', 'md', 'lg', 'xl', '2xl', '3xl'][i] || i + 1}`, value: r.value }));
  const shadows = a.shadows.slice(0, 6).map((s, i) => ({ name: `shadow-${i + 1}`, value: s.value }));
  const fonts = a.fonts.map((f, i) => ({ name: `font-${i === 0 ? 'sans' : i === 1 ? 'display' : 'family-' + (i + 1)}`, value: f.value }));
  return { colorTokens, spacing, sizes, radii, shadows, fonts };
}
function exportTokens(a, format) {
  const t = suggestNames(a);
  const all = [...t.colorTokens.map((x) => ['color', x]), ...t.spacing.map((x) => ['dimension', x]), ...t.sizes.map((x) => ['dimension', x]), ...t.radii.map((x) => ['dimension', x]), ...t.shadows.map((x) => ['shadow', x]), ...t.fonts.map((x) => ['fontFamily', x])];
  if (format === 'css') return `:root {\n${all.map(([type, x]) => `  --${x.name}: ${type === 'fontFamily' ? `"${x.value}"` : x.value};`).join('\n')}\n}\n`;
  if (format === 'scss') return all.map(([, x]) => `$${x.name}: ${x.value};`).join('\n') + '\n';
  if (format === 'tailwind') return `// tailwind.config.js (theme.extend)\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n${t.colorTokens.map((x) => `        '${x.name.replace(/^color-/, '')}': '${x.value}',`).join('\n')}\n      },\n      spacing: {\n${t.spacing.map((x) => `        '${x.name.replace('space-', '')}': '${x.value}',`).join('\n')}\n      },\n      borderRadius: {\n${t.radii.map((x) => `        '${x.name.replace('radius-', '')}': '${x.value}',`).join('\n')}\n      },\n      fontSize: {\n${t.sizes.map((x) => `        '${x.value}': '${x.value}',`).join('\n')}\n      },\n      fontFamily: {\n${t.fonts.map((x) => `        '${x.name.replace('font-', '')}': ['${x.value}', 'sans-serif'],`).join('\n')}\n      },\n    },\n  },\n};\n`;
  // W3C Design Tokens Community Group format
  const out = {}; all.forEach(([type, x]) => { out[x.name] = { $value: x.value, $type: type }; });
  return JSON.stringify(out, null, 2) + '\n';
}

module.exports = { extract, analyze, contrastMatrix, exportTokens, suggestNames, normColor, deltaE, contrast, hueGroup };
