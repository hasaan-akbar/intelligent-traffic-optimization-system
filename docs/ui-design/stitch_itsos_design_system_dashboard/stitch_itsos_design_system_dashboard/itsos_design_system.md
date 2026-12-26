---
name: "ITSOS Command Center"
description: "Enterprise dark-mode design system for the Intelligent Traffic Signal Optimization System (ITSOS) command center."
---

## Overview

ITSOS (Intelligent Traffic Signal Optimization System) is an enterprise traffic engineering and AI optimization platform built for municipal traffic engineers, simulation researchers, and operations leads. The interface evokes a calm, high-precision intelligent traffic command center: authoritative, data-dense without clutter, and engineered for extended monitoring and analytical comparison.

- **Design Style:** Dark-first Corporate/Technical Command Center. Relies on deep navy tonal layering, crisp 1px borders, tabular numeric alignment, and restrained semantic accents.
- **Target Architecture:** Desktop-first responsive web application (React + Vite frontend, Python FastAPI backend) that adapts cleanly to tablet and mobile viewports.

## Colors

The palette anchors on a deep navy canvas (`background` / `surface`) with a darker navy navigation rail (`surface-container-lowest`) and stepped slate-navy card surfaces (`surface-container`). Electric blue (`primary-container`) drives primary actions and active navigation states, while emerald (`success`), amber (`warning`), and red (`error`) are reserved strictly for operational states, traffic congestion severity, and system alerts.

```yaml
colors:
  primary: "#B4C5FF"
  on-primary: "#002A78"
  primary-container: "#2563EB"
  on-primary-container: "#FFFFFF"
  secondary: "#A3ABC4"
  on-secondary: "#131B2E"
  secondary-container: "#222A3D"
  on-secondary-container: "#DAE2FD"
  success: "#34D399"
  on-success: "#022C22"
  success-container: "#064E3B"
  on-success-container: "#A7F3D0"
  warning: "#FBBF24"
  on-warning: "#451A03"
  warning-container: "#78350F"
  on-warning-container: "#FDE68A"
  error: "#F87171"
  on-error: "#450A0A"
  error-container: "#7F1D1D"
  on-error-container: "#FECACA"
  background: "#0B1326"
  on-background: "#DAE2FD"
  surface: "#0B1326"
  surface-container-lowest: "#060E20"
  surface-container-low: "#131B2E"
  surface-container: "#171F33"
  surface-container-high: "#222A3D"
  surface-container-highest: "#2D3449"
  on-surface: "#DAE2FD"
  on-surface-variant: "#A3ABC4"
  outline: "#8D90A0"
  outline-variant: "#333C52"
```

## Typography

Typography pairs **Inter** for all interface headlines, navigation, and body copy with **JetBrains Mono** for intersection IDs, signal phase timings, simulation seeds, and telemetry metrics. All numerical tables, KPIs, and timestamps use `tabular-nums` for vertical scanability.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

ITSOS uses a **12-column responsive fluid grid** inside a structured application shell, built on a strict **4px/8px spacing scale**.

- **Authenticated App Shell:**
  - **Left Sidebar (`256px` fixed on `lg:` and above):** Persistent dark navy rail (`surface-container-lowest`) with `1px` right border (`outline-variant`). Houses the ITSOS brand mark, 10 primary navigation destinations (`Dashboard`, `Intersections`, `Simulations`, `Video Analysis`, `GA Optimization`, `RL Training`, `Experiments`, `Comparison`, `Reports`, `Settings`), and an anchored `Logout` action at the bottom. Collapses into a slide-over drawer on tablet/mobile (`< 1024px`).
  - **Top Navigation (`64px` height):** Sticky header (`surface-container-low`) with `1px` bottom border (`outline-variant`). Contains the mobile menu trigger, breadcrumb + current page title, contextual search input (where appropriate), notification bell with unread indicator, and user profile/account menu.
  - **Main Content Area:** Fluid workspace (`surface`) with `24px` (`gutter-lg`) padding on desktop and `16px` (`gutter-md`) on mobile/tablet.
- **Unauthenticated Auth Layout:** Separate centered single-card layout on `surface` with no sidebar or top navigation.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **tonal surface stepping** and **subtle 1px borders** (`outline-variant`) rather than heavy drop shadows or frosted glass.

- **Level 0 (Canvas):** `surface` (`#0B1326`) for the main workspace background.
- **Level 1 (Navigation Chrome):** `surface-container-lowest` (`#060E20`) for the sidebar and `surface-container-low` (`#131B2E`) for the top bar.
- **Level 2 (Cards & Tables):** `surface-container` (`#171F33`) with a `1px solid` `outline-variant` border.
- **Level 3 (Interactive / Hover / Popovers):** `surface-container-high` (`#222A3D`) and `surface-container-highest` (`#2D3449`) for active states, dropdown menus, and modal dialogs.

## Shapes

Corners are crisp and technical—never overly rounded or pill-heavy on structural containers.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. Interactive controls respond immediately; drawers and modals decelerate cleanly into place. Decorative loops, pulsing dots without live telemetry meaning, and layout-thrashing animations are prohibited. All transitions respect `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Technical, objective, and concise. Avoid marketing buzzwords.
- **Capitalisation:** Sentence case for page titles, card headers, table headers, and button labels (`Run SUMO simulation`, `Export report`). Title case for proper system modules in the sidebar (`GA Optimization`, `RL Training`).
- **Data Integrity & Illustrative Labeling:** Never fabricate or claim actual ML/simulation execution results. Whenever illustrative sample data is shown (such as previewing dashboard metrics or controller comparisons prior to backend execution), label it clearly with a subtle `Illustrative sample` badge or banner so engineers never confuse preview data with live FastAPI/SUMO output.
- **States:** Every data-driven module (tables, charts, simulation runners) must support explicit **Empty**, **Loading**, and **Error** states with a clear recovery action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Do's and Don'ts

- **Do** use realistic traffic engineering entities (e.g., *Intersection INT-104: 5th Ave & Pine St*, *Webster's Method*, *Queue Length (veh)*, *Avg. Control Delay (s/veh)*, *SUMO v1.20*).
- **Do** keep authenticated shell markup identical across all authenticated views.
- **Do** design every component cleanly for modular React + Tailwind translation.
- **Don't** use excessive gradients, neon glow blobs, or glassmorphism (`backdrop-blur`).
- **Don't** invent actual ML training results or claim algorithms have executed when showing static UI previews.
