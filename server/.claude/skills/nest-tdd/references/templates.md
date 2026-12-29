# Test templates (verified against this repo: Vitest 4 + NestJS 12)

Every template below was run green against the real `server/` code. Paths assume the spec
sits **next to** its source file. Adapt the names, keep the structure.

Contents:
1. [Service unit test](#1-service-unit-test): mocked cache + pino logger
2. [Controller unit test](#2-controller-unit-test): mocked service
3. [Controller HTTP test](#3-controller-http-test): supertest + zod validation, 4xx/5xx
4. [DTO / zod schema test](#4-dto--zod-schema-test): table-driven boundaries
5. [WebSocket gateway test](#5-websocket-gateway-test): observables without `done`
6. [Mocking node modules](#6-mocking-node-modules-fs-lifecycle-hooks): fs + lifecycle hooks
7. [TDD starter skeleton](#7-tdd-starter-skeleton-red-phase)
8. [Gotchas](#8-gotchas)

## 1. Service unit test

`src/app.service.spec.ts`

```ts
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { getLoggerToken } from 'nestjs-pino';
import type { Mocked } from 'vitest';
import { AppService } from './app.service.js';

describe('AppService', () => {
  let service: AppService;
  let cache: Mocked<{ get: (key: string) => Promise<unknown>; set: (key: string, value: unknown) => Promise<unknown> }>;
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

  beforeEach(async () => {
    cache = { get: vi.fn(), set: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppService,
        { provide: CACHE_MANAGER, useValue: cache },
        { provide: getLoggerToken(AppService.name), useValue: logger },
      ],
    }).compile();

    service = module.get(AppService);
  });

  afterEach(() => vi.clearAllMocks());

  describe('getMenuData', () => {
    // Happy path
    it('returns the cached menu for a known key', async () => {
      const menu = { title: 'Main', items: [] };
      cache.get.mockResolvedValue(menu);

      await expect(service.getMenuData('main')).resolves.toEqual(menu);
      expect(cache.get).toHaveBeenCalledWith('menuData:main');
    });

    // Sad path: domain
    it('throws BadRequestException when the menu is not cached', async () => {
      cache.get.mockResolvedValue(undefined);

      await expect(service.getMenuData('missing')).rejects.toThrow(BadRequestException);
      await expect(service.getMenuData('missing')).rejects.toThrow(
        "Menu data for 'missing' not found.",
      );
    });

    // Sad path: infrastructure
    it('propagates cache errors', async () => {
      cache.get.mockRejectedValue(new Error('redis down'));

      await expect(service.getMenuData('main')).rejects.toThrow('redis down');
    });
  });
});
```

## 2. Controller unit test

`src/reliable/reliable.controller.spec.ts`. The class is tested directly: delegation, arg mapping and error propagation.

```ts
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import type { Mocked } from 'vitest';
import type { CreateReliableDto } from './dto/create-reliable.dto.js';
import { ReliableController } from './reliable.controller.js';
import { ReliableService } from './reliable.service.js';

const makeDto = (overrides: Partial<CreateReliableDto> = {}): CreateReliableDto => ({
  name: 'Rex',
  age: 3,
  breed: 'Labrador',
  ...overrides,
});

describe('ReliableController', () => {
  let controller: ReliableController;
  let service: Mocked<Pick<ReliableService, 'create' | 'findAll' | 'findOne' | 'remove'>>;

  beforeEach(async () => {
    service = { create: vi.fn(), findAll: vi.fn(), findOne: vi.fn(), remove: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReliableController],
      providers: [{ provide: ReliableService, useValue: service }],
    }).compile();

    controller = module.get(ReliableController);
  });

  describe('create', () => {
    it('delegates the dto to the service and returns its result', () => {
      const dto = makeDto();
      service.create.mockReturnValue('created');

      expect(controller.create(dto)).toBe('created');
      expect(service.create).toHaveBeenCalledWith(dto);
    });

    it('propagates service exceptions', () => {
      service.create.mockImplementation(() => {
        throw new BadRequestException('duplicate');
      });

      expect(() => controller.create(makeDto())).toThrow(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('converts the id param to a number', () => {
      service.findOne.mockReturnValue('found');

      expect(controller.findOne('7')).toBe('found');
      expect(service.findOne).toHaveBeenCalledWith(7);
    });

    it('propagates NotFoundException from the service', () => {
      service.findOne.mockImplementation(() => {
        throw new NotFoundException();
      });

      expect(() => controller.findOne('999')).toThrow(NotFoundException);
    });
  });
});
```

## 3. Controller HTTP test

`src/reliable/reliable.controller.http.spec.ts`. This is the only layer that proves status codes,
zod validation and param parsing. The service is still mocked, so no Redis is needed.

```ts
import {
  type INestApplication,
  NotFoundException,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { Mocked } from 'vitest';
import { ReliableController } from './reliable.controller.js';
import { ReliableService } from './reliable.service.js';

describe('ReliableController (HTTP)', () => {
  let app: INestApplication;
  const service: Mocked<Pick<ReliableService, 'create' | 'findAll' | 'findOne' | 'remove'>> = {
    create: vi.fn(),
    findAll: vi.fn(),
    findOne: vi.fn(),
    remove: vi.fn(),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ReliableController],
      providers: [{ provide: ReliableService, useValue: service }],
    }).compile();

    app = module.createNestApplication({ logger: false });
    // Mirror main.ts: without this, zod schemas are NOT enforced
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
  });

  afterEach(() => vi.resetAllMocks());
  afterAll(() => app.close());

  describe('POST /reliable', () => {
    it('201 with the service result for a valid body', async () => {
      service.create.mockReturnValue({ id: 1 } as never);

      await request(app.getHttpServer())
        .post('/reliable')
        .send({ name: 'Rex', age: 3, breed: 'Labrador' })
        .expect(201)
        .expect({ id: 1 });
    });

    it.each([
      ['missing name', { age: 3, breed: 'Labrador' }],
      ['age not a number', { name: 'Rex', age: 'three', breed: 'Labrador' }],
      ['age above max', { name: 'Rex', age: 101, breed: 'Labrador' }],
      ['age zero', { name: 'Rex', age: 0, breed: 'Labrador' }],
    ])('400 and does not call the service when %s', async (_case, body) => {
      await request(app.getHttpServer()).post('/reliable').send(body).expect(400);

      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /reliable/:id', () => {
    it('200 with the entity', async () => {
      service.findOne.mockReturnValue({ id: 7 } as never);

      await request(app.getHttpServer()).get('/reliable/7').expect(200).expect({ id: 7 });
      expect(service.findOne).toHaveBeenCalledWith(7);
    });

    it('404 when the service throws NotFoundException', async () => {
      service.findOne.mockImplementation(() => {
        throw new NotFoundException('Reliable #7 not found');
      });

      await request(app.getHttpServer()).get('/reliable/7').expect(404);
    });

    it('500 when the service throws an unexpected error', async () => {
      service.findOne.mockImplementation(() => {
        throw new Error('boom');
      });

      await request(app.getHttpServer()).get('/reliable/7').expect(500);
    });
  });
});
```

## 4. DTO / zod schema test

`src/reliable/dto/create-reliable.dto.spec.ts` (import `./create-reliable.dto.js`)

```ts
import { CreateReliableSchema } from './create-reliable.dto.js';

const valid = { name: 'Rex', age: 3, breed: 'Labrador' };

describe('CreateReliableSchema', () => {
  it.each([
    ['a typical dog', valid],
    ['age at the upper bound', { ...valid, age: 100 }],
    ['age at the lower bound', { ...valid, age: 1 }],
  ])('accepts %s', (_case, input) => {
    expect(CreateReliableSchema.safeParse(input).success).toBe(true);
  });

  it.each([
    ['name missing', { age: 3, breed: 'Labrador' }, 'name'],
    ['breed missing', { name: 'Rex', age: 3 }, 'breed'],
    ['age as string', { ...valid, age: '3' }, 'age'],
    ['age not an integer', { ...valid, age: 2.5 }, 'age'],
    ['age above 100', { ...valid, age: 101 }, 'age'],
    ['age zero', { ...valid, age: 0 }, 'age'],
    ['age negative', { ...valid, age: -1 }, 'age'],
  ])('rejects %s', (_case, input, field) => {
    const result = CreateReliableSchema.safeParse(input);

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toContain(field);
  });
});
```

## 5. WebSocket gateway test

`src/events/events.gateway.spec.ts`. Convert observables to promises (`lastValueFrom` + `toArray`)
instead of using `done`.

```ts
import { Test } from '@nestjs/testing';
import { lastValueFrom, toArray } from 'rxjs';
import { EventsGateway } from './events.gateway.js';

describe('EventsGateway', () => {
  let gateway: EventsGateway;

  beforeEach(async () => {
    const module = await Test.createTestingModule({ providers: [EventsGateway] }).compile();
    gateway = module.get(EventsGateway);
  });

  describe('findAll', () => {
    it('emits 1, 2, 3 on the "events" channel', async () => {
      const results = await lastValueFrom(gateway.findAll({}).pipe(toArray()));

      expect(results).toEqual([
        { event: 'events', data: 1 },
        { event: 'events', data: 2 },
        { event: 'events', data: 3 },
      ]);
    });
  });

  describe('identity', () => {
    it('echoes the payload', async () => {
      await expect(gateway.identity(42)).resolves.toBe(42);
    });
  });

  describe('afterInit', () => {
    it('logs initialisation', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});

      gateway.afterInit();

      expect(log).toHaveBeenCalledWith('WebSocket server initialized');
      log.mockRestore();
    });
  });
});
```

For a sad path in a gateway that should reject bad input:

```ts
it('throws WsException for an invalid payload', async () => {
  await expect(gateway.handleX({ bad: true })).rejects.toBeInstanceOf(WsException);
});
```

## 6. Mocking node modules (fs, lifecycle hooks)

`vi.mock` is hoisted above the imports. Default-imported modules need a `default` key.

```ts
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Test } from '@nestjs/testing';
import { getLoggerToken } from 'nestjs-pino';
import fs from 'node:fs/promises';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

vi.mock('node:fs/promises', () => ({ default: { readFile: vi.fn() } }));

describe('AppController.onModuleInit', () => {
  let controller: AppController;
  const cache = { get: vi.fn(), set: vi.fn(), clear: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: AppService, useValue: { getMenuData: vi.fn() } },
        { provide: CACHE_MANAGER, useValue: cache },
        { provide: getLoggerToken(AppService.name), useValue: {} },
      ],
    }).compile();
    controller = module.get(AppController);
  });

  it('caches every top-level menu entry', async () => {
    vi.mocked(fs.readFile).mockResolvedValue(JSON.stringify({ main: [1], faq: [2] }));

    await controller.onModuleInit();

    expect(cache.set).toHaveBeenCalledWith('menuData:main', [1]);
    expect(cache.set).toHaveBeenCalledWith('menuData:faq', [2]);
  });

  it('rethrows when the menu file cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fs.readFile).mockRejectedValue(new Error('ENOENT'));

    await expect(controller.onModuleInit()).rejects.toThrow('ENOENT');
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('rethrows on invalid JSON', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(fs.readFile).mockResolvedValue('{not json');

    await expect(controller.onModuleInit()).rejects.toThrow(SyntaxError);
  });
});
```

## 7. TDD starter skeleton (red phase)

Write this **before** the implementation exists. Every `todo` becomes a real test, one at a time.

```ts
import { Test } from '@nestjs/testing';
import { OrdersService } from './orders.service.js';

describe('OrdersService', () => {
  let service: OrdersService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [OrdersService /*, { provide: Dep, useValue: { m: vi.fn() } } */],
    }).compile();
    service = module.get(OrdersService);
  });

  describe('placeOrder', () => {
    it.todo('returns the created order for a valid cart');                 // happy
    it.todo('persists the order with the computed total');                 // happy: side effect
    it.todo('throws BadRequestException when the cart is empty');          // sad: domain
    it.todo('throws NotFoundException when a product does not exist');     // sad: domain
    it.todo('propagates repository errors and does not emit an event');    // sad: infra
  });
});
```

## 8. Gotchas

| Symptom | Cause / fix |
|---|---|
| `ReferenceError: jest is not defined` | Use `vi.fn` / `vi.spyOn` / `vi.mock` |
| `done() callback is deprecated` | Return or await a promise. For observables use `lastValueFrom(obs.pipe(toArray()))` |
| `Nest can't resolve dependencies of X (?, CACHE_MANAGER)` with `PinoLogger:X` | Provide `{ provide: getLoggerToken(X.name), useValue: {...} }` |
| `Cannot find module './x.service'` | ESM: add the `.js` extension |
| Invalid body returns 201 in a test | Add `app.useGlobalPipes(new StandardSchemaValidationPipe())`. `main.ts` isn't executed in tests |
| 404 for `/v1/api/...` in a test app | The global prefix is only set in `main.ts`. Call routes without it, or call `app.setGlobalPrefix('v1/api')` |
| A test passes but shouldn't | Missing `await` before `expect(promise).rejects/resolves` |
| Mocks leak between tests | `vi.clearAllMocks()` in `afterEach`, or build mocks inside `beforeEach` |
| Noisy `ExceptionsHandler` logs in 500 tests | `createNestApplication({ logger: false })` |
| `supertest/types` not found by tsc | Use plain `INestApplication` (no `<App>` generic) |
