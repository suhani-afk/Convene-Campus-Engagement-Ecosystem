---
name: Convene
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae7e7'
  surface-container-highest: '#e4e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#524347'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0f0'
  outline: '#857277'
  outline-variant: '#d7c1c6'
  surface-tint: '#914662'
  primary: '#531430'
  on-primary: '#ffffff'
  primary-container: '#6f2b46'
  on-primary-container: '#ef95b3'
  inverse-primary: '#ffb0c9'
  secondary: '#605e58'
  on-secondary: '#ffffff'
  secondary-container: '#e6e2da'
  on-secondary-container: '#66645e'
  tertiary: '#3d2900'
  on-tertiary: '#ffffff'
  tertiary-container: '#573e0c'
  on-tertiary-container: '#cdaa6e'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffd9e3'
  primary-fixed-dim: '#ffb0c9'
  on-primary-fixed: '#3d021e'
  on-primary-fixed-variant: '#742f4a'
  secondary-fixed: '#e6e2da'
  secondary-fixed-dim: '#c9c6bf'
  on-secondary-fixed: '#1c1c17'
  on-secondary-fixed-variant: '#484741'
  tertiary-fixed: '#ffdea9'
  tertiary-fixed-dim: '#e6c184'
  on-tertiary-fixed: '#271900'
  on-tertiary-fixed-variant: '#5c4211'
  background: '#fcf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e1'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 36px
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
    fontSize: 12px
    fontWeight: '600'
    lineHeight: '1.0'
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: '1.0'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  xxl: 64px
  container-max: 1280px
  gutter: 24px
  margin-mobile: 16px
---

## Brand & Style
The design system embodies a premium, editorial aesthetic that balances the warmth of high-end hospitality with the precision of modern productivity tools. The personality is sophisticated, calm, and intentional.

The style is a hybrid of **Modern Minimalism** and **Editorial Elegance**. It utilizes generous whitespace, refined typography, and subtle tonal layering to create a sense of quiet luxury. Drawing inspiration from high-end digital interfaces, the system prioritizes clarity and high-quality "physical" metaphors—such as soft depth and paper-like surfaces—to evoke an emotional response of trust and effortless organization.

## Colors
The palette is anchored in a sophisticated "Wine" primary color, used sparingly for key actions and brand emphasis. The core experience is driven by a hierarchy of whites and creams:

*   **Primary (#6F2B46):** Used for primary buttons, active states, and brand-defining moments.
*   **Secondary (#F8F4EC):** The "Surface" color. Used for containers, cards, and subtle section backgrounds to provide soft contrast against the page.
*   **Accent (#C9A66B):** Reserved for delicate highlights, decorative borders, or specialized labels to signify premium status.
*   **Background (#FCFBF8):** The base canvas color, providing a clean, "off-white" paper feel.
*   **Text (#2B2B2B):** A charcoal grey that ensures high legibility while appearing softer and more organic than pure black.

## Typography
The typographic system creates an editorial rhythm by pairing a high-contrast serif with a functional sans-serif.

*   **Headlines:** Playfair Display provides an authoritative, literary feel. Use tight line heights for larger displays to maintain visual impact.
*   **Body:** Inter is used for all functional and long-form text to ensure maximum readability and a modern, "app-like" precision.
*   **Labels:** Small utility text should use Inter with increased letter spacing and semi-bold weights to maintain hierarchy without competing with headlines.

## Layout & Spacing
This design system utilizes a **Fixed Grid** approach for desktop to maintain an editorial, magazine-like feel, while transitioning to a **Fluid Grid** for mobile devices.

*   **Desktop:** 12-column grid with a maximum width of 1280px. Gutters are fixed at 24px to provide ample breathing room.
*   **Tablet:** 8-column grid with 24px margins.
*   **Mobile:** 4-column fluid grid with 16px margins.
*   **Rhythm:** Vertical spacing should follow a strict 4px/8px baseline, prioritizing `lg` (24px) and `xl` (40px) gaps between sections to preserve the "Minimalist" aesthetic.

## Elevation & Depth
Hierarchy is achieved through **Tonal Layering** and **Ambient Shadows**.

1.  **Surfaces:** The Background (#FCFBF8) is the lowest level. Primary containers and cards use the Secondary color (#F8F4EC) to sit "above" the background without needing harsh shadows.
2.  **Shadows:** When elevation is required (e.g., dropdowns, floating action buttons), use extremely diffused, low-opacity shadows. The shadow color should be a mix of the Neutral (#2B2B2B) with a tiny hint of the Primary (#6F2B46) to keep the depth feeling warm rather than grey.
3.  **Outlines:** Use subtle 1px borders in a slightly darker shade of the Secondary color for input fields and non-elevated cards to maintain a clean, structured look.

## Shapes
The shape language is "Rounded," favoring soft, approachable geometry that reflects modern premium software.

*   **Standard Elements:** Buttons, input fields, and small cards use a 12px (`rounded-md`) radius.
*   **Large Containers:** Main content areas or large modal overlays use a 16px (`rounded-lg`) radius.
*   **Specialty:** Small tags or chips may use a fully rounded "pill" shape (rounded-full) for clear visual distinction from interactive buttons.

## Components
Consistent component styling ensures the interface feels unified and high-end.

*   **Buttons:** Primary buttons are solid Wine (#6F2B46) with white text. Secondary buttons use the Warm Cream surface with a thin Soft Gold (#C9A66B) border or Charcoal text. All buttons have 12px rounding.
*   **Cards:** Use the Secondary color (#F8F4EC) for the card background. Forfeit heavy shadows in favor of a 1px border (#E8E4DC).
*   **Input Fields:** Use a white background with a 1px border. On focus, the border transitions to Soft Gold or Wine. Label text should be Charcoal, using the `label-md` typography style.
*   **Lists:** Items should be separated by thin, light horizontal rules. Use generous vertical padding (16px) to maintain the airy editorial feel.
*   **Chips/Badges:** Use the Accent color (#C9A66B) at 10% opacity for the background, with the text in the full-weight Accent color for a sophisticated, low-contrast "tag" look.
*   **Navigation:** Use the Primary serif font for top-level navigation items to establish the brand voice immediately upon entry.