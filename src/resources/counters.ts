/**
 * Ресурс счётчиков сайта и их целей.
 *
 * Лимит каждого метода — 10 запросов в минуту (у остальных методов API — 500).
 * При превышении API отвечает 429: транспорт повторяет запрос с учётом
 * `Retry-After` в пределах `maxRetries`, затем бросает `RateLimitError`.
 */

import { ValidationError } from '../errors.js';
import {
  iteratePages,
  makeUncountedPaginatedResult,
  type UncountedPaginatedResult,
} from '../pagination.js';
import type {
  Counter,
  CounterGoal,
  CreateCounterGoalInput,
  CreateCounterInput,
  UpdateCounterGoalInput,
  UpdateCounterInput,
} from '../types.js';
import { BaseResource } from './base.js';

/** Максимальный размер страницы списков счётчиков и целей. */
const COUNTER_MAX_LIMIT = 200;
/** Размер страницы по умолчанию — как в API. */
const COUNTER_DEFAULT_LIMIT = 100;
/** Размер страницы при обходе всех страниц: меньше запросов при лимите 10 в минуту. */
const COUNTER_ITERATE_LIMIT = 200;

/** Параметры страницы списка целей счётчика. */
export interface CounterGoalListRequest {
  /** Номер страницы (>= 1), по умолчанию 1. */
  page?: number;
  /**
   * Размер страницы (1..200). По умолчанию 100, как в API; при обходе всех
   * страниц (`iterate*`) — 200.
   */
  limit?: number;
}

/** Параметры страницы списка счётчиков. */
export interface CounterListRequest extends CounterGoalListRequest {
  /**
   * Вернуть иконки сайтов (`Counter.favicon`). По умолчанию `false`: параметр
   * не передаётся, `favicon` — `null`.
   */
  withFavicon?: boolean;
}

export class CounterResource extends BaseResource {
  /**
   * Список счётчиков аккаунта — одна страница.
   *
   * GET v1/account/{accountID}/pixel/counters
   *
   * `limit` — от 1 до 200, по умолчанию 100 (как в API). Общее число счётчиков
   * API не возвращает: `total` — `null`, `hasNextPage()` — пришло ровно `limit`
   * элементов. Иконки сайтов — только с `withFavicon: true`. Стоимость —
   * 5 API-баллов, лимит метода — 10 запросов в минуту.
   *
   * Право ключа: `counter.read`.
   *
   * @throws {@link ValidationError} при некорректных `page` или `limit` (до запроса).
   */
  async list(
    req: CounterListRequest = {},
    signal?: AbortSignal,
  ): Promise<UncountedPaginatedResult<Counter>> {
    const { page, limit } = normalizePage(req);
    const response = await this.http.request<{ counters?: RawCounter[] | null }>(
      'GET',
      this.accountPath('pixel/counters'),
      undefined,
      signal,
      { page, limit, withFavicon: req.withFavicon === true ? true : undefined },
    );
    const items = (response.data.counters ?? []).map(normalizeCounter);
    return makeUncountedPaginatedResult(items, page, limit, response.apiPointBalance);
  }

  /**
   * Перебор всех счётчиков аккаунта по всем страницам: следующая страница
   * запрашивается, пока приходит ровно `limit` элементов.
   *
   * По умолчанию `limit` — 200 (максимум): лимит метода — 10 запросов в минуту,
   * и при большом числе страниц SDK ждёт по ответу 429 (см. описание ресурса).
   *
   * Право ключа: `counter.read`.
   */
  iterate(
    req: CounterListRequest = {},
    signal?: AbortSignal,
  ): AsyncGenerator<Counter, void, undefined> {
    return iteratePages<Counter, CounterListRequest>(
      { ...req, limit: req.limit ?? COUNTER_ITERATE_LIMIT },
      (r) => this.list(r, signal),
    );
  }

  /**
   * Создаёт счётчик для сайта и возвращает его ID. Вместе со счётчиком
   * создаётся цель «Визит».
   *
   * POST v1/account/{accountID}/pixel/counters
   *
   * `mainDomain` — домен с протоколом `http` или `https`, до 100 символов;
   * `name` — до 100 символов, не задано — не передаётся, и API возьмёт
   * заголовок сайта или домен. Длину и протокол SDK не проверяет — проверяет
   * API. Стоимость — 10 API-баллов, лимит метода — 10 запросов в минуту.
   *
   * Право ключа: `counter.write`.
   *
   * @returns ID созданного счётчика.
   * @throws {@link ValidationError} если не задан `mainDomain` (до запроса).
   */
  async create(input: CreateCounterInput, signal?: AbortSignal): Promise<number> {
    if (isBlank(input.mainDomain)) {
      throw new ValidationError('Для создания счётчика необходимо передать mainDomain.');
    }
    const body: Record<string, unknown> = { mainDomain: input.mainDomain };
    if (!isMissing(input.name)) {
      body.name = input.name;
    }
    const response = await this.http.request<{ createdID: number }>(
      'POST',
      this.accountPath('pixel/counters'),
      body,
      signal,
    );
    return response.data.createdID;
  }

