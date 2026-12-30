# Kolybri Design System — Material 3 Expressive × Baloo 2

Source of truth: [`src/themes/tokens.ts`](src/themes/tokens.ts), [`src/themes/color.ts`](src/themes/color.ts), [`src/themes/responsive.ts`](src/themes/responsive.ts), and [`src/components/ui/`](src/components/ui/index.ts).

## 1. Typography (15 Official M3E Styles)

Never pass raw `size={...}` overrides or `maxFontSizeMultiplier`. Use the 15 official M3E presets:

- **Display**: `display.lg` (57), `display.md` (45), `display.sm` (36)
- **Headline**: `headline.lg` (32), `headline.md` (28), `headline.sm` (24)
- **Title**: `title.lg` (22), `title.md` (16), `title.sm` (14)
- **Body**: `body.lg` (16), `body.md` (14), `body.sm` (12)
- **Label**: `label.lg` (14), `label.md` (12), `label.sm` (11 — hard floor for Baloo 2)

Two documented micro-calibrations for **Baloo 2**:

1. Tighter `lineHeight` (~1.25–1.35× vs Roboto's 1.5×) to match visual density.
2. Softened `letterSpacing` because Baloo 2 is a wider, rounded display typeface.

Use orthogonal `<Text>` props instead of creating new presets:

- `emphasized` — shifts to M3E Emphasized weight (e.g. `title.md` → `bold`).
- `uppercase` — applies uppercase + `+0.6` eyebrow tracking.

## 2. Spacing Grid (Strict 4dp + 2dp Optical Micro-Grid)

Use `spacing.*`: `xxs: 2` _(optical micro-grid only: tight `title + meta` pairs & compact pill padding, enforcing Gestalt `innerGap < outerPadding`)_, `xs: 4`, `sm: 8`, `smMd: 12`, `md: 16`, `mdLg: 20`, `lg: 24`, `xl: 32`, `xxl: 48`.
Screen rhythm tokens: `screenX: 20`, `tileGap: 4`, `cardGap: 8`, `sectionGap: 20`, `heroGap: 24`.
Standard 2-line list card envelope: `paddingHorizontal: 16`, `paddingVertical: 12`, `gap: 2` (total height ~`63 dp` with `Baloo 2` optical breathing room).
See [`DESIGN_DECISIONS.md`](DESIGN_DECISIONS.md) for the complete element-by-element decision rules.

## 3. Corner Radius (Official M3E, 4dp Grid)

Use `radius.*` (concentric rule inside nested containers: `R_inner = R_outer - padding`):

- `tile: 4` (XS — detached inner tiles, micro badges)
- `sm: 8` (S — compact chips, concentric icon wraps)
- `input: 12` (M — inputs, buttons)
- `md: 16` (L — compact secondary containers)
- `card: 16` (L — main cards, hero cards, aligned with `cardPadH`)
- `modal: 28` (XL — modals & sheets)
- `pill: 999` (pills, circular icon buttons)

## 4. Responsive Layout

- Reference width: `BASE_WIDTH = 360` (scale clamped `0.90–1.08`).
- Always use `useResponsive()` (`screenX`, `ms(size, factor)`, `isCompact`, `columns`, `gutter`).
- Wrap main screen content in `<ContentFrame>` (`maxWidth: 560` on tablets/foldables).
- Use `minHeight` instead of fixed `height` on cards containing text.

## 5. Icons, Tints, Contrast & Touch Targets

- **Icons**: `iconSize` (`xs: 12`, `sm: 16`, `md: 20`, `lg: 24`).
- **Tints**: `getTintAlpha(isDark)` (`soft`, `medium`, `border`, `track`, `band`) — never ad-hoc `withAlpha` magic numbers.
- **Subject colors**: kept verbatim from theme/store (no automatic contrast shifting).
- **Touch targets**: `touchTarget.min` (`44`) / `comfortable` (`48`). Use `hitSlop` on compact circular buttons and chips.

## 6. Motion & Accessibility

- Use `motion.*` (`duration`, `accordion`, `stagger`, `spring.spatial`, `effect.enter/exit`).
- Always honor `useReducedMotion()` on animations (`StaggerTile`, `Skeleton`, accordions).
- Always provide `accessibilityRole`, `accessibilityLabel`, and `accessibilityState` on interactive controls.
- Prefer `<Skeleton>` placeholders for initial loading states.

## Migration Tracker

- [x] `Grades` (reference implementation — 100% M3E compliant)
- [x] Shared shell (`src/components/` — Phase 1)
- [x] `Timetable`
- [ ] `Homeworks`
- [x] `Home`
- [x] `Messaging`
- [ ] `Settings`
- [ ] Remove `legacyTypography` in `src/themes/tokens.ts`
