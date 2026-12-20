# 🎨 Design Token Studio

© 2026 Imudaypamu · Source: [github.com/Imudaypamu/design-token-studio](https://github.com/Imudaypamu/design-token-studio)

![VS Code](https://img.shields.io/badge/VS%20Code-%5E1.85-007ACC?logo=visualstudiocode) ![License](https://img.shields.io/badge/license-MIT-green) ![Dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen)

**Every codebase already has a design system. It's just scattered across 400 hex codes.** Design Token Studio scans your stylesheets and components, shows the real palette, type scale and spacing in use, finds colours that are *almost* the same, checks contrast, and turns it all into clean design tokens.

---

## Features

### 🔍 Workspace style inventory
Scans **CSS, SCSS, Sass, LESS, HTML (style attributes and `<style>`), Vue, Svelte, Astro and JSX/TSX** (including styled-components and Tailwind arbitrary values such as `bg-[#2563eb]`).
- Colours in hex, `rgb()`, `hsl()` and named forms, normalised to `#rrggbb[aa]`.
- Font families, sizes (rem → px), weights, line heights, spacing (margin, padding, gap, inset), border radius and box shadows.
- CSS custom properties and SCSS/LESS variables, with usage counts and **unused variable** detection.

### 📊 Dashboard
- **Palette by hue** (Red → Pink, then Grays): swatches with usage counts and token names. Click to jump to the first use.
- **Near-duplicate colours**: pairs within ΔE 2.5 in the perceptual OKLab space (e.g. `#2563eb` vs `#2463ea`).
- **WCAG contrast matrix** for the top colours, with AA / AAA / AA-large / fail for every text-on-background pair.
- **Type scale** rendered at real sizes, plus font families, weights and line heights.
- **Spacing scale** chart with **4px-grid compliance**, radius previews and shadow previews.
- KPIs: number of colours, **token adoption** (`var()` vs hard-coded), variables, font sizes and spacing values.
- Insights: consolidation opportunities with concrete suggestions.

### 🛠 In the editor
- **Refactor**: replace a hard-coded colour with `var(--token)` when a variable has the same value, or a perceptually near one (ΔE < 3).
- **Hover** any colour for its token, contrast on white and black, and near-duplicates elsewhere in the workspace.

### 📤 Export tokens
`Design Tokens: Export Design Tokens…` generates suggested names (`color-blue-500`, `space-3`, `radius-md`…) as:
- **CSS custom properties** (`:root { --… }`)
- **SCSS variables**
- **Tailwind** `theme.extend` config
- **W3C Design Tokens** JSON (`$value` / `$type`)

## Commands
| Command | Description |
|---|---|
| `Design Tokens: Open Design Token Studio` | Scan and open the dashboard |
| `Design Tokens: Export Design Tokens…` | Export in the chosen format |

## Settings
| Setting | Default | Description |
|---|---|---|
| `designTokens.include` | `**/*.{css,scss,sass,less,html,vue,svelte,jsx,tsx,astro}` | Files scanned |
| `designTokens.maxFiles` | `3000` | Scan limit |
| `designTokens.matrixSize` | `10` | Colours in the contrast matrix |
| `designTokens.exportToFile` | `false` | Save exports to a file |

## Samples
[`samples/`](samples/) has a theme stylesheet with near-duplicate and hard-coded colours, an SCSS component file and an HTML hero with inline styles.

<!-- common:start -->
## Installation

**From a release (recommended)**

1. Download `design-token-studio-x.y.z.vsix` from the [Releases](https://github.com/Imudaypamu/design-token-studio/releases) page.
2. In VS Code, open the Extensions view → `⋯` menu → **Install from VSIX…** and pick the file.
   Or from a terminal: `code --install-extension design-token-studio-1.0.0.vsix`

**From source**

```bash
git clone https://github.com/Imudaypamu/design-token-studio.git
cd design-token-studio
code .        # then press F5 to launch an Extension Development Host
```

The extension is written in plain JavaScript with **zero runtime dependencies**. There's no `npm install` and no build step.

## Development

| Task | Command |
|---|---|
| Run unit tests | `node test/run.js` (or `npm test`) |
| Debug the extension | Open the folder in VS Code and press **F5** |
| Build a `.vsix` | `npx @vscode/vsce package` |
| Publish to the Marketplace | `npx @vscode/vsce publish` (requires a publisher + PAT) |

Project layout:

```
extension.js      # activation, commands, providers
lib/              # analysis engine (unit-tested, no VS Code dependency) + webview helper
media/            # dashboard UI: app.js, ui.css and charts.js (self-contained SVG charts, no CDN)
samples/          # example inputs to try the extension instantly
test/             # zero-dependency unit tests
```

## Branching model

| Branch | Purpose |
|---|---|
| `main` | Stable, released code. Every commit is tagged and shippable. |
| `develop` | Integration branch. Feature branches merge here first. |
| `release` | Release staging: version bumps, changelog and final QA before merging into `main`. |

Workflow: `feature/*` → `develop` → `release` → `main` (tagged `vX.Y.Z`).

## License

[MIT](LICENSE) · © 2026 Imudaypamu · Source: [github.com/Imudaypamu/design-token-studio](https://github.com/Imudaypamu/design-token-studio)
<!-- common:end -->
