# Coding standards

Review-stage conventions for `scytalys-profile-form`. Automated checks (`typecheck`, `oxlint`, and `dependency-cruiser`) handle static rules. This file covers judgement calls for code review.

- Compute derived values inline or with `useMemo`. Do not mirror props, query data, or form values in `useEffect`.
- Keep TanStack Query keys in one helper object (for example `profileKeys`) instead of repeating raw key arrays across hooks and tests.
- Prefer named exports over default exports.
- In React 19, pass `ref` as a regular prop instead of wrapping components in `forwardRef`.
- Reuse shared primitive components in `src/components/ui/` instead of raw styled elements. Keep pointer cursors on clickable controls and tooltips on icon-only buttons.
- Style with Tailwind utilities only (no CSS modules, CSS-in-JS, or inline `style` props). Avoid arbitrary hex values when a Tailwind palette color or CSS token fits.
- Check runtime built-ins, `usehooks-ts`, and installed headless UI libraries before writing custom helpers or widgets.
- Never monkey-patch third-party library internals when a public API or a simpler domain rule solves the problem.
- Write zero comments by default. Add a comment only to explain why a non-obvious domain rule or concurrency invariant exists.
- Test user-visible functionality and domain invariants only. Do not assert Tailwind class names, raw DOM nesting, third-party UI library behavior (such as Radix Tooltip or Headless UI), thin pass-through wrappers, or duplicate helper payload matrices.
