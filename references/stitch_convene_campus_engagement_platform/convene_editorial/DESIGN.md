---
name: Convene Editorial
colors:
  surface: '#f8f9ff'
  surface-dim: '#d0dbed'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e6eeff'
  surface-container-high: '#dee9fc'
  surface-container-highest: '#d9e3f6'
  on-surface: '#121c2a'
  on-surface-variant: '#404846'
  inverse-surface: '#27313f'
  inverse-on-surface: '#eaf1ff'
  outline: '#717976'
  outline-variant: '#c0c8c5'
  surface-tint: '#3a665d'
  primary: '#3a665d'
  on-primary: '#ffffff'
  primary-container: '#6f9c91'
  on-primary-container: '#00332b'
  inverse-primary: '#a1d0c4'
  secondary: '#466274'
  on-secondary: '#ffffff'
  secondary-container: '#c6e4f9'
  on-secondary-container: '#4a6678'
  tertiary: '#5f5b79'
  on-tertiary: '#ffffff'
  tertiary-container: '#948fb0'
  on-tertiary-container: '#2c2844'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#bdece0'
  primary-fixed-dim: '#a1d0c4'
  on-primary-fixed: '#00201b'
  on-primary-fixed-variant: '#214e45'
  secondary-fixed: '#c9e6fc'
  secondary-fixed-dim: '#adcadf'
  on-secondary-fixed: '#001e2d'
  on-secondary-fixed-variant: '#2e4a5b'
  tertiary-fixed: '#e5deff'
  tertiary-fixed-dim: '#c8c2e5'
  on-tertiary-fixed: '#1b1832'
  on-tertiary-fixed-variant: '#474360'
  background: '#f8f9ff'
  on-background: '#121c2a'
  surface-variant: '#d9e3f6'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-lg:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '600'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1'
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1'
    letterSpacing: 0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 64px
  container-max: 1200px
---

## Brand & Style

The design system is built for an academic and social environment that prizes clarity, intentionality, and a premium aesthetic. Drawing inspiration from high-end productivity tools and editorial layouts, the style is **Minimalist-Editorial**. 

The brand personality is understated yet sophisticated—avoiding the loud, neon trends of typical social apps in favor of a quiet, professional atmosphere that feels like a well-curated digital campus. The UI utilizes heavy whitespace, crisp borders, and a high-contrast typographic pairing to evoke an emotional response of calm focus and organized elegance.

## Colors

The palette is grounded in a "Paper-White" ecosystem. Backgrounds use a very slight cool grey to allow white cards to pop with subtle elevation. 

- **Primary (Sage Green):** Used for primary actions, success states, and active navigation indicators.
- **Secondary (Dusty Blue):** Used for informational badges, category tags, and secondary interactive elements.
- **Accents (Lavender & Peach):** Reserved for low-frequency highlights, such as event categories or decorative flourishes in an editorial layout.
- **Neutral/Text:** High-contrast charcoal for legibility, with a softer slate grey for meta-data and placeholder text.

## Typography

This design system employs a classic "Serif for Headlines, Sans for Utility" pairing. 

**Playfair Display** provides the editorial character. It should be used for page titles, article headers, and large quotes. It thrives with tight letter-spacing at large sizes.

**Inter** handles all functional UI, navigation, and long-form body text. Its neutral, systematic nature ensures that the interface remains legible and professional even in data-heavy views. Always prioritize generous line height (1.5x+) for body text to maintain the clean, open feel.

## Layout & Spacing

The design system utilizes an **8pt Spacing Grid** to ensure mathematical harmony across all components.

- **Grid Strategy:** A 12-column fixed-width grid (max 1200px) centered for desktop. On mobile, the grid becomes fluid with 16px side margins.
- **Negative Space:** Embracing "The Linear Effect"—using more padding than strictly necessary to separate logical groups. 
- **Alignment:** Consistent use of `md` (16px) or `lg` (24px) padding inside containers and cards to prevent content from feeling crowded.

## Elevation & Depth

Hierarchy is achieved through **Tonal Layering** and **Soft Shadows** rather than heavy gradients.

1.  **Base Layer:** The `#FAFBFC` background.
2.  **Surface Layer:** Cards and containers use `#FFFFFF` with a 1px solid border of `#E8EAED`.
3.  **Elevation Level 1 (Hover/Active):** A very soft, diffused shadow: `0 4px 12px rgba(31, 41, 55, 0.04)`.
4.  **Elevation Level 2 (Modals/Dropdowns):** A more defined shadow for floating elements: `0 12px 24px rgba(31, 41, 55, 0.08)`.

Avoid use of inner shadows or neomorphic extrusions. The goal is a flat, layered paper aesthetic.

## Shapes

The shape language is consistently "Rounded." 

- **Standard Components:** Buttons, input fields, and small cards use a **16px (1rem)** corner radius.
- **Large Surfaces:** Major layout sections or full-screen modals may scale up to **24px (1.5rem)** to emphasize the soft, approachable nature of the platform.
- **Icons:** Use linear/outline icons with a 1.5px or 2px stroke and slightly rounded terminals to match the font geometry.

## Components

### Buttons
- **Primary:** Background `#6F9C91`, text `#FFFFFF`, 16px radius. No shadow on rest; subtle lift on hover.
- **Secondary:** Transparent background, 1px border `#E8EAED`, text `#1F2937`.
- **Tertiary:** No border or background, text `#6B7280`.

### Cards
- Always white (`#FFFFFF`) with a 1px `#E8EAED` border.
- 16px padding as default; 24px for feature cards.
- On hover, the border color may shift to `#6F9C91` or the shadow may deepen slightly.

### Inputs
- Background `#FFFFFF`, 1px border `#E8EAED`, 16px radius.
- Focused state: Border changes to `#6F9C91` with a 2px outer "halo" at 10% opacity.

### Chips & Badges
- Used for categories. Backgrounds should be 10-15% opacity of the accent colors (Sage, Blue, Lavender) with 100% opacity text of the same hue.
- Fully rounded (pill) or 8px radius.

### Navigation
- Sidebar-based or clean top-nav. Use `label-md` for navigation items with 8px spacing between icon and text.
- Active states use a subtle background tint (`#F4F6F8`) and a 2px vertical bar of the primary sage green.