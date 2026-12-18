import { describe, it, expect } from 'vitest';
import {
  AccessDeniedError,
  AvitoAdsClient,
  ContractBuilder,
  ContractCounterpartyType,
  ContractSubject,
  CounterGoalCondition,
  CounterGoalOccurrenceType,
  CounterGoalStatus,
  CounterGoalTargetType,
  CounterStatus,
  ValidationError,
  type Counter,
  type CounterGoal,
} from '../src/index.js';
import { FakeFetch } from './fake-fetch.js';

const ACCT = '/ads/v1/account/123456789';
const COUNTERS = `${ACCT}/pixel/counters`;
const GOALS = `${COUNTERS}/3771894/goals`;

function makeClient(fake: FakeFetch, maxRetries = 0): AvitoAdsClient {
  return new AvitoAdsClient({
    clientId: 'cid',
    clientSecret: 'secret',
    accountId: 123456789,
    fetch: fake.fetch,
    retryBaseDelayMs: 0,
    maxRetries,
  });
}

const query = (fake: FakeFetch): string => new URL(fake.lastRequest().url).search;
const body = (fake: FakeFetch): unknown => JSON.parse(fake.lastRequest().body!);
/** Запросы к API без запроса токена. */
const apiRequests = (fake: FakeFetch) => fake.requests.filter((r) => r.path !== '/token');

const COUNTER = {
  id: 3771894,
  accountID: 123456789,
  name: 'Сайт',
  mainDomain: 'https://example.com',
  domains: ['example.com'],
  status: 'active',
  createdAt: '2026-10-02T11:21:04.16+03:00',
  lastEventAt: '2026-12-17T10:00:00+03:00',
  favicon: 'data:image/vnd.microsoft.icon;base64,AAAB',
  ecomEnabled: false,
  dataLayerName: '',
};

const counters = (n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => ({ ...COUNTER, id: from + i }));
const goals = (n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => ({
    id: from + i,
    counterID: 3771894,
    name: `Цель ${from + i}`,
    targetType: 'purchase',
    status: 'no_data',
    lastEventAt: null,
    occurrenceCondition: { occurrenceType: 'jsGoal', goalName: 'order' },
  }));

