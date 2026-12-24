# T.O X Viewer UI Style Rules

These rules govern the 3D viewer control dock (`#vui`, `#vuiBar`, `#vuiPop`) in `index.html`.

## Design Tokens

| Token | Value | Purpose |
|---|---|---|
| `--vui-h` | `44px` | Standard button and touch-target height everywhere |
| `--vui-gap` | `6px` | Uniform spacing between buttons, rows, and panels |
| `--vui-r` | `10px` | Control corner radius (`12px` for outer dock/panel) |
| `--vui-bg` | `rgba(16,20,26,.84)` | Dock and dropdown panel surface (with blur) |
| `--vui-bg-2` | `rgba(255,255,255,.08)` | Secondary button background |
| `--vui-fg` | `#f4f6f8` | Primary foreground text and icon colour |
| `--vui-line` | `rgba(255,255,255,.18)` | Hairline divider and border colour |
| `--vui-accent` | `#1e88e5` | Active tab / toggle accent and focus ring |
| `--vui-ok` | `#34a853` | Active external service (Google 3D on) |
| Exit state | `#c62828` / `#e53935` | High-contrast Exit action while in full screen |
| `--vui-font` | `600 12px/1 Arial,Tahoma,sans-serif` | Uniform button typography |
| Icon box | `16×16px` (`font-size: 15px`) | Fixed icon slot on all buttons and summaries |

## Layout & Anti-Overlap Rules

1. **Normal dashboard first:** The viewer always opens inside the normal dashboard, never automatically in full screen.
2. **One dock (`#vui`):** Legacy bars (`#pxSys`, `#pxLay`, `#pxSysOpt`, `[data-syxfstop]`) stay hidden so two controls never compete for the same corner.
3. **Quick-options bar (`#vuiBar`):** Always one tap away with 5 uniform buttons:
   - **Layers** (`☰`) — opens the collapsible system/discipline layer dropdowns.
   - **Views** (`⌗`) — opens the collapsible Views dropdown (`Top`, `Iso`, `Front`, `Side`, `Full screen`, `Reset view`).
   - **Measure** (`⟋`) — triggers distance measurement.
   - **Reset / Exit** (`↺` / `✕`) — resets view, or turns red **Exit** in full screen.
   - **Photos** (`◎`) — opens the site photos gallery.
4. **Dropdown panel (`#vuiPop`):** Stacked above `#vuiBar` in a flex column so it can never overlap `#vuiBar`. Height is dynamically capped to `host.clientHeight - bar.offsetHeight - 26`.
5. **Responsive breakpoints (host-width + viewport aware):**
   - **Host ≥ 560 px (1440 px dashboard & full screen):** Right-aligned auto-width toolbar with horizontal icon + label buttons (`min-width: 44px; height: 44px`).
   - **Host < 560 px (768 px split dashboard pane & 375 px phone):** JS toggles `.vui-narrow` on `#vui`, compacting `#vuiBar` into a 5-column equal grid (`repeat(5, minmax(0, 1fr))`) with stacked icon + short label (`10px`, `9.5px` at `≤ 390px`).
   - **Dashboard clearance (`#view:not(.xfs)`):** `#vui` sits at `bottom: 38px` and leaves `left: 48px` clearance (`max-width: calc(100% - 58px)`) so it never collides with the left vertical toolbar (`+ / - / PNG`) or the bottom-left site chip (`الموقع العام`).
6. **Dismissal & accessibility:** Outside tap (`pointerdown`) and `Escape` close `#vuiPop`; focus rings use `2px solid var(--vui-accent)`; all controls expose `aria-label`, `title`, and `aria-expanded` where applicable.
