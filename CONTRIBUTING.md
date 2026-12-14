# Contributing to Sumdash

Thank you for contributing to Sumdash.

## Setup

### Prerequisites

- [Bun](https://bun.sh/) 1.4.0 (matching `.bun-version`)
- Node-compatible environment for Vitest
- Java 21 and Android SDK (optional, required only for Android builds)

### Local development

```bash
git clone https://github.com/pshycodr/sumdash.git
cd sumdash
bun install
bun run dev
```

### Checks before pushing

Run all repository checks before opening a pull request:

```bash
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run build
```

## Architecture overview

Sumdash is a single-page React + TypeScript application packaged for Android with Capacitor:

- **Routing & transitions (`src/routes/`, `src/router.ts`, `src/components/PageTransition.tsx`)**: File-based routes managed by `@tanstack/react-router` with hash history and typed route parameters (`/`, `/stats`, `/settings`, `/reminders/*`, `/setup/$categoryId`, `/play/$sessionId`, `/report/$sessionId`). Navigation transitions use Web Animations API push/pop slides and tab crossfades while preserving outgoing DOM snapshots.
- **Problem engine (`src/engine/`)**: Pure deterministic generators for `tables`, `mixed`, `big`, `bodmas`, and `algebra`, paired with a `mathjs`-based checker (`checker.ts`) and step-by-step explanation builder (`steps.ts`).
- **State (`src/stores/`)**: Zustand stores manage user preferences (`settings.ts`, `reminders.ts`, persisted via `@capacitor/preferences`) and active practice sessions (`session.ts`).
- **Notifications (`src/notifications/`, `android/app/src/main/java/site/aroy/sumdash/notifications/`)**: Offline reminder scheduling (`rules.ts`, `scheduler.ts`) bridged to native Android `AlarmManager` receivers, custom `PosterRenderer` bitmaps, and inline reply handling.
- **Database (`src/db/`)**: Local SQLite persistence via Drizzle ORM (`drizzle-orm/sqlite-proxy`) with bundled Drizzle Kit SQL migrations (`src/db/migrations/`).
  - Android runtime: `@capacitor-community/sqlite` (unencrypted, WAL mode enabled, foreign keys enabled).
  - Browser preview: `sql.js` persisted to `localStorage`.
  - Vitest tests: in-memory `better-sqlite3` driver exercising the same `sqlite-proxy` schema and migrations.
  - Practice attempts are buffered during a sheet and committed together with session completion in a single transaction (`completeSessionWithAttempts`).
- **UI & styling (`src/pages/`, `src/components/squared/`, `src/styles/`)**: Notebook-themed components styled in `squared.css` and `notebooks.css` supporting White, Night, and System themes, with Capacitor plugins for haptics, keep-awake, filesystem export, share, splash screen, and Android back-button handling.

## Branching & commit style

1. Create a branch from `main` using a descriptive prefix (`feat/`, `fix/`, `chore/`, `refactor/`, `docs/`, `test/`).
2. Follow Conventional Commits for commit messages:
   - `feat(scope): short imperative summary`
   - `fix(scope): short imperative summary`
   - `chore(scope): short imperative summary`
3. Keep the subject line under 72 characters with no trailing period, and explain the why in the commit body when helpful.

## Pull request process

1. Ensure `bun run format:check`, `bun run lint`, `bun run typecheck`, `bun run test`, and `bun run build` all pass.
2. Fill out the pull request template (`.github/PULL_REQUEST_TEMPLATE.md`), including Day and Night screenshots for UI changes.
3. Target `main` and link any related issue.

## Issue reporting

- Use the Bug Report or Feature Request templates in `.github/ISSUE_TEMPLATE/`.
- Search existing issues before opening a new one.
- Include your app version (shown at the bottom of Settings), Android device/OS version, and minimal reproduction steps.
