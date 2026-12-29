---
name: nest-tdd
description: Write NestJS v12 tests test-first (TDD, red → green → refactor) for this server — unit specs for services, controllers, gateways, zod DTO schemas and pure helpers, each with happy AND sad paths, using Vitest (not Jest). Use when adding or changing any feature, endpoint, service method, DTO, gateway handler or bug fix under server/, or when asked to "write tests", "add specs", "TDD this", or "cover this with tests".
---

# NestJS v12 TDD (Vitest)

Tests for `server/` are written **before** implementation code. Every unit under test gets
**happy-path and sad-path cases**. Copy-paste templates are in
[references/templates.md](references/templates.md). Read it before writing a spec.

## Project facts (don't guess these)

| Thing | Value |
|---|---|
| Framework | NestJS **v12** (`@nestjs/common`, `@nestjs/testing` ^12) |
| Runner | **Vitest 4**, `globals: true`. Use `vi.fn()`, `vi.spyOn()`, `vi.mock()`. **Never `jest.*`** |
| Modules | **ESM** (`"type": "module"`, `nodenext`). Relative imports **must end in `.js`**: `import { X } from './x.service.js'` |
| Validation | zod v4 schemas via `@Body({ schema: XSchema })` + global `StandardSchemaValidationPipe` (set in `main.ts`, **not** applied automatically in tests) |
| Cache | `CACHE_MANAGER` from `@nestjs/cache-manager` (Redis-backed via Keyv) |
| Logger | `nestjs-pino`. `@InjectPinoLogger(X.name)` → provide the token `getLoggerToken(X.name)` |
| Unit specs | `src/**/<name>.spec.ts`, next to the source file. Run with `npm test` |
| E2E specs | `test/**/*.e2e-spec.ts`. Run with `npm run test:e2e` (needs real Redis/env) |
| Route prefix | `v1/api` is set in `main.ts` only. Test apps built with `createNestApplication()` have **no prefix** |

## The TDD loop (follow it literally)

1. **List cases first.** Before any code, write the case list for the unit (see matrix below)
   as `it.todo('...')` entries inside `describe` blocks. Show it to the user if the scope is unclear.
2. **Red.** Turn **one** `todo` into a real test. Run it:
   `npx vitest run src/path/to/file.spec.ts -t "case name"`.
   Confirm it fails **for the expected reason** (assertion failure or missing method, not a
   typo, bad import or DI error). If it fails for the wrong reason, fix the test first.
3. **Green.** Write the **minimum** production code that passes. No speculative branches.
4. **Refactor.** Clean up code and test while the whole file stays green:
   `npx vitest run src/path/to/file.spec.ts`.
5. Repeat from 2 until no `todo` remains. Then run the full suite with `npm test` and lint with `npm run lint`.

For **bug fixes**: first write a failing test that reproduces the bug (sad path), then fix.
For **changes to existing code without tests**: add characterization tests for current
behaviour first (green), then drive the change test-first.

Never weaken or delete an assertion just to get to green. If a test is wrong, say why.

## Case matrix (required coverage per unit)

Each `describe('<method>')` must contain **at least one happy and one sad case**. Sad cases
are required, not optional.

### Service (unit, dependencies mocked)
- **Happy:** returns the expected value for valid input; calls each dependency with the
  **exact** arguments (`toHaveBeenCalledWith`); side effects happen (cache set, event emitted).
- **Sad (domain):** not found / invalid state → throws the specific Nest exception
  (`NotFoundException`, `BadRequestException`, `ConflictException`…) with a meaningful message.
- **Sad (infrastructure):** a dependency rejects (Redis down, HTTP 5xx, DB error) → the error
  propagates, or is mapped as the design requires. Assert that the error is logged if the code logs it.
- **Edge:** empty collections, boundary values, `null`/`undefined` from dependencies.
- Assert **no unwanted calls** on sad paths (`expect(repo.save).not.toHaveBeenCalled()`).

