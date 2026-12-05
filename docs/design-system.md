# SharpRunner design system

This document describes the Phase 2B foundation implemented in `frontend/src/styles/tokens.css` and the shared components that currently adopt it. The system is deliberately incremental: importing the tokens does not restyle existing pages, and page-specific migration remains opt-in.

## Principles

- Preserve SharpRunner's navy, blue, cyan, and teal identity and its Filipino-inspired learning and game artwork.
- Build hierarchy with typography, alignment, spacing, borders, and surface contrast before adding shadow or decoration.
- Keep controls direct and familiar. Standard controls use 6–8px radii; ordinary surfaces use 8–12px; dialogs use 12–16px.
- Keep a visible text or icon cue alongside status color. Color alone must not communicate grades, rewards, warnings, errors, or game results.
- Prefer a 44px control height where layout permits, without retroactively resizing gameplay, map, Monaco, or other spatially constrained controls.
- Preserve browser zoom, user font-size preferences, keyboard access, and reduced-motion preferences.

## Token contract

All shared custom properties use the `--sr-` namespace. Page-level code may override semantic roles inside a scoped theme root, but must not redefine generic variables on `:root`.

### Color roles

| Role | Token | Default |
| --- | --- | --- |
| Canvas | `--sr-color-canvas` | `#f4f7f9` |
| Surface | `--sr-color-surface` | `#ffffff` |
| Subtle surface | `--sr-color-surface-subtle` | `#f8fbfd` |
| Elevated surface | `--sr-color-surface-elevated` | `#ffffff` |
| Primary text | `--sr-color-text` | `#0b1f33` |
| Secondary text | `--sr-color-text-secondary` | `#526779` |
| Muted text | `--sr-color-text-muted` | `#66788a` |
| Subtle/strong borders | `--sr-color-border-subtle`, `--sr-color-border-strong` | `#dce9f0`, `#aebfcb` |
| Primary action | `--sr-color-action-primary` | `#1769aa` |
| Secondary action | `--sr-color-action-secondary` | `#0e7490` |
| Destructive action | `--sr-color-action-destructive` | `#c92a2a` |
| Focus | `--sr-color-focus` | `#217fc2` |
| Disabled surface/text/border | `--sr-color-disabled-*` | neutral semantic roles |
| Success | `--sr-color-success*` | green text, surface, and border roles |
| Warning | `--sr-color-warning*` | amber text, surface, and border roles |
| Error | `--sr-color-error*` | red text, surface, and border roles |
| Information | `--sr-color-info*` | blue text, surface, and border roles |

Brand primitives (`--sr-color-brand-*`) are for intentional brand work. Components should usually consume semantic roles instead.

Learning roles include `--sr-color-reward-xp`, `--sr-color-grade-strong`, `--sr-color-grade-developing`, `--sr-color-grade-needs-support`, and the `--sr-color-game-*` family. These roles do not remove the requirement for supporting copy, symbols, or accessible labels.

The current legacy Button uses `--sr-color-legacy-action` and `--sr-color-legacy-action-surface` so existing gameplay and map visuals remain byte-for-byte equivalent in color while consumers migrate later.

### Approved text combinations

The following token pairs were calculated in sRGB. They are approved for normal text at their recorded values, but rendered pages still require browser measurement because opacity, font rendering, overlays, and inherited backgrounds can change the result.

| Foreground / background | Contrast |
| --- | ---: |
| Primary text `#0b1f33` / white | 16.69:1 |
| Secondary text `#526779` / white | 5.87:1 |
| Muted text `#66788a` / white | 4.55:1 |
| Primary action `#1769aa` / white | 5.77:1 |
| Secondary action `#0e7490` / white | 5.36:1 |
| Error `#c92a2a` / white | 5.46:1 |
| Success `#087f5b` / white | 5.00:1 |
| Warning `#8a5200` / white | 6.39:1 |
| XP text `#7a5700` / XP surface `#fff4c9` | 5.97:1 |
| Developer primary text `#e6edf3` / canvas `#0d1117` | 16.02:1 |
| Developer muted text `#90a4b5` / canvas `#0d1117` | 7.36:1 |
| Developer action `#79b4ff` / canvas `#0d1117` | 8.82:1 |

