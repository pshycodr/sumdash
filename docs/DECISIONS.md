# Architectural & Design Decisions

- **TypeScript `baseUrl` omitted**: TypeScript 7 (`tsgo`) removed `baseUrl`; `paths` with `@/*` works directly without it.
- **Radix base for shadcn/ui**: Initialized shadcn with `--base radix --preset nova` because `sonner` toast integration is first-class on Radix.
- **oxlint + oxfmt**: Used `oxlint` for fast linting and `oxfmt` for formatting as configured in the project.
