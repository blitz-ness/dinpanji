# Dinpanji: notes for Claude Code

@AGENTS.md

## Project rules

- Routes live in `src/app/` and contain no business logic. Put logic in `src/core/` (pure TypeScript, no React or platform imports) so it can be unit tested with Vitest.
- `src/sync/` keeps at least 90% test coverage. Sync changes need property tests (random edit orders on several simulated devices must converge).
- Every user-facing string goes through i18next, with both `en.json` and `bn.json` updated in the same change.
- Colours, spacing and type come from `src/ui/tokens.ts`. Touch targets are at least 44 points. Respect reduced motion.
- The pet never dies, never shrinks and never guilt-trips. See `DESIGN.md`.
- No server code and no secrets. Google OAuth client IDs are public by design.
- Record any lasting design decision as a new file in `docs/adr/`.
- Use conventional commit messages (`feat:`, `fix:`, `docs:`, `chore:`).
- Before calling a change done, run `npm run format`, `npm run lint`, `npm run typecheck` and `npm test`.
