# OmStack Common React Playground

One shared React + TypeScript + Vite playground where every OmStack library has its own isolated `components/`, `examples/`, `pages/`, and navigation—loaded lazily on demand directly from the sibling library source folders (`../omstack-*`).

## Quick Start

```bash
cd OmStack/playground
npm install
npm run dev
```

Build and typecheck:

```bash
npm run build
```

## Architecture

```text
playground/
├── src/
│   ├── app/        # Shared types & lightweight hash router
│   ├── components/ # Shared UI primitives (ExampleCard, CodeBlock, etc.)
│   ├── layouts/    # Common PlaygroundLayout (sidebar + main content area)
│   ├── registry/   # Central lazy project registry (no static project imports)
│   ├── routes/     # HomePage and lazy ProjectHost
│   ├── styles/     # Playground shell styles (light/dark)
│   ├── App.tsx
│   └── main.tsx
└── projects/
    ├── omstack-form/
    ├── omstack-table/
    └── future-project/
```

## Adding a New Library

1. Create `projects/<my-lib>/` with `components/`, `examples/`, `pages/`, and `index.ts` exporting a `ProjectManifest`.
2. Add an entry to `src/registry/index.ts` with lightweight metadata and a lazy `load: () => import("../../projects/<my-lib>/index")` loader.
3. Add a path alias in `vite.config.ts` and `tsconfig.json` pointing to `../<my-lib>/src/index.ts`.
4. No changes to `PlaygroundLayout`, `App.tsx`, or `ProjectHost` are needed.

## Design Rules

- Zero library source code inside `playground/`.
- Zero cross-imports between `playground/projects/*`.
- Every project module and every project page is lazy-loaded so startup only loads the shell.
- Independent from published npm packages (aliases resolve directly to `../<lib>/src/index.ts`).