  /**
   * Изменяет имя счётчика, сбор событий электронной торговли или имя слоя
   * данных. В тело запроса попадают только заданные поля; не заданные API не
   * меняет. Имя слоя данных нельзя сбросить к значению по умолчанию. Ответ API —
   * `204` без тела.
   *
   * PATCH v1/account/{accountID}/pixel/counters/{counterID}
   *
   * Стоимость — 10 API-баллов, лимит метода — 10 запросов в минуту.
   *
   * Право ключа: `counter.write`.
   *
   * @throws {@link ValidationError} если не задано ни одно поле (до запроса).
   */
  async update(counterId: number, input: UpdateCounterInput, signal?: AbortSignal): Promise<void> {
    const body = presentFields(input, ['name', 'ecomEnabled', 'dataLayerName']);
    if (Object.keys(body).length === 0) {
      throw new ValidationError(
        'Для изменения счётчика передайте хотя бы одно поле: name, ecomEnabled или dataLayerName.',
      );
    }
    await this.http.request('PATCH', this.accountPath(`pixel/counters/${counterId}`), body, signal);
  }

  /**
   * Список целей счётчика с условиями срабатывания и датой последнего события —
   * одна страница.
   *
   * GET v1/account/{accountID}/pixel/counters/{counterID}/goals
   *
   * `limit` — от 1 до 200, по умолчанию 100 (как в API). Общее число целей API
   * не возвращает: `total` — `null`, `hasNextPage()` — пришло ровно `limit`
   * элементов. Стоимость — 5 API-баллов, лимит метода — 10 запросов в минуту.
   *
   * Право ключа: `counter.read`.
   *
   * @throws {@link ValidationError} при некорректных `page` или `limit` (до запроса).
   */
  async listGoals(
    counterId: number,
    req: CounterGoalListRequest = {},
    signal?: AbortSignal,
  ): Promise<UncountedPaginatedResult<CounterGoal>> {
    const { page, limit } = normalizePage(req);
    const response = await this.http.request<{ goals?: RawCounterGoal[] | null }>(
      'GET',
      this.accountPath(`pixel/counters/${counterId}/goals`),
      undefined,
      signal,
      { page, limit },
    );
    const items = (response.data.goals ?? []).map(normalizeGoal);
    return makeUncountedPaginatedResult(items, page, limit, response.apiPointBalance);
  }

  /**
   * Перебор всех целей счётчика по всем страницам: следующая страница
   * запрашивается, пока приходит ровно `limit` элементов.
   *
   * По умолчанию `limit` — 200 (максимум): лимит метода — 10 запросов в минуту,
   * и при большом числе страниц SDK ждёт по ответу 429 (см. описание ресурса).
   *
   * Право ключа: `counter.read`.
   */
  iterateGoals(
    counterId: number,
    req: CounterGoalListRequest = {},
    signal?: AbortSignal,
  ): AsyncGenerator<CounterGoal, void, undefined> {
    return iteratePages<CounterGoal, CounterGoalListRequest>(
      { ...req, limit: req.limit ?? COUNTER_ITERATE_LIMIT },
      (r) => this.listGoals(counterId, r, signal),
    );
  }

  /**
   * Создаёт цель счётчика и возвращает её ID.
   *
   * POST v1/account/{accountID}/pixel/counters/{counterID}/goals
   *
   * Условие срабатывания — через конструкторы `CounterGoalCondition`:
   * `pageView(url)` (просмотр страницы), `jsEvent(name)` (JS-событие), `visit()`
   * (визит), либо готовым объектом тела запроса (отправляется как есть). Цель
   * «Визит» уже создаётся вместе со счётчиком; цели электронной торговли
   * создаются автоматически при получении событий. Название — от 1 до 100
   * символов (проверяет API). Стоимость — 10 API-баллов, лимит метода —
   * 10 запросов в минуту.
   *
   * Право ключа: `counter.write`.
   *
   * @returns ID созданной цели.
   * @throws {@link ValidationError} если не задано `name`, `targetType` или
   *   `occurrenceCondition` (до запроса).
   */
  async createGoal(
    counterId: number,
    input: CreateCounterGoalInput,
    signal?: AbortSignal,
  ): Promise<number> {
    for (const field of ['name', 'targetType', 'occurrenceCondition'] as const) {
      if (isBlank(input[field])) {
        throw new ValidationError(`Для создания цели необходимо передать ${field}.`);
      }
    }
    const response = await this.http.request<{ createdID: number }>(
      'POST',
      this.accountPath(`pixel/counters/${counterId}/goals`),
      {
        name: input.name,
        targetType: input.targetType,
        occurrenceCondition: input.occurrenceCondition,
      },
      signal,
    );
    return response.data.createdID;
  }