Do not use the pale status borders as text colors, white text on the yellow reward color, or muted text over an unknown image or gradient.

## Typography

The available families are:

- `--sr-font-ui`: Inter with system fallbacks. It is the approved application UI face for incremental page migration.
- `--sr-font-code`: JetBrains Mono with platform monospace fallbacks for code and developer metadata.
- `--sr-font-brand`: Montserrat for the existing landing/marketing identity.
- `--sr-font-map-story`: Georgia for intentional curriculum-map story copy.

Inter and JetBrains Mono are both licensed under SIL Open Font License 1.1 by their official projects. They are loaded alongside the existing Montserrat request in `index.css`; system fallbacks remain usable when the remote font request is unavailable. Phase 2B does not globally apply Inter, so existing layout metrics remain stable. See the [Inter license](https://github.com/rsms/inter/blob/master/LICENSE.txt) and [JetBrains Mono license](https://github.com/JetBrains/JetBrainsMono/blob/master/OFL.txt).

Type roles range from `--sr-font-size-caption` (0.75rem) through `--sr-font-size-section-title` (1.375rem), plus a clamped `--sr-font-size-page-title`. Body and UI roles use `rem`, and line-height roles are unitless. Avoid fixed-pixel body text and avoid oversized page titles in data-heavy interfaces.

## Spacing, borders, and elevation

The spacing scale is `--sr-space-1`, `2`, `3`, `4`, `5`, `6`, `8`, `10`, `12`, `16`, and `24`, representing 4px through 96px at the default root size.

Use:

- `--sr-radius-control-sm` or `--sr-radius-control` for inputs and standard buttons.
- `--sr-radius-surface-sm` or `--sr-radius-surface` for cards and panels.
- `--sr-radius-dialog` for dialogs.
- `--sr-radius-special` and `--sr-radius-pill` only for deliberate special treatments such as circular status controls or tags that genuinely need a capsule shape.

Prefer `--sr-color-border-subtle` and surface contrast over shadows. `--sr-shadow-raised` is for dropdowns or temporarily raised content; `--sr-shadow-overlay` is for modal overlays. Neither is a default card treatment.

## Layout and responsive conventions

`--sr-content-reading`, `--sr-content-standard`, and `--sr-content-wide` are available conventions, not universal wrappers. Teacher/admin tables, gameplay, maps, Monaco, and analytics may use the available viewport where their task requires it. `--sr-page-gutter` provides a fluid standard gutter.

The compact (30rem), tablet (48rem), and desktop (64rem) breakpoint tokens document shared conventions. CSS custom properties cannot be used directly in media-query conditions, so media queries must use the matching literal rem value. Existing game orientation and map breakpoints remain specialized and must not be mechanically replaced.

## Motion and focus

Common durations are 120ms, 180ms, and 240ms with a restrained standard easing curve. Under `prefers-reduced-motion: reduce`, token durations become 1ms. New components must avoid hover transforms and decorative motion; progress or gameplay motion may retain task-specific behavior with its own reduced-motion path.

Keyboard focus uses a solid `--sr-color-focus` outline or the equivalent `--sr-focus-ring`. Never remove focus styling without an equal or stronger visible replacement. The preferred control target is `--sr-control-height-preferred` (44px).

## Button

`Components/Button/Button.jsx` retains `label`, `variant`, `size`, `type`, `disabled`, `onClick`, ref forwarding, and pass-through button attributes. Existing `primary` and `outline` styles and `sm`/`md`/`lg` dimensions are intentionally preserved for gameplay and map compatibility.

New variants are `secondary`, `tertiary` (with `ghost` as an alias), and `destructive`. `loading` disables activation, adds `aria-busy`, shows a spinner, and replaces the visible label with `loadingLabel`.

```jsx
<Button label="Save changes" variant="secondary" onClick={save} />
<Button
  label="Delete lesson"
  variant="destructive"
  loading={deleting}
  loadingLabel="Deleting…"
  onClick={remove}
/>
```

Do not communicate a destructive action only by making the button red, remove the visible loading text, or resize a legacy gameplay control solely to meet the preferred 44px convention.

## FormField

`Components/FormField/FormField.jsx` wraps exactly one native input, select, or textarea. It supplies a stable ID when one is not provided, a persistent label, required/optional text, composed `aria-describedby` references, invalid semantics, helper/error copy, disabled forwarding, and optional leading/trailing controls.

```jsx
<FormField
  id="school-email"
  label="School email"
  required
  helperText="Use the address provided by your school."
  error={emailError}
>
  <input type="email" name="email" autoComplete="email" />
</FormField>
```

Interactive trailing controls need their own accessible name. FormField owns the normal border and focus ring, but it does not own authentication validation, submission, consent, or password-visibility state. Phase 2C will migrate selected forms after page-level verification.

Do not use placeholders instead of `label`, pass multiple control children, or put an unlabeled icon-only button in `trailingControl`.

## DialogShell

`Components/DialogShell/DialogShell.jsx` is the shared modal behavior layer. It delegates focus placement, Tab containment, Escape dismissal, and restoration to `utils/dialogFocus.js`, uses `aria-modal`, locks document scrolling with reference counting, and blocks backdrop/Escape dismissal while `dismissDisabled` is true. Close behavior remains controlled through `open` and `onRequestClose`.

```jsx
<DialogShell
  open={isOpen}
  title="Edit classroom"
  description="Changes are visible to enrolled students."
  initialFocusRef={nameRef}
  dismissDisabled={saving}
  onRequestClose={() => setOpen(false)}
  footer={<Button label="Save" loading={saving} onClick={save} />}
>
  <FormField label="Class name"><input ref={nameRef} /></FormField>
</DialogShell>
```

Use `closeOnEscape={false}` or `closeOnBackdrop={false}` when product safeguards require an explicit decision. `dismissDisabled` must cover the entire pending interval, not only the confirm button. The advanced `unstyled` adapter exists to let the established ConfirmModal keep its exact markup styling while sharing behavior; new dialogs should use the normal shell.

Do not add a second focus trap, close a pending operation from a generic handler, omit the title/`ariaLabel`, or treat `aria-modal` as a substitute for focus containment and background interaction prevention.

## Scoped themes and exceptions

`data-sr-theme="developer"` overrides semantic tokens only within the developer/admin-invite root. The former generic `:root` variables in those CSS Modules are now scoped to `.page`, preventing their `--bg`, `--surface`, and similar names from leaking after route navigation. The existing Sora-based developer presentation is preserved pending a later measured migration.

Gameplay art colors, Phaser surfaces, Monaco themes and syntax colors, curriculum-map story typography, charts, and intentional illustration gradients are not candidates for automatic token replacement. Adopt semantic tokens only for surrounding application chrome or a verified interface state.

## Incremental migration

1. Use shared primitives for new application UI.
2. Migrate one rendered page or workflow at a time, retaining page-specific exceptions where required.
3. Measure text and non-text contrast in the browser, including hover, focus, disabled, error, and dark-theme states.
4. Run focused tests, full frontend tests, ESLint, a production build, and responsive browser checks before moving to another role area.
5. Leave gameplay, Monaco, maps, and data-dense layouts unconstrained until their own authenticated visual phase.

Correct adoption replaces a known semantic role within a verified component. Incorrect adoption performs a global hardcoded-color replacement, adds broad element selectors to `tokens.css`, treats every surface as a rounded card, or changes typography across an unverified route simply because a font token exists.
