# Architectural & Design Decisions

- **TypeScript `baseUrl` omitted**: TypeScript 7 (`tsgo`) removed `baseUrl`; `paths` with `@/*` works directly without it.
- **Radix base for shadcn/ui**: Initialized shadcn with `--base radix --preset nova` because `sonner` toast integration is first-class on Radix.
- **oxlint + oxfmt**: Used `oxlint` for fast linting and `oxfmt` for formatting as configured in the project.
- **Kotlin Gradle Plugin 2.1.20 in android/build.gradle**: `@capacitor/splash-screen@8.0.2` applies `org.jetbrains.kotlin.android`, which is not added by `cap add android` by default.
- **Force `androidx.core:core-ktx:1.17.0` and `androidx.core:core:1.17.0`**: `@capacitor/splash-screen@8.0.2` pulls `1.19.1` (requiring compileSdk 37 / AGP 9.1), while Capacitor 8 uses compileSdk 36 / AGP 8.13.0.
- **HashRouter for navigation**: Used `HashRouter` from `react-router` so routing works reliably across Capacitor WebView and static web builds without server rewrites.
- **Push page transitions**: Deeper routes (`Setup`, `Play`, `Report`) use a directional push transition (480 ms forward, 420 ms back, `cubic-bezier(.3,.75,.1,1)`, `#050818` veil) while top-level tabs (`Practise`, `Progress`, `Settings`) use a 150 ms opacity crossfade without sliding. Implemented directly with the Web Animations API (`element.animate`) with no extra dependency, and skipped immediately when `prefers-reduced-motion: reduce` is active or `animate` is unavailable.