  /**
   * Изменяет название или тип цели счётчика. В тело запроса попадают только
   * заданные поля; не заданные API не меняет. Условие срабатывания не меняется.
   * Ответ API — `204` без тела.
   *
   * PATCH v1/account/{accountID}/pixel/counters/{counterID}/goals/{goalID}
   *
   * Стоимость — 10 API-баллов, лимит метода — 10 запросов в минуту.
   *
   * Право ключа: `counter.write`.
   *
   * @throws {@link ValidationError} если не задано ни одно поле (до запроса).
   */
  async updateGoal(
    counterId: number,
    goalId: number,
    input: UpdateCounterGoalInput,
    signal?: AbortSignal,
  ): Promise<void> {
    const body = presentFields(input, ['name', 'targetType']);
    if (Object.keys(body).length === 0) {
      throw new ValidationError(
        'Для изменения цели передайте хотя бы одно поле: name или targetType.',
      );
    }
    await this.http.request(
      'PATCH',
      this.accountPath(`pixel/counters/${counterId}/goals/${goalId}`),
      body,
      signal,
    );
  }
}

/** Проверяет и дополняет параметры страницы (page >= 1, limit 1..200, по умолчанию 100). */
function normalizePage(req: CounterGoalListRequest): { page: number; limit: number } {
  const page = req.page ?? 1;
  const limit = req.limit ?? COUNTER_DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1 || limit > COUNTER_MAX_LIMIT) {
    throw new ValidationError(
      `limit должен быть в диапазоне 1..${COUNTER_MAX_LIMIT}, передано ${limit}.`,
    );
  }
  if (!Number.isInteger(page) || page < 1) {
    throw new ValidationError(`page должен быть >= 1, передано ${page}.`);
  }
  return { page, limit };
}

/** Значение не задано: `undefined` или `null`. */
function isMissing(value: unknown): value is undefined | null {
  return value === undefined || value === null;
}

/** Значение не задано или пустая строка. */
function isBlank(value: unknown): boolean {
  return isMissing(value) || value === '';
}

/** Собирает тело запроса только из заданных полей (`undefined` и `null` пропускаются). */
function presentFields<T extends object>(
  input: T,
  keys: readonly (keyof T)[],
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const key of keys) {
    const value = input[key];
    if (!isMissing(value)) {
      body[key as string] = value;
    }
  }
  return body;
}

/** Счётчик в ответе API: поля со значением `null` могут отсутствовать. */
type RawCounter = Omit<
  Counter,
  'domains' | 'lastEventAt' | 'favicon' | 'ecomEnabled' | 'dataLayerName'
> & {
  domains?: string[] | null;
  lastEventAt?: string | null;
  favicon?: string | null;
  ecomEnabled?: boolean | null;
  dataLayerName?: string | null;
};

/** Цель в ответе API: поля со значением `null` могут отсутствовать. */
type RawCounterGoal = Omit<CounterGoal, 'lastEventAt' | 'occurrenceCondition'> & {
  lastEventAt?: string | null;
  occurrenceCondition?: CounterGoal['occurrenceCondition'];
};

/** Приводит отсутствующие поля счётчика к `null` (`domains` — к `[]`). */
function normalizeCounter(raw: RawCounter): Counter {
  return {
    ...raw,
    domains: raw.domains ?? [],
    lastEventAt: raw.lastEventAt ?? null,
    favicon: raw.favicon ?? null,
    ecomEnabled: raw.ecomEnabled ?? null,
    dataLayerName: raw.dataLayerName ?? null,
  };
}

/** Приводит отсутствующие поля цели к `null`. */
function normalizeGoal(raw: RawCounterGoal): CounterGoal {
  return {
    ...raw,
    lastEventAt: raw.lastEventAt ?? null,
    occurrenceCondition: raw.occurrenceCondition ?? null,
  };
}
