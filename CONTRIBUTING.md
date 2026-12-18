# Contributing to InterviewIQ Pro

Thank you for contributing to InterviewIQ Pro!

## Local Setup

```bash
cp .env.example .env
npm install
npm run build:shared
npm run dev
```

## Commit Convention

We enforce [Conventional Commits](https://www.conventionalcommits.org/) via Husky + commitlint:

- `feat: ...`
- `fix: ...`
- `docs: ...`
- `test: ...`
- `chore: ...`

## Pull Request Checklist

1. Run `npm run lint` and `npm run type-check`.
2. Run `npm run test:coverage` and ensure coverage stays ≥ 70%.
3. Update relevant documentation under `docs/` if adding endpoints or env variables.
4. Keep changes focused and free of hardcoded secrets.