### Controller: two layers
1. **Unit (class-level, service mocked):** the controller delegates to the service with correctly
   transformed args (e.g. `'7'` → `7`), returns the service result unchanged, and
   **propagates** service exceptions (sad path).
2. **HTTP-level (supertest, service mocked, real pipes):** this is the only place that checks
   status codes, validation, param parsing and serialization.
   - Happy: `201` for POST, `200` for GET, and the correct body.
   - Sad: `400` for a body that fails the zod schema (missing field, wrong type, out of range),
     and **the service is not called**. Service throws `NotFoundException` → `404`.
     Service throws an unknown `Error` → `500`.
   - Register the same global pipes as `main.ts` (`new StandardSchemaValidationPipe()`), or
     validation won't run.

### DTO / zod schema (pure unit)
- Happy: a minimal valid object passes, and so does a maximal one (all optional fields).
- Sad: one test per rule, using `it.each`. Cover each required field missing, wrong type,
  each boundary (`max(100)` → test `100` passes, `101` fails; `positive()` → `0` fails).
- Use `Schema.safeParse(x)` and assert `success` plus the `issues[].path`.

### WebSocket gateway
- Happy: handler returns or emits the expected payload.
- Sad: bad payload, or a service error surfaces as a `WsException` (or whatever the design
  specifies). Observables are converted with `firstValueFrom`/`lastValueFrom`/`toArray`.
  **Never use the `done` callback** (Vitest rejects it).

### Pure helpers / utils
- Table-driven with `it.each`, covering typical inputs, boundaries and invalid inputs (throws/returns error).

## Rules

- **Mock at the boundary, one level down.** Controller tests mock the service. Service tests
  mock cache, logger, HTTP clients and repositories. Never mock the unit under test.
- Mock providers with `{ provide: Token, useValue: { method: vi.fn() } }`. Type mocks as
  `Mocked<Pick<Service, 'a' | 'b'>>` (from `vitest`) so a renamed method breaks the test.
- Reset between tests: `vi.clearAllMocks()` or build fresh mocks in `beforeEach`. Tests must pass
  in any order and in isolation.
- Async: `await expect(p).resolves…` / `await expect(p).rejects.toThrow(X)`. Always `await`
  the `expect` for promises. A missing `await` hides failures.
- Assert exceptions by **class** and, when it matters, message:
  `rejects.toThrow(BadRequestException)` + `rejects.toThrow("Menu data for 'x' not found.")`.
- Test names describe behaviour: `it('throws NotFoundException when the id does not exist')`,
  not `it('works')`. Group as `describe(Class) > describe(method) > it(case)`.
- Arrange / Act / Assert, one behaviour per `it`. Build test data with small factory
  functions (`makeDto(overrides)`), not copy-pasted literals.
- Unit specs must not touch real Redis, network, filesystem or `.env`. Mock `node:fs/promises`
  with `vi.mock` when code reads files (see templates).
- Don't test Nest itself (e.g. that `@Get` routes). Test **your** logic and contracts.
- `it('should be defined')` alone is not a test. It may stay, but it doesn't count toward coverage.
- Don't bring in the full `AppModule` in unit specs. It boots Observe, Redis and config.

## Commands

```bash
npx vitest run src/foo/foo.service.spec.ts      # one file
npx vitest run src/foo -t "throws NotFound"     # one case
npm run test:watch                              # watch mode while doing TDD
npm run test:cov                                # coverage (v8). Aim for 100% of branches on new code
npm run test:e2e                                # e2e (real infra)
```

## Done checklist

- [ ] Tests were written first and seen failing for the right reason
- [ ] Every public method has ≥1 happy and ≥1 sad case, and controllers have HTTP-level 4xx cases
- [ ] No `jest.*`, no `done` callbacks, and all relative imports end in `.js`
- [ ] Sad paths assert that side effects did **not** happen
- [ ] `npm test` and `npm run lint` pass. Coverage for the touched files is reported to the user
