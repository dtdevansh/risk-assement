# Project Folder Structure Rules (STRICT)

All code inside `src/` MUST strictly follow the layered folder structure below. Do NOT deviate from these boundaries when creating or refactoring files.

## Required Directory Layout

```text
src/
├── app/
│   ├── api/              # All API route handlers (Next.js Route Handlers)
│   └── ...               # All application pages, layouts, and route segments
├── components/           # All reusable UI components
├── hooks/                # All custom React hooks
├── services/             # All server-side business logic & data access
│   └── helpers/          # All helper / utility functions used by services
└── types/                # All shared TypeScript types and interfaces
```

## Strict Rules

1. **Pages (`src/app/`)**
   - ALL application pages, layouts, loading/error boundaries, and route segments MUST reside under `src/app/`.
   - Page files should stay thin—compose components from `src/components/`, hooks from `src/hooks/`, and server logic from `src/services/`.

2. **API Routes (`src/app/api/`)**
   - ALL HTTP API endpoints MUST reside under `src/app/api/`.
   - API route handlers MUST delegate business logic and database operations to `src/services/`. Do NOT embed business logic directly inside route handlers.

3. **Reusable Components (`src/components/`)**
   - ALL reusable UI components MUST reside under `src/components/`.
   - Components MUST NOT contain server-side business logic or direct database queries.

4. **Types (`src/types/`)**
   - ALL TypeScript types, interfaces, and DTO definitions MUST reside under `src/types/`.
   - Do NOT scatter shared domain types across `app/`, `components/`, or `services/`.

5. **Hooks (`src/hooks/`)**
   - ALL custom React hooks MUST reside under `src/hooks/`.

6. **Server-Side Logic & Helpers (`src/services/` & `src/services/helpers/`)**
   - ALL business logic, domain rules, and database/external service interactions MUST run on the server side inside `src/services/`.
   - ALL helper and utility functions MUST reside inside `src/services/helpers/` (not in root `lib/`, `utils/`, or inline inside pages/API routes).

7. **No `features/` Directory (PROHIBITED)**
   - Do NOT create a `src/features/` (or `features/`) folder.
   - Feature-based colocation (placing pages, components, hooks, types, and services together inside a feature folder) is strictly forbidden. Every file MUST be placed in its designated top-level layer under `src/`.