describe('Счётчики: список (swagger 1.8.0)', () => {
  it('GET с page=1 и limit=100 по умолчанию; withFavicon не передаётся; total — null', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, { counters: [COUNTER] }, { 'Api-Point-Balance': '95' });

    const page = await makeClient(fake).counters.list();

    const req = fake.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe(COUNTERS);
    expect(req.body).toBeUndefined();
    expect(query(fake)).toBe('?page=1&limit=100');
    expect(page.total).toBeNull();
    expect(page.page).toBe(1);
    expect(page.limit).toBe(100);
    expect(page.apiPointBalance).toBe(95);
    expect(page.hasNextPage()).toBe(false);
    expect(page.items).toEqual([COUNTER]);
    const [counter] = page.items as [Counter];
    expect(counter.status).toBe(CounterStatus.Active);
    // Пустая строка и false — значения, а не «нет значения».
    expect(counter.dataLayerName).toBe('');
    expect(counter.ecomEnabled).toBe(false);
  });

  it('withFavicon: true — передаётся; false — не передаётся; page и limit — как заданы', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, { counters: [] });
    const client = makeClient(fake);

    await client.counters.list({ page: 3, limit: 200, withFavicon: true });
    expect(query(fake)).toBe('?page=3&limit=200&withFavicon=true');

    await client.counters.list({ limit: 1, withFavicon: false });
    expect(query(fake)).toBe('?page=1&limit=1');
  });

  it('null-поля и неизвестный статус; отсутствующие поля приводятся к null и []', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, {
      counters: [
        {
          ...COUNTER,
          status: 'no_data',
          lastEventAt: null,
          favicon: null,
          ecomEnabled: null,
          dataLayerName: null,
        },
        { ...COUNTER, id: 2, status: 'paused_by_moderator' },
        {
          id: 3,
          accountID: 123456789,
          name: 'Без необязательных',
          mainDomain: 'https://a.ru',
          status: 'unknown',
          createdAt: '2026-10-02T11:21:04+03:00',
        },
      ],
    });

    const page = await makeClient(fake).counters.list();
    const [noData, unknown, sparse] = page.items as [Counter, Counter, Counter];

    expect(noData.status).toBe(CounterStatus.NoData);
    expect(noData.lastEventAt).toBeNull();
    expect(noData.favicon).toBeNull();
    expect(noData.ecomEnabled).toBeNull();
    expect(noData.dataLayerName).toBeNull();
    expect(unknown.status).toBe('paused_by_moderator');
    expect(sparse.status).toBe(CounterStatus.Unknown);
    expect(sparse.domains).toEqual([]);
    expect(sparse.lastEventAt).toBeNull();
    expect(sparse.favicon).toBeNull();
    expect(sparse.ecomEnabled).toBeNull();
    expect(sparse.dataLayerName).toBeNull();
  });

  it('ответ без counters — пустая страница', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, {});

    const page = await makeClient(fake).counters.list();
    expect(page.items).toEqual([]);
    expect(page.hasNextPage()).toBe(false);
  });

  it('hasNextPage — пришло ровно limit элементов', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, { counters: counters(2) });

    const page = await makeClient(fake).counters.list({ limit: 2 });
    expect(page.hasNextPage()).toBe(true);
  });

  it('проверка page и limit до запроса: limit 1..200, page >= 1', async () => {
    const fake = new FakeFetch();
    const client = makeClient(fake);

    for (const req of [{ limit: 0 }, { limit: 201 }, { limit: 1.5 }, { page: 0 }, { page: -1 }]) {
      await expect(client.counters.list(req)).rejects.toBeInstanceOf(ValidationError);
      await expect(client.counters.listGoals(1, req)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(fake.requests).toHaveLength(0);
  });

  it('403 — AccessDeniedError (ключу не хватает права counter.read)', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('GET', COUNTERS, { status: 403, body: 'forbidden' });

    await expect(makeClient(fake).counters.list()).rejects.toBeInstanceOf(AccessDeniedError);
  });

  it('429 — повтор транспортом в пределах maxRetries', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('GET', COUNTERS, { status: 429, body: 'too many requests' });
    fake.enqueueJson('GET', COUNTERS, { counters: [COUNTER] });

    const page = await makeClient(fake, 1).counters.list();
    expect(page.items).toHaveLength(1);
    expect(apiRequests(fake)).toHaveLength(2);
  });
});

describe('Счётчики: обход всех страниц', () => {
  it('по умолчанию limit=200; следующая страница, пока пришло ровно limit', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, { counters: counters(200, 1) });
    fake.enqueueJson('GET', COUNTERS, { counters: counters(200, 201) });
    fake.enqueueJson('GET', COUNTERS, { counters: counters(5, 401) });

    const ids: number[] = [];
    for await (const counter of makeClient(fake).counters.iterate()) {
      ids.push(counter.id);
    }

    expect(ids).toHaveLength(405);
    expect(ids[404]).toBe(405);
    expect(apiRequests(fake).map((r) => new URL(r.url).search)).toEqual([
      '?page=1&limit=200',
      '?page=2&limit=200',
      '?page=3&limit=200',
    ]);
  });

  it('заданные limit, page и withFavicon сохраняются; полная последняя страница — ещё запрос', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', COUNTERS, { counters: counters(2, 1) });
    fake.enqueueJson('GET', COUNTERS, { counters: [] });

    const items: Counter[] = [];
    for await (const counter of makeClient(fake).counters.iterate({
      limit: 2,
      page: 4,
      withFavicon: true,
    })) {
      items.push(counter);
    }

    expect(items).toHaveLength(2);
    expect(apiRequests(fake).map((r) => new URL(r.url).search)).toEqual([
      '?page=4&limit=2&withFavicon=true',
      '?page=5&limit=2&withFavicon=true',
    ]);
  });
});

