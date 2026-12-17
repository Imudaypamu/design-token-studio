/* Design Token Studio dashboard */
(function () {
  const { h, clear, fmt, post, on, badge, hero, btn, kpis, card, empty, table } = UI;
  const app = document.getElementById('app');
  const GROUPS = ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Gray', 'Black', 'White'];
  let d = null; let tabsApi = null;
  on('tokens', (x) => { d = x; render(); });

  const ink = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#111' : '#fff'; };
  const open = (loc) => loc && post('open', { file: loc.file, line: loc.line });

  function render() {
    clear(app);
    if (!d) { app.appendChild(h('div', { class: 'boot' }, h('span', { class: 'spinner' }), h('div', { class: 'mt-8' }, 'Scanning stylesheets…'))); return; }
    const s = d.stats;
    app.appendChild(hero({ icon: '🎨', title: 'Design Token Studio', subtitle: `${s.files} files with styles · ${fmt.num(s.declarations)} style values · scanned ${d.scanned} files`,
      actions: [btn('⟳ Rescan', () => post('rescan')), btn('CSS vars', () => post('export', { format: 'css' })), btn('SCSS', () => post('export', { format: 'scss' })), btn('Tailwind', () => post('export', { format: 'tailwind' })), btn('Tokens JSON', () => post('export', { format: 'json' }), { kind: 'primary' })] }));
    if (!s.declarations && !s.variables) { app.appendChild(h('div', { class: 'grid' }, card(null, empty('🎨', 'No styles found', 'Open a folder with CSS, SCSS, LESS, HTML, Vue, Svelte or JSX/TSX files.'), { span: 12 }))); return; }
    const tokenized = s.varUsages / Math.max(1, s.varUsages + s.hardcoded);
    app.appendChild(kpis([
      { label: 'Colours', value: fmt.num(s.colors), status: s.colors > 24 ? 'warning' : 'good', foot: `${d.near.length} near-duplicate pairs` },
      { label: 'Token adoption', value: fmt.pct(tokenized, 0), status: tokenized >= 0.7 ? 'good' : tokenized >= 0.4 ? 'warning' : 'serious', foot: `${s.varUsages} var() vs ${s.hardcoded} hard-coded colours` },
      { label: 'Variables', value: fmt.num(s.variables), foot: `${d.vars.filter((v) => v.name.startsWith('--') && !v.used).length} unused CSS variables` },
      { label: 'Font sizes', value: fmt.num(d.sizes.length), status: d.sizes.length > 10 ? 'warning' : '', foot: `${d.fonts.length} families · ${d.weights.length} weights` },
      { label: 'Spacing values', value: fmt.num(d.spacing.length), foot: `${fmt.pct(s.spacingOnGrid, 0)} on the 4px grid` }
    ]));
    const host = h('div'); app.appendChild(host);
    tabsApi = UI.tabs(host, [
      { id: 'colors', label: 'Colours', count: d.colors.length, render: renderColors },
      { id: 'contrast', label: 'Contrast matrix', render: renderContrast },
      { id: 'type', label: 'Typography', render: renderType },
      { id: 'space', label: 'Spacing, radius & shadow', render: renderSpace },
      { id: 'vars', label: 'Variables', count: d.vars.length, render: renderVars }
    ], { key: 'main' });
  }

  function swatch(c, size) {
    const hex = c.value.slice(0, 7);
    const el = h('div', { class: 'card', style: { overflow: 'hidden', cursor: 'pointer', minWidth: 0 }, title: `${c.value} · ${c.count} uses in ${c.files} files${c.token ? ' · ' + c.token : ''}`, onclick: () => open(c.locations[0]) },
      h('div', { style: { height: size || '64px', background: c.value, color: ink(hex), display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '6px 8px', fontSize: '11px', fontWeight: 700 } }, h('span', null, c.value.length > 7 ? 'α' : ''), h('span', null, c.count + '×')),
      h('div', { style: { padding: '6px 8px' } }, h('div', { class: 'mono', style: { fontSize: '12px', fontWeight: 600 } }, c.value), h('div', { class: 'subtle ellipsis', style: { fontSize: '11px' } }, c.token || (c.hardcoded ? 'hard-coded' : '—'))));
    return el;
  }

  function renderColors(el) {
    const grid = h('div', { class: 'grid' }); el.appendChild(grid);
    const pal = h('div', { class: 'stack', style: { gap: '18px' } });
    GROUPS.forEach((g) => { const list = d.colors.filter((c) => c.group === g); if (!list.length) return; pal.appendChild(h('div', null, h('div', { class: 'row', style: { marginBottom: '8px' } }, h('b', null, g), h('span', { class: 'subtle' }, `${list.length} colour${list.length > 1 ? 's' : ''}`)), h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '10px' } }, list.map((c) => swatch(c))))); });
    grid.appendChild(card('Palette by hue', pal, { span: 8, hint: 'click a swatch to jump to its first use' }));
    const side = h('div', { class: 'span-4 stack', style: { gap: '16px' } }); grid.appendChild(side);
    side.appendChild(card('Insights', UI.findingsList(d.insights, { emptyTitle: 'Healthy design system', emptyText: 'No consolidation opportunities found.' })));
    side.appendChild(card(`Near-duplicates (${d.near.length})`, d.near.length ? h('div', { class: 'list' }, d.near.slice(0, 20).map((n) => h('div', { class: 'list-item' },
      h('span', { style: { display: 'inline-flex' } }, h('span', { style: { width: '22px', height: '22px', borderRadius: '6px 0 0 6px', background: n.a } }), h('span', { style: { width: '22px', height: '22px', borderRadius: '0 6px 6px 0', background: n.b } })),
      h('span', { class: 'mono', style: { flex: 1, fontSize: '12px' } }, `${n.a} ≈ ${n.b}`), h('span', { class: 'pill' }, 'ΔE ' + n.deltaE)))) : h('div', { class: 'muted' }, 'No colours within ΔE 2.5 of each other.'), { hint: 'perceptually indistinguishable (OKLab)' }));
    const usage = d.colors.slice(0, 15).map((c) => ({ label: c.value + (c.token ? ' ' + c.token : ''), value: c.count, color: c.value.slice(0, 7) }));
    grid.appendChild(card('Most used colours', Charts.hbars(usage, { fmt: fmt.num, valueLabel: 'Uses', labelWidth: '200px' }), { span: 12 }));
  }

  function renderContrast(el) {
    const m = d.matrix;
    if (m.colors.length < 2) { el.appendChild(empty('∅', 'Not enough colours', '')); return; }
    const status = (v) => (v >= 7 ? 'AAA' : v >= 4.5 ? 'AA' : v >= 3 ? 'AA large' : 'fail');
    const tbl = h('table', { class: 'data', style: { tableLayout: 'fixed' } },
      h('thead', null, h('tr', null, h('th', { style: { width: '120px' } }, 'Text ↓ / Bg →'), m.colors.map((c) => h('th', { style: { textAlign: 'center' } }, h('div', { style: { height: '16px', borderRadius: '4px', background: c, border: '1px solid var(--border)' } }), h('div', { class: 'mono', style: { fontSize: '10.5px', marginTop: '3px' } }, c))))),
      h('tbody', null, m.colors.map((fg, i) => h('tr', null, h('td', { class: 'mono', style: { fontSize: '11.5px' } }, h('span', { class: 'swatch-dot', style: { background: fg, marginRight: '6px' } }), fg),
        m.colors.map((bg, j) => { const v = m.values[i][j]; const s = status(v); return h('td', { style: { background: bg, color: fg, textAlign: 'center', padding: '8px 4px', border: '1px solid var(--surface)' }, title: `${fg} on ${bg}: ${v}:1 (${s})` },
          h('div', { style: { fontWeight: 700, fontSize: '13px' } }, i === j ? '—' : 'Aa'), i === j ? null : h('div', { style: { fontSize: '10px', background: 'var(--surface)', color: s === 'fail' ? 'var(--critical)' : 'var(--ink)', borderRadius: '4px', marginTop: '3px', padding: '0 3px', display: 'inline-block' } }, `${v} ${s === 'fail' ? '✕' : '✓'} ${s}`)); })))));
    const pass = m.values.flat().filter((v, k) => k % (m.colors.length + 1) !== 0 && v >= 4.5).length; const total = m.colors.length * (m.colors.length - 1);
    el.appendChild(h('div', { class: 'grid' }, card('WCAG contrast matrix (top colours)', h('div', { style: { overflowX: 'auto' } }, tbl), { span: 12, hint: `${pass} of ${total} combinations pass AA (4.5:1) for body text` })));
  }

  function renderType(el) {
    const grid = h('div', { class: 'grid' }); el.appendChild(grid);
    const sizes = d.sizes.filter((x) => x.px);
    grid.appendChild(card('Type scale', sizes.length ? h('div', { class: 'stack', style: { gap: '10px' } }, sizes.slice().reverse().map((x) => h('div', { class: 'row', style: { gap: '16px', alignItems: 'baseline', cursor: 'pointer' }, onclick: () => open(x.locations[0]) },
      h('span', { class: 'mono subtle', style: { width: '56px', flex: 'none' } }, x.value), h('span', { style: { fontSize: Math.min(x.px, 56) + 'px', lineHeight: 1.15, fontFamily: (d.fonts[0] || {}).value || 'inherit' }, class: 'ellipsis' }, 'The quick brown fox'), h('span', { class: 'pill', style: { marginLeft: 'auto' } }, x.count + '×')))) : empty('∅', 'No font sizes', ''), { span: 8 }));
    const side = h('div', { class: 'span-4 stack', style: { gap: '16px' } }); grid.appendChild(side);
    side.appendChild(card('Font families', d.fonts.length ? h('div', { class: 'stack' }, d.fonts.map((f) => h('div', null, h('div', { style: { fontFamily: `"${f.value}", inherit`, fontSize: '18px' } }, f.value), h('div', { class: 'subtle', style: { fontSize: '12px' } }, `${f.count} declarations · ${f.files} files`)))) : h('div', { class: 'muted' }, 'None')));
    side.appendChild(card('Font weights', Charts.hbars(d.weights.map((w) => ({ label: w.value, value: w.count, color: 'var(--s7)' })), { fmt: fmt.num, valueLabel: 'Uses' })));
    side.appendChild(card('Line heights', Charts.hbars(d.lineHeights.map((w) => ({ label: w.value, value: w.count, color: 'var(--s3)' })), { fmt: fmt.num, valueLabel: 'Uses' })));
  }

  function renderSpace(el) {
    const grid = h('div', { class: 'grid' }); el.appendChild(grid);
    grid.appendChild(card('Spacing scale', d.spacing.length ? Charts.columns({ categories: d.spacing.map((x) => x.value), series: [{ name: 'Uses', values: d.spacing.map((x) => x.count), color: 'var(--s1)' }] }, { height: 220 }) : empty('∅', 'No spacing values', ''), { span: 8, hint: 'values off the 4px grid are listed in Insights' }));
    grid.appendChild(card('Spacing values', table(d.spacing.map((x) => ({ ...x, grid: x.px % 4 === 0 })), [
      { key: 'px', label: 'Value', num: true, render: (r) => h('span', { class: 'row', style: { gap: '8px', justifyContent: 'flex-end' } }, h('span', { style: { display: 'inline-block', width: Math.min(r.px, 80) + 'px', height: '8px', background: r.grid ? 'var(--s1)' : 'var(--s2)', borderRadius: '2px' } }), r.value) },
      { key: 'count', label: 'Uses', num: true }, { key: 'grid', label: '4px grid', render: (r) => r.grid ? badge('good', 'on grid') : badge('warning', 'off grid') }
    ], { search: false, pageSize: 12, onRowClick: (r) => open(r.locations[0]) }), { span: 4, flush: true }));
    grid.appendChild(card('Border radius', h('div', { class: 'row wrap', style: { gap: '14px' } }, d.radii.map((r) => h('div', { style: { textAlign: 'center', cursor: 'pointer' }, onclick: () => open(r.locations[0]) }, h('div', { style: { width: '64px', height: '48px', background: 'var(--surface-2)', border: '2px solid var(--s1)', borderRadius: Math.min(r.px, 24) + 'px' } }), h('div', { class: 'mono', style: { fontSize: '11.5px', marginTop: '4px' } }, r.value), h('div', { class: 'subtle', style: { fontSize: '11px' } }, r.count + '×')))), { span: 6 }));
    grid.appendChild(card('Shadows', h('div', { class: 'row wrap', style: { gap: '18px', padding: '8px' } }, d.shadows.slice(0, 8).map((s) => h('div', { style: { width: '120px', cursor: 'pointer' }, onclick: () => open(s.locations[0]) }, h('div', { style: { height: '56px', background: 'var(--surface)', borderRadius: '10px', boxShadow: s.value } }), h('div', { class: 'mono subtle', style: { fontSize: '10.5px', marginTop: '8px', wordBreak: 'break-all' } }, s.value)))), { span: 6 }));
  }

  function renderVars(el) {
    el.appendChild(h('div', { class: 'grid' }, card(null, table(d.vars, [
      { key: 'name', label: 'Variable', render: (r) => h('span', { class: 'mono', style: { fontWeight: 600 } }, r.name) },
      { key: 'value', label: 'Value', render: (r) => h('span', { class: 'row', style: { gap: '6px' } }, r.color ? h('span', { class: 'swatch-dot', style: { background: r.color, border: '1px solid var(--border)' } }) : null, h('span', { class: 'mono' }, r.value)) },
      { key: 'used', label: 'var() uses', num: true, render: (r) => r.name.startsWith('--') ? (r.used ? String(r.used) : badge('warning', 'unused')) : h('span', { class: 'subtle' }, 'n/a') },
      { key: 'file', label: 'Defined in', render: (r) => h('span', { class: 'subtle mono' }, `${r.file}:${r.line + 1}`) }
    ], { onRowClick: (r) => open({ file: r.file, line: r.line }), placeholder: 'Filter variables…' }), { span: 12, flush: true })));
  }

  render();
  post('ready');
})();
