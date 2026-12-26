---
name: studio-ui
description: Use when changing the /studio interface (canvas, component library, side panel tabs, toolbar, legend, status bar, mobile sheet). Covers the layout, state and React Flow conventions so changes don't regress canvas behaviour.
---

# Studio UI conventions

## Layout (src/pages/StudioPage.tsx)

- Desktop (`min-width: 1024px`, via `useMediaQuery`) has three columns: the library `aside` (w-64), the canvas `section` (flex-1), and the side panel `aside#studio-side-panel` (400px) with the tabs Brief / Inspect / Validation / Cost / Score.
- Below 1024px there are no side columns. A bottom tab bar (`nav[aria-label="Studio panels"]`) opens a bottom sheet instead.
- `open(tab)` is the one entry point for "show this tab". On desktop it also expands a collapsed side panel.

## Collapse controls

- The side panel collapses from a toggle in `StudioToolbar` (the `panel` prop, desktop only). The aside animates `width` to 0 but **stays mounted**. Its inner 400px box is `inert` while collapsed, so tab and form state survive. Don't switch to conditional rendering.
- The edge legend (`EdgeLegend` in `ArchitectureCanvas.tsx`) collapses to a "Legend" button. It shows from `md` up only.
- Both preferences use `useSessionFlag` (`src/utils/use-session-flag.ts`, sessionStorage keys `as.studio.*`). Reuse it for any new session-scoped UI preference. Don't add new persistence infrastructure.

## Canvas (src/components/architecture-canvas/ArchitectureCanvas.tsx)

- React Flow resizes itself with its own ResizeObserver when the container changes. Don't call `fitView` on layout changes. It only runs when nodes are added and on Align.
- Overlays go in a React Flow `<Panel position=…>` (already absolutely positioned) so they don't intercept pane drag, zoom or selection. The top of the canvas is one full-width panel, a flex row: the legend on the left; on the right a column with the design status card (passed in as `status` from `StudioPage`) above Zone / Text / Align. Put new top overlays in that panel, not in a separate absolutely positioned box. Bottom-left = Controls and Find, plus the MiniMap.
- The tour (`studio/StudioTour.tsx`) highlights elements by `data-tour` attributes. If you move or rename a highlighted area, keep its `data-tour` value, and update `STUDIO_TOUR` copy when the UI it describes changes. e2e tests start with the tour marked as seen (`playwright.config.ts`).
- Edge colours come from `PALETTE[theme]` (`src/theme.ts`). Keep the light and dark palettes in sync with `src/styles/index.css`.
- Undo: take one snapshot per gesture (`store.apply(a => a, true)` at drag start), not one per pixel.

## Styling

- Use existing tokens and helpers: `Button` variants (`primary`, `ghost`, `subtle`, `danger`), `SectionLabel`, `bg-panel/90 backdrop-blur border-line` for floating controls, `text-[12.5px]` / `text-[10.5px]` sizes as used nearby.
- Use icons from `lucide-react` only. Check the export exists in `node_modules/lucide-react/dist/esm/icons/`.
- Animations: subtle (150–200ms). `prefers-reduced-motion` is already handled globally in `index.css`.
- Every icon-only button needs `aria-label` and `title`. Disclosure toggles need `aria-expanded` (and `aria-controls` when the target has an id).