describe('Счётчики: создание и изменение', () => {
  it('create — POST, без name поле не передаётся; возвращает ID', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', COUNTERS, { createdID: 4000001 });

    const id = await makeClient(fake).counters.create({ mainDomain: 'https://example.com' });

    expect(id).toBe(4000001);
    expect(fake.lastRequest().method).toBe('POST');
    expect(fake.lastRequest().path).toBe(COUNTERS);
    expect(body(fake)).toEqual({ mainDomain: 'https://example.com' });
  });

  it('create — name передаётся, если задан', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', COUNTERS, { createdID: 1 });

    await makeClient(fake).counters.create({ mainDomain: 'https://example.com', name: 'Сайт' });
    expect(body(fake)).toEqual({ mainDomain: 'https://example.com', name: 'Сайт' });
  });

  it('create без mainDomain — ValidationError до запроса', async () => {
    const fake = new FakeFetch();
    const client = makeClient(fake);

    await expect(client.counters.create({ mainDomain: '' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      client.counters.create({} as unknown as { mainDomain: string }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.requests).toHaveLength(0);
  });

  it('update — PATCH только с заданными полями; false передаётся; 204 без тела', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('PATCH', `${COUNTERS}/3771894`, { status: 204, body: '' });

    const result = await makeClient(fake).counters.update(3771894, {
      ecomEnabled: false,
      name: undefined,
    });

    const req = fake.lastRequest();
    expect(result).toBeUndefined();
    expect(req.method).toBe('PATCH');
    expect(req.path).toBe(`${COUNTERS}/3771894`);
    expect(req.headers['Content-Type']).toBe('application/json');
    expect(body(fake)).toEqual({ ecomEnabled: false });
  });

  it('update — все три поля; null не передаётся', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('PATCH', `${COUNTERS}/7`, { status: 204, body: '' });

    const client = makeClient(fake);
    await client.counters.update(7, { name: 'Новое', ecomEnabled: true, dataLayerName: 'dl' });
    expect(body(fake)).toEqual({ name: 'Новое', ecomEnabled: true, dataLayerName: 'dl' });

    await client.counters.update(7, {
      name: 'Имя',
      dataLayerName: null as unknown as string,
    });
    expect(body(fake)).toEqual({ name: 'Имя' });
  });

  it('update без полей — ValidationError до запроса', async () => {
    const fake = new FakeFetch();
    const client = makeClient(fake);

    await expect(client.counters.update(7, {})).rejects.toBeInstanceOf(ValidationError);
    await expect(
      client.counters.update(7, { name: undefined, ecomEnabled: undefined }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.requests).toHaveLength(0);
  });
});

