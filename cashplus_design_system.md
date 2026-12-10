---
name: "CashPlus Obsidian & Alabaster Fintech System"
description: "An editorial, high-craft SaaS fintech design system pairing Deep Obsidian navigation, Warm Alabaster surfaces, and precision Indigo-Emerald accents."
---

## Overview

CashPlus is an enterprise-grade fintech website and independent administrative management platform. Moving away from heavy blue gradients, this system adopts an **Editorial Fintech & Studio** aesthetic inspired by modern financial and developer tooling (Mercury, Linear, Stripe).

Deep Obsidian (`#0B0F19`) anchors the administrative sidebar, high-contrast hero moments, and studio toolbars, while Warm Alabaster (`#FAFAF9`) and Pure White (`#FFFFFF`) keep content areas airy, scannable, and effortless to read. Visual hierarchy relies on crisp `1px` hairline borders, modular bento-grid geometry, tabular financial typography, and surgical Indigo (`#4F46E5`), Emerald (`#059669`), and Amber Gold (`#D97706`) accents.

## Colors

The palette pairs neutral stone/slate surfaces with high-contrast Obsidian ink and purposeful semantic accents.

- **Obsidian (`#0B0F19`):** Primary ink, dark navigation sidebar, and studio chrome.
- **Alabaster (`#FAFAF9`) & Pure White (`#FFFFFF`):** Primary canvas and elevated card surfaces.
- **Indigo (`#4F46E5`):** Primary interactive CTAs, active builder selection frames, and focus rings.
- **Emerald (`#059669`):** Live deployment indicators, payment confirmations, and positive financial deltas.
- **Amber Gold (`#D97706`):** Exclusive reward tiers and subtle highlight badges.

```yaml
colors:
  obsidian: "#0B0F19"
  alabaster: "#FAFAF9"
  pure-white: "#FFFFFF"
  indigo-accent: "#4F46E5"
  emerald-accent: "#059669"
  amber-gold: "#D97706"
  hairline-border: "#E4E4E7"
  light:
    primary: "#4338CA"
    on-primary: "#FFFFFF"
    primary-container: "#EEF2FF"
    on-primary-container: "#312E81"
    secondary: "#047857"
    on-secondary: "#FFFFFF"
    secondary-container: "#ECFDF5"
    on-secondary-container: "#064E3B"
    tertiary: "#B45309"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FEF3C7"
    on-tertiary-container: "#78350F"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    background: "#FAFAF9"
    on-background: "#0B0F19"
    surface: "#FAFAF9"
    surface-dim: "#F4F4F5"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F9FAFB"
    surface-container: "#F4F4F5"
    surface-container-high: "#E4E4E7"
    surface-container-highest: "#D4D4D8"
    on-surface: "#0B0F19"
    surface-variant: "#F4F4F5"
    on-surface-variant: "#52525B"
    outline: "#71717A"
    outline-variant: "#E4E4E7"
    inverse-surface: "#0B0F19"
    inverse-on-surface: "#FAFAF9"
    inverse-primary: "#818CF8"
  dark:
    primary: "#818CF8"
    on-primary: "#1E1B4B"
    primary-container: "#312E81"
    on-primary-container: "#E0E7FF"
    secondary: "#34D399"
    on-secondary: "#064E3B"
    secondary-container: "#065F46"
    on-secondary-container: "#D1FAE5"
    tertiary: "#FBBF24"
    on-tertiary: "#451A03"
    tertiary-container: "#78350F"
    on-tertiary-container: "#FEF3C7"
    error: "#FCA5A5"
    on-error: "#7F1D1D"
    error-container: "#991B1B"
    on-error-container: "#FEE2E2"
    background: "#0B0F19"
    on-background: "#F4F4F5"
    surface: "#0B0F19"
    surface-dim: "#070A12"
    surface-bright: "#1E293B"
    surface-container-lowest: "#070A12"
    surface-container-low: "#111827"
    surface-container: "#182132"
    surface-container-high: "#1F2937"
    surface-container-highest: "#374151"
    on-surface: "#F4F4F5"
    surface-variant: "#1F2937"
    on-surface-variant: "#A1A1AA"
    outline: "#71717A"
    outline-variant: "#27272A"
    inverse-surface: "#FAFAF9"
    inverse-on-surface: "#0B0F19"
    inverse-primary: "#4338CA"
```

## Typography

**Space Grotesk** gives display headlines architectural authority and crisp geometric character. **Inter** powers all body copy, forms, and dense administrative controls. **JetBrains Mono** renders currency figures, transaction IDs, and deployment hashes with strict tabular alignment.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 54px
    letterSpacing: -1.0px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.75px
  headline-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  title-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Public pages use a **12-column Bento & Editorial Grid** (`1280px` max width, `24px` gutters, `32px` margins). The Admin Dashboard and Visual Page Builder use a **Studio Split Grid** with a `248px` Obsidian sidebar, `56px` top bar, and fluid panels separated by `1px` `#E4E4E7` hairline dividers.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 56px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy is achieved through **crisp 1px hairline borders (`#E4E4E7`)** and **subtle tonal shifts** (`#FFFFFF` cards on `#FAFAF9` alabaster) rather than heavy drop shadows. Only floating builder toolbars and modal overlays use soft ambient shadows (`0 12px 32px -8px rgba(11, 15, 25, 0.12)`).

## Shapes

Architectural, restrained corner radii: `12px` for cards and bento tiles, `8px` for buttons and form inputs, `6px` for small badges and tags, and `9999px` only for status pills.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Snappy, tactile studio motion: `100ms` for hover/focus border transitions and `200ms` cubic-bezier deceleration for drawers and floating toolbars.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 140ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, understated, and precise—institutional confidence without hype.
- **Capitalisation:** Sentence case for headings and descriptions; Title Case for compact navigation and primary buttons.
- **Numbers & dates:** Monospace tabular figures for all financial values, visitor counts, and timestamps.
