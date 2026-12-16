# Contributing to Dinpanji

Thanks for your interest. Bug reports, ideas, translations and code are all welcome.

## Before you start

- Read the [code of conduct](CODE_OF_CONDUCT.md).
- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Read [DESIGN.md](DESIGN.md): the app never punishes missed days, and the pet never dies.

## Setting up

```sh
npm install
npm run web
```

## Making a change

1. Create a branch from `main`.
2. Keep logic in `src/core/` (pure TypeScript) and screens in `src/app/`.
3. Add or update tests. Sync code needs property tests.
4. Add every new piece of text to both `src/i18n/locales/en.json` and `bn.json`.
5. Run the checks:

   ```sh
   npm run format
   npm run lint
   npm run typecheck
   npm test
   ```

6. Use a conventional commit message, such as `feat: add weekly review` or `fix: keep check-ins after midnight`.
7. Open a pull request and fill in the template. CI must pass before merging.

## Design decisions

Lasting decisions are written down in [docs/adr](docs/adr). If your change makes one, add a new numbered file there.

## Licence

By contributing, you agree that your code is licensed under the Apache License 2.0 and any pet art under CC BY-SA 4.0.