describe('Цели счётчика: список и обход', () => {
  it('GET с page и limit; разбор null-полей и неизвестных значений', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson(
      'GET',
      GOALS,
      {
        goals: [
          {
            id: 1,
            counterID: 3771894,
            name: 'Визит',
            targetType: 'visit',
            status: 'no_data',
            lastEventAt: null,
            occurrenceCondition: {
              occurrenceType: 'visit',
              watchPageUrl: null,
              goalName: null,
              ecomEventName: null,
            },
          },
          {
            id: 2,
            counterID: 3771894,
            name: 'Спасибо',
            targetType: 'purchase',
            status: 'active',
            lastEventAt: '2026-12-17T10:00:00.5+03:00',
            occurrenceCondition: { occurrenceType: 'pageView', watchPageUrl: '/thanks*' },
          },
          {
            id: 3,
            counterID: 3771894,
            name: 'Новое',
            targetType: 'unknown',
            status: 'archived',
            occurrenceCondition: null,
          },
          {
            id: 4,
            counterID: 3771894,
            name: 'Корзина',
            targetType: 'ecom',
            status: 'active',
            lastEventAt: null,
            occurrenceCondition: { occurrenceType: 'ecom', ecomEventName: 'add_to_cart' },
          },
        ],
      },
      { 'Api-Point-Balance': '90' },
    );

    const page = await makeClient(fake).counters.listGoals(3771894, { limit: 50 });

    expect(fake.lastRequest().method).toBe('GET');
    expect(fake.lastRequest().path).toBe(GOALS);
    expect(query(fake)).toBe('?page=1&limit=50');
    expect(page.total).toBeNull();
    expect(page.apiPointBalance).toBe(90);
    expect(page.hasNextPage()).toBe(false);

    const [visit, pageView, unknown, ecom] = page.items as [
      CounterGoal,
      CounterGoal,
      CounterGoal,
      CounterGoal,
    ];
    expect(visit.targetType).toBe(CounterGoalTargetType.Visit);
    expect(visit.status).toBe(CounterGoalStatus.NoData);
    expect(visit.lastEventAt).toBeNull();
    expect(visit.occurrenceCondition?.occurrenceType).toBe(CounterGoalOccurrenceType.Visit);
    expect(visit.occurrenceCondition?.watchPageUrl).toBeNull();
    expect(pageView.status).toBe(CounterGoalStatus.Active);
    expect(pageView.occurrenceCondition?.occurrenceType).toBe(CounterGoalOccurrenceType.PageView);
    expect(pageView.occurrenceCondition?.watchPageUrl).toBe('/thanks*');
    expect(pageView.occurrenceCondition?.goalName).toBeUndefined();
    expect(unknown.targetType).toBe('unknown');
    expect(unknown.status).toBe('archived');
    expect(unknown.lastEventAt).toBeNull();
    expect(unknown.occurrenceCondition).toBeNull();
    expect(ecom.occurrenceCondition?.occurrenceType).toBe(CounterGoalOccurrenceType.Ecom);
    expect(ecom.occurrenceCondition?.ecomEventName).toBe('add_to_cart');
  });

  it('по умолчанию limit=100; ответ без goals — пустая страница', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', GOALS, { goals: null });

    const page = await makeClient(fake).counters.listGoals(3771894);
    expect(query(fake)).toBe('?page=1&limit=100');
    expect(page.items).toEqual([]);
  });

  it('iterateGoals — limit=200 по умолчанию, остановка на неполной странице', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', GOALS, { goals: goals(200, 1) });
    fake.enqueueJson('GET', GOALS, { goals: goals(1, 201) });

    const names: string[] = [];
    for await (const goal of makeClient(fake).counters.iterateGoals(3771894)) {
      names.push(goal.name);
    }

    expect(names).toHaveLength(201);
    expect(names[200]).toBe('Цель 201');
    expect(apiRequests(fake).map((r) => new URL(r.url).search)).toEqual([
      '?page=1&limit=200',
      '?page=2&limit=200',
    ]);
  });

  it('iterateGoals — некорректный limit: ValidationError до запроса', async () => {
    const fake = new FakeFetch();
    const iterator = makeClient(fake).counters.iterateGoals(1, { limit: 500 });
    await expect(iterator.next()).rejects.toBeInstanceOf(ValidationError);
    expect(fake.requests).toHaveLength(0);
  });
});

