<div align="center">
  <img src="fastlane/metadata/android/en-US/images/icon.png" alt="Sumdash Logo" width="120">

# Sumdash

  <p align="center">
    <i>Fast, offline mental math practice with a notebook-inspired interface</i>
  </p>

[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![CI](https://github.com/pshycodr/sumdash/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/pshycodr/sumdash/actions/workflows/ci.yml?query=branch=main)
[![Android Release](https://github.com/pshycodr/sumdash/actions/workflows/android-release.yml/badge.svg)](https://github.com/pshycodr/sumdash/releases/latest)

</div>

<div align="center">
  <!--<a href="https://f-droid.org/packages/site.aroy.sumdash/">
    <img src="https://fdroid.gitlab.io/artwork/badge/get-it-on.png" alt="Get it on F-Droid" height="80">
  </a>-->

  <a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/%7B%22id%22%3A%22site.aroy.sumdash%22%2C%22url%22%3A%22https%3A%2F%2Fgithub.com%2Fpshycodr%2Fsumdash%22%2C%22author%22%3A%22pshycodr%22%2C%22name%22%3A%22Sumdash%22%7D">
    <img src="https://github.com/ImranR98/apps.obtainium.imranr.dev/blob/main/public/badge_obtainium.png?raw=true" alt="Get it on GitHub" height="80">
  </a>

  <a href="https://github.com/pshycodr/sumdash/releases/latest">
    <img src="https://raw.githubusercontent.com/rubenpgrady/get-it-on-github/refs/heads/main/get-it-on-github.png" alt="Get it on GitHub" height="80">
  </a>
</div>

---

## Overview

Sumdash is an offline-first mental math practice app built for Android (`site.aroy.sumdash`). It pairs custom keypads and symbolic answer checking with timed practice sheets, worked solutions, and local progress tracking.

Five practice topics are included:

| Topic                | Focus                                                           | Levels                |
| -------------------- | --------------------------------------------------------------- | --------------------- |
| **Tables**           | Two-digit x single-digit multiplication by decade               | 9 decades (11-99)     |
| **Mixed Arithmetic** | Products, squares, division, and missing factors                | 4 levels (up to 99)   |
| **Big Numbers**      | Mental arithmetic with numbers from 101 to 150                  | 2 levels (101-150)    |
| **BODMAS**           | Nested brackets, order of operations, and powers                | 4 stages              |
| **Algebra**          | Equations, expanding, factorising, inequalities, and quadratics | Simple, Medium, Tough |

---

## Get the app

Sumdash ships as a native Android APK with no ads, no accounts, and no network permissions required. Grab the latest `.apk` from [GitHub Releases](https://github.com/pshycodr/sumdash/releases/latest) or See above.

<div align="center">
  <img src="fastlane/metadata/android/en-US/images/featureGraphic.png" alt="Sumdash Android app" width="70%">
</div>

---

## Screenshots

<div align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/01_practise_home_white.png" alt="Practise home in White theme" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/02_practise_home_night.png" alt="Practise home in Night theme" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/03_practice_tables_white.png" alt="Tables practice keypad in White theme" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/04_practice_algebra_night.png" alt="Algebra keypad in Night theme" width="22%">
</div>

<div align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/05_marked_report_white.png" alt="Marked sheet report" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/06_progress_calendar_white.png" alt="12-week practice calendar" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/07_progress_charts_night.png" alt="12-week median speed chart" width="22%">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/08_settings_white.png" alt="Settings in White theme" width="22%">
</div>

---

## Table of contents

- [Get the app](#get-the-app)
- [Screenshots](#screenshots)
- [Features](#features)
- [Getting started](#getting-started)
- [Tech stack](#tech-stack)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Five Math Topics**
  - Tables (11-99 with individual multiplier selection), Mixed Arithmetic, Big Numbers (101-150), BODMAS, and Algebra
  - Single-level or cumulative "up to this level" practice modes
  - Accuracy-weighted problem shuffling

- **Custom Keypads & Symbolic Checking**
  - Numeric keypad plus contextual keys for expressions, inequalities, roots, coordinate pairs, and completing the square
  - Symbolic equivalence checking for algebraic expressions and fractions
  - Worked step-by-step explanations on wrong or timed-out answers

- **Flexible Sheets**
  - Fixed-count sheets (10, 25, 50, or 100 sums) or Endless mode
  - Optional per-question time limits (None, 10s, 20s, or 30s)
  - Mistake review sheets and 3x repeated weak-sums drills
  - Optional Instant check (single-number answers), Auto-advance, and Haptics

- **Progress & Local Storage**
  - 12-week practice calendar with per-day breakdown
  - 12-week median speed chart and daily goal streak tracking
  - Per-fact multiplication accuracy and speed grid
  - Stored locally in SQLite with JSON backup export and import
  - White, Night, and System themes

- **Offline Reminders & Notifications**
  - Customizable daily practice reminders, streak-at-risk countdowns, and weekly summaries
  - Notebook-style Android poster notifications with deep-link actions and 90-minute snooze
  - Inline `Question of the day` replies that grade answers directly from the notification shade
  - Daily mental math tricks and level-up suggestions

---

## Getting started

### Prerequisites

- [Bun](https://bun.sh/) 1.4.0 (pinned in `.bun-version`)
- Java 21 and Android SDK (for building the Android APK)

### Installation

```bash
git clone https://github.com/pshycodr/sumdash.git
cd sumdash
bun install
```

### Development

```bash
bun run dev
```

### Production build & Android sync

```bash
bun run build
bunx cap sync android
```

---

## Tech stack

- **React** and **TypeScript**
- **Vite** and **Tailwind CSS**
- **TanStack Router** for routing
- **Zustand** for client state
- **mathjs** for symbolic expression parsing and checking
- **Drizzle ORM** and **@capacitor-community/sqlite** for local SQLite storage
- **Capacitor** for the Android build
- **Phosphor Icons** for iconography

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/short-description`
3. Commit your changes with a clear message
4. Push the branch and open a pull request

To report a bug or propose a feature, [open an issue](https://github.com/pshycodr/sumdash/issues).

---

## License

Released under the GNU General Public License v3.0. See [LICENSE](LICENSE) for details.
