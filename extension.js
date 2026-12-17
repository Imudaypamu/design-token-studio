'use strict';
const vscode = require('vscode');
const path = require('path');
const { extract, analyze, contrastMatrix, exportTokens, normColor, deltaE, contrast } = require('./lib/tokens');
const { createPanel, findFiles, readText, relPath, saveText, openUntitled } = require('./lib/panel');

const VIEW = 'designTokens.dashboard';
const LANGS = ['css', 'scss', 'less', 'sass', 'html', 'vue', 'svelte', 'javascriptreact', 'typescriptreact', 'astro'];
let current = null; let cache = null;

function cfg() { return vscode.workspace.getConfiguration('designTokens'); }

async function scan() {
  const uris = await findFiles(cfg().get('include', '**/*.{css,scss,sass,less,html,vue,svelte,jsx,tsx,astro}'), undefined, cfg().get('maxFiles', 3000));
  const files = [];
  await Promise.all(uris.map(async (uri) => { let t; try { t = await readText(uri); } catch (_) { return; } if (t.length > 2e6 || /\.min\.(css|js)$/.test(uri.fsPath)) return; const r = extract(t, relPath(uri)); if (r.occ.length || r.vars.length) files.push({ ...r, abs: uri.fsPath, rel: relPath(uri) }); }));
  const abs = new Map(files.map((f) => [f.rel, f.abs]));
  const a = analyze(files);
  cache = { analysis: a, abs, scanned: uris.length, at: Date.now() };
  return cache;
}
function payload() {
  const a = cache.analysis;
  return { ...a, matrix: contrastMatrix(a.colors, cfg().get('matrixSize', 10)), scanned: cache.scanned, at: cache.at, absMap: Object.fromEntries(cache.abs) };
}

function show(context) {
  const { panel, reused, post } = createPanel(context, {
    viewType: VIEW, title: 'Design Tokens', script: 'app.js', initial: {},
    onMessage: async (msg, _p, postMsg) => {
      const p = msg.payload || {};
      if (msg.type === 'ready' || msg.type === 'rescan') { await scan(); postMsg('tokens', payload()); }
      else if (msg.type === 'export') await doExport(p.format);
      else if (msg.type === 'open') { const f = cache.abs.get(p.file); if (f) await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(f), { selection: new vscode.Range(p.line, 0, p.line, 0) }); }
    }
  });
  if (!reused) { current = { panel, post }; panel.onDidDispose(() => { current = null; }); }
  else scan().then(() => post('tokens', payload()));
}

async function doExport(format) {
  if (!cache) await scan();
  const fmt = format || (await vscode.window.showQuickPick([{ label: 'CSS custom properties', id: 'css' }, { label: 'SCSS variables', id: 'scss' }, { label: 'Tailwind theme', id: 'tailwind' }, { label: 'W3C Design Tokens (JSON)', id: 'json' }], { placeHolder: 'Export tokens as…' }) || {}).id;
  if (!fmt) return;
  const text = exportTokens(cache.analysis, fmt);
  const lang = { css: 'css', scss: 'scss', tailwind: 'javascript', json: 'json' }[fmt];
  if (cfg().get('exportToFile', false)) await saveText(text, { css: 'tokens.css', scss: '_tokens.scss', tailwind: 'tailwind.tokens.js', json: 'tokens.json' }[fmt], {});
  else await openUntitled(text, lang);
}

/** Map of colour -> CSS variable name from CSS-like documents open + last scan. */
function varIndex(doc) {
  const idx = new Map();
  if (cache) cache.analysis.vars.filter((v) => v.color && v.name.startsWith('--')).forEach((v) => { if (!idx.has(v.color)) idx.set(v.color, v.name); });
  extract(doc.getText(), '').vars.filter((v) => v.color && v.name.startsWith('--')).forEach((v) => { if (!idx.has(v.color)) idx.set(v.color, v.name); });
  return idx;
}

class TokenFixes {
  provideCodeActions(doc, range) {
    if (!['css', 'scss', 'less', 'sass', 'vue', 'svelte', 'html'].includes(doc.languageId)) return [];
    const line = doc.lineAt(range.start.line); const r = extract(line.text, '');
    const idx = varIndex(doc); const out = [];
    r.occ.filter((o) => o.type === 'color' && !o.isVar).forEach((o) => {
      const v = idx.get(o.value); let target = v;
      let label = v ? `Replace ${o.raw} with var(${v})` : null;
      if (!v) { let best = null; idx.forEach((name, col) => { const d = deltaE(col.slice(0, 7), o.value.slice(0, 7)); if (d < 3 && (!best || d < best.d)) best = { name, d }; }); if (best) { target = best.name; label = `Replace ${o.raw} with var(${best.name}) (near match, ΔE ${best.d.toFixed(1)})`; } }
      if (!target) return;
      const a = new vscode.CodeAction(label, vscode.CodeActionKind.RefactorRewrite.append('designTokens'));
      a.edit = new vscode.WorkspaceEdit(); a.edit.replace(doc.uri, new vscode.Range(line.lineNumber, o.start, line.lineNumber, o.end), doc.languageId === 'scss' && target.startsWith('$') ? target : `var(${target})`);
      out.push(a);
    });
    return out;
  }
}

const hover = {
  provideHover(doc, pos) {
    const range = doc.getWordRangeAtPosition(pos, /#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\([^)]*\)/);
    if (!range) return null;
    const c = normColor(doc.getText(range)); if (!c) return null;
    const hex = c.slice(0, 7); const idx = varIndex(doc);
    const md = new vscode.MarkdownString();
    md.appendMarkdown(`**${c}**${idx.get(c) ? ` · token \`${idx.get(c)}\`` : ''}\n\n`);
    md.appendMarkdown(`Contrast on white: **${contrast(hex, '#ffffff').toFixed(2)}:1** ${contrast(hex, '#ffffff') >= 4.5 ? '✅ AA' : '⚠️ below AA'} · on black: **${contrast(hex, '#000000').toFixed(2)}:1**\n\n`);
    if (cache) { const near = cache.analysis.colors.filter((x) => x.value !== c && x.value.length === 7 && deltaE(x.value, hex) < 3).slice(0, 3); if (near.length) md.appendMarkdown(`Near-duplicates in workspace: ${near.map((n) => `\`${n.value}\` (${n.count}×)`).join(', ')}`); }
    return new vscode.Hover(md, range);
  }
};

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('designTokens.open', () => show(context)),
    vscode.commands.registerCommand('designTokens.export', () => doExport()),
    vscode.languages.registerCodeActionsProvider(LANGS.map((l) => ({ language: l })), new TokenFixes(), { providedCodeActionKinds: [vscode.CodeActionKind.RefactorRewrite] }),
    vscode.languages.registerHoverProvider(LANGS.map((l) => ({ language: l })), hover),
    vscode.workspace.onDidSaveTextDocument((d) => { if (current && LANGS.includes(d.languageId)) scan().then(() => current && current.post('tokens', payload())); })
  );
  return { extract, analyze };
}
function deactivate() {}
module.exports = { activate, deactivate };