describe('Цели счётчика: создание и изменение', () => {
  it('конструкторы условия — канонические значения occurrenceType', () => {
    expect(CounterGoalCondition.pageView('https://example.com/thanks*')).toEqual({
      occurrenceType: 'pageView',
      watchPageUrl: 'https://example.com/thanks*',
    });
    expect(CounterGoalCondition.jsEvent('order_sent')).toEqual({
      occurrenceType: 'jsGoal',
      goalName: 'order_sent',
    });
    expect(CounterGoalCondition.visit()).toEqual({ occurrenceType: 'visit' });
  });

  it('createGoal — POST с условием JS-события; возвращает ID', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', GOALS, { createdID: 555 });

    const id = await makeClient(fake).counters.createGoal(3771894, {
      name: 'Заявка',
      targetType: CounterGoalTargetType.ApplicationFillingOut,
      occurrenceCondition: CounterGoalCondition.jsEvent('sdk_ts'),
    });

    expect(id).toBe(555);
    expect(fake.lastRequest().method).toBe('POST');
    expect(fake.lastRequest().path).toBe(GOALS);
    expect(body(fake)).toEqual({
      name: 'Заявка',
      targetType: 'application_filling_out',
      occurrenceCondition: { occurrenceType: 'jsGoal', goalName: 'sdk_ts' },
    });
  });

  it('createGoal — просмотр страницы и визит; targetType строкой', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', GOALS, { createdID: 1 });
    const client = makeClient(fake);

    await client.counters.createGoal(3771894, {
      name: 'Спасибо',
      targetType: 'purchase',
      occurrenceCondition: CounterGoalCondition.pageView('/thanks*'),
    });
    expect(body(fake)).toEqual({
      name: 'Спасибо',
      targetType: 'purchase',
      occurrenceCondition: { occurrenceType: 'pageView', watchPageUrl: '/thanks*' },
    });

    await client.counters.createGoal(3771894, {
      name: 'Визит',
      targetType: 'visit',
      occurrenceCondition: CounterGoalCondition.visit(),
    });
    expect(body(fake)).toEqual({
      name: 'Визит',
      targetType: 'visit',
      occurrenceCondition: { occurrenceType: 'visit' },
    });
  });

  it('createGoal — сырое условие отправляется как есть', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', GOALS, { createdID: 1 });

    await makeClient(fake).counters.createGoal(3771894, {
      name: 'Сырое',
      targetType: 'contact',
      occurrenceCondition: {
        occurrenceType: 'page_view',
        watchPageUrl: '/contacts',
        goalName: null,
      },
    });
    expect(body(fake)).toEqual({
      name: 'Сырое',
      targetType: 'contact',
      occurrenceCondition: {
        occurrenceType: 'page_view',
        watchPageUrl: '/contacts',
        goalName: null,
      },
    });
  });

  it('createGoal без обязательных полей — ValidationError до запроса', async () => {
    const fake = new FakeFetch();
    const client = makeClient(fake);
    const valid = {
      name: 'Цель',
      targetType: 'purchase',
      occurrenceCondition: CounterGoalCondition.visit(),
    };

    for (const field of ['name', 'targetType', 'occurrenceCondition'] as const) {
      const input = { ...valid, [field]: undefined } as unknown as typeof valid;
      await expect(client.counters.createGoal(1, input)).rejects.toThrow(field);
    }
    await expect(client.counters.createGoal(1, { ...valid, name: '' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(fake.requests).toHaveLength(0);
  });

  it('updateGoal — PATCH только с заданными полями; 204 без тела', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('PATCH', `${GOALS}/555`, { status: 204, body: '' });
    const client = makeClient(fake);

    const result = await client.counters.updateGoal(3771894, 555, { name: 'Заявка с сайта' });
    expect(result).toBeUndefined();
    expect(fake.lastRequest().method).toBe('PATCH');
    expect(fake.lastRequest().path).toBe(`${GOALS}/555`);
    expect(body(fake)).toEqual({ name: 'Заявка с сайта' });

    await client.counters.updateGoal(3771894, 555, {
      targetType: CounterGoalTargetType.Contact,
    });
    expect(body(fake)).toEqual({ targetType: 'contact' });

    await client.counters.updateGoal(3771894, 555, { name: 'Обе', targetType: 'registration' });
    expect(body(fake)).toEqual({ name: 'Обе', targetType: 'registration' });
  });

  it('updateGoal без полей — ValidationError до запроса', async () => {
    const fake = new FakeFetch();
    const client = makeClient(fake);

    await expect(client.counters.updateGoal(1, 2, {})).rejects.toBeInstanceOf(ValidationError);
    await expect(
      client.counters.updateGoal(1, 2, { name: null as unknown as string }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.requests).toHaveLength(0);
  });

  it('перечисления — значения API', () => {
    expect(Object.values(CounterStatus)).toEqual(['unknown', 'active', 'no_data']);
    expect(Object.values(CounterGoalTargetType)).toEqual([
      'purchase',
      'subscription',
      'application_filling_out',
      'contact',
      'registration',
      'visit',
      'ecom',
    ]);
    expect(Object.values(CounterGoalOccurrenceType)).toEqual([
      'pageView',
      'jsGoal',
      'visit',
      'ecom',
    ]);
    expect(Object.values(CounterGoalStatus)).toEqual(['active', 'no_data', 'unknown']);
  });
});

describe('ContractBuilder: правила по типу договора (1.8.0)', () => {
  const service = (): ContractBuilder =>
    ContractBuilder.service()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Distribution)
      .date('2025-01-01')
      .intermediary({ inn: '7712345678' });

  const intermediary = (): ContractBuilder =>
    ContractBuilder.intermediaryContract()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Mediation)
      .object('commercial')
      .date('2025-01-01')
      .intermediary({ inn: '7712345678' });

  const external = (): ContractBuilder =>
    ContractBuilder.external('EXT-1')
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.AdvertiserIntermediary)
      .intermediary({ inn: '7712345678' });

  it('number необязателен для service и intermediary', () => {
    for (const body of [service().build(), intermediary().build()]) {
      expect('number' in body).toBe(false);
    }
    expect(service().number('A-1').build().number).toBe('A-1');
    expect(intermediary().number('N-1').build().number).toBe('N-1');
  });

  it('service: обязательны subject и date', () => {
    const noSubject = ContractBuilder.service()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .date('2025-01-01')
      .intermediary({ inn: '1' });
    expect(() => noSubject.build()).toThrow(
      'Для договора типа service обязательно: subject, date; не задан subject.',
    );
    const noDate = ContractBuilder.service()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Distribution)
      .intermediary({ inn: '1' });
    expect(() => noDate.build()).toThrow(
      'Для договора типа service обязательно: subject, date; не задан date.',
    );
  });

  it('intermediary: обязателен object', () => {
    const noObject = ContractBuilder.intermediaryContract()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Mediation)
      .date('2025-01-01')
      .intermediary({ inn: '1' });
    expect(() => noObject.build()).toThrow(
      'Для договора типа intermediary обязательно: subject, object, date; не задан object.',
    );
  });

  it('service и intermediary: cid запрещён', () => {
    expect(() => service().cid('X').build()).toThrow(
      'Для договора типа service нельзя передавать: cid; передан cid.',
    );
    expect(() => intermediary().cid('X').build()).toThrow(
      'Для договора типа intermediary нельзя передавать: cid; передан cid.',
    );
  });

  it('external: обязателен только cid; date допустима', () => {
    const body = external().build();
    expect(body.type).toBe('external');
    expect(body.cid).toBe('EXT-1');
    expect(external().date('2025-01-01').build().date).toBe('2025-01-01');
  });

  it('external: parentId, number, subject, object запрещены', () => {
    const cases: Array<[string, (b: ContractBuilder) => ContractBuilder]> = [
      ['parentId', (b) => b.parentId(5)],
      ['number', (b) => b.number('A-1')],
      ['subject', (b) => b.subject(ContractSubject.Other)],
      ['object', (b) => b.object('other')],
    ];
    for (const [field, set] of cases) {
      expect(() => set(external()).build()).toThrow(
        `Для договора типа external нельзя передавать: parentId, number, subject, object; передан ${field}.`,
      );
    }
  });

  it('external без cid — ошибка', () => {
    const builder = ContractBuilder.create()
      .type('external')
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.AdvertiserIntermediary)
      .intermediary({ inn: '1' });
    expect(() => builder.build()).toThrow(
      'Для договора типа external обязательно: cid; не задан cid.',
    );
  });
});
