import { describe, it, expect } from 'vitest';
import {
  AccessDeniedError,
  AdvertisersFilter,
  AvitoAdsClient,
  CampaignStrategy,
  ContractBuilder,
  ContractCounterpartyType,
  ContractsFilter,
  ContractSubject,
  GroupAutoBidMode,
  GroupBiddingMode,
  GroupFormat,
  LandingTargetType,
  type Campaign,
  type Creative,
  type Group,
} from '../src/index.js';
import { buildQuery } from '../src/http/transport.js';
import { FakeFetch } from './fake-fetch.js';

const ACCT = '/ads/v1/account/123456789';

function makeClient(fake: FakeFetch): AvitoAdsClient {
  return new AvitoAdsClient({
    clientId: 'cid',
    clientSecret: 'secret',
    accountId: 123456789,
    fetch: fake.fetch,
    retryBaseDelayMs: 0,
    maxRetries: 0,
  });
}

const query = (fake: FakeFetch): string => new URL(fake.lastRequest().url).search;

const TREE = {
  campaigns: [
    {
      id: 75,
      name: 'Кампания',
      groups: [
        { id: 7501, name: 'Группа 1', creatives: [{ id: 750101, name: 'Креатив' }] },
        { id: 7502, name: 'Группа без креативов' },
      ],
    },
    { id: 76, name: 'Пустая кампания' },
  ],
};

describe('Дерево сущностей аккаунта (swagger 1.7.1)', () => {
  it('без ID — всё дерево аккаунта, параметр campaignIDs не передаётся', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', `${ACCT}/entity-tree`, TREE, { 'Api-Point-Balance': '99' });

    const tree = await makeClient(fake).account.getEntityTree();

    const req = fake.lastRequest();
    expect(req.method).toBe('GET');
    expect(req.path).toBe(`${ACCT}/entity-tree`);
    expect(query(fake)).toBe('');
    expect(req.body).toBeUndefined();
    expect(tree.campaigns.map((c) => c.id)).toEqual([75, 76]);
    expect(tree.campaigns[0]!.groups[0]!.creatives).toEqual([{ id: 750101, name: 'Креатив' }]);
    // Отсутствующие groups и creatives приводятся к пустым спискам.
    expect(tree.campaigns[0]!.groups[1]!.creatives).toEqual([]);
    expect(tree.campaigns[1]!.groups).toEqual([]);
  });

  it('пустой список ID — как без ID: параметр не передаётся', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', `${ACCT}/entity-tree`, TREE);

    await makeClient(fake).account.getEntityTree([]);
    expect(query(fake)).toBe('');
  });

  it('с ID — параметр повторяется для каждого ID, дубли и порядок не меняются', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', `${ACCT}/entity-tree`, { campaigns: [TREE.campaigns[0]] });

    const tree = await makeClient(fake).account.getEntityTree([75, 320776296, 75]);
    expect(query(fake)).toBe('?campaignIDs=75&campaignIDs=320776296&campaignIDs=75');
    expect(tree.campaigns).toHaveLength(1);
  });

  it('без ID с AbortSignal вторым аргументом', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('GET', `${ACCT}/entity-tree`, {});

    const tree = await makeClient(fake).account.getEntityTree(
      undefined,
      new AbortController().signal,
    );
    expect(query(fake)).toBe('');
    expect(tree).toEqual({ campaigns: [] });
  });

  it('403 — AccessDeniedError (ключу не хватает права)', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueue('GET', `${ACCT}/entity-tree`, {
      status: 403,
      body: { code: '403', message: 'forbidden' },
    });

    await expect(makeClient(fake).account.getEntityTree()).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
  });
});

describe('Query-параметры транспорта', () => {
  it('массив — повтором параметра, пустые значения не передаются', () => {
    expect(buildQuery()).toBe('');
    expect(buildQuery({ campaignIDs: [] })).toBe('');
    expect(buildQuery({ campaignIDs: undefined, other: null })).toBe('');
    expect(buildQuery({ campaignIDs: [1, 2], flag: true, name: 'а б' })).toBe(
      '?campaignIDs=1&campaignIDs=2&flag=true&name=%D0%B0+%D0%B1',
    );
  });
});

describe('Кампании: стратегия, цели, посадочная (swagger 1.6.0)', () => {
  it('разбирает campaignStrategy, goals и landing; неизвестная стратегия — строкой', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/campaigns`, {
      total: 3,
      campaigns: [
        {
          id: 1,
          statusReasons: [],
          topStatusReason: '',
          campaignStrategy: 'maxConversion',
          goals: { clickIn: ['contact'], clickOut: [101, 102] },
          landing: {
            id: 10,
            accountId: 123456789,
            link: 'https://example.com/?utm=1',
            status: 'active',
            targetType: 'external',
            counterId: 5,
            resolvedUrl: null,
            inheritsParentLanding: false,
          },
        },
        { id: 2, statusReasons: [], topStatusReason: '', campaignStrategy: 'maxSomething' },
        { id: 3, statusReasons: [], topStatusReason: '', goals: null, landing: null },
      ],
    });

    const page = await makeClient(fake).campaigns.list();
    const [first, second, third] = page.items as [Campaign, Campaign, Campaign];

    expect(first.campaignStrategy).toBe(CampaignStrategy.MaxConversion);
    expect(first.goals).toEqual({ clickIn: ['contact'], clickOut: [101, 102] });
    expect(first.landing?.link).toBe('https://example.com/?utm=1');
    expect(first.landing?.targetType).toBe(LandingTargetType.External);
    expect(first.landing?.counterId).toBe(5);
    expect(first.landing?.resolvedUrl).toBeNull();
    expect(second.campaignStrategy).toBe('maxSomething');
    expect(second.goals).toBeUndefined();
    expect(third.goals).toBeNull();
    expect(third.landing).toBeNull();
  });
});

describe('Группы: bidding и формат mediaNative (swagger 1.6.0)', () => {
  it('разбирает bidding; price — дробное, для minBid отсутствует', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/groups`, {
      total: 3,
      groups: [
        {
          id: 1,
          format: 'mediaNative',
          bidding: { mode: 'manual', price: 25.5 },
        },
        { id: 2, bidding: { mode: 'autoBid', autoBidMode: 'minBid' } },
        { id: 3, bidding: { mode: 'autoBid', autoBidMode: 'maxBid', price: 40.01 } },
      ],
    });

    const page = await makeClient(fake).groups.list();
    const [manual, minBid, maxBid] = page.items as [Group, Group, Group];

    expect(manual.format).toBe(GroupFormat.MediaNative);
    expect(manual.bidding?.mode).toBe(GroupBiddingMode.Manual);
    expect(manual.bidding?.price).toBe(25.5);
    expect(minBid.bidding?.autoBidMode).toBe(GroupAutoBidMode.MinBid);
    expect(minBid.bidding?.price).toBeUndefined();
    expect(maxBid.bidding?.autoBidMode).toBe(GroupAutoBidMode.MaxBid);
    expect(maxBid.bidding?.price).toBe(40.01);
  });
});

describe('Креативы: landing и kktuFieldValues (swagger 1.6.0)', () => {
  it('разбирает landing, kktuFieldValues и link; originUrl остаётся', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/creatives`, {
      total: 2,
      creatives: [
        {
          id: 1,
          link: 'https://www.avito.ru/item/1',
          originUrl: 'https://www.avito.ru/item/1',
          kktuFields: [{ key: 'inn', value: '7712345678' }],
          kktuFieldValues: { inn: '7712345678', docs: 'a.pdf,b.pdf', empty: '' },
          landing: {
            id: 11,
            accountId: 123456789,
            link: 'https://www.avito.ru/item/1',
            status: 'active',
            targetType: 'item',
            inheritsParentLanding: true,
          },
        },
        { id: 2, kktuFieldValues: null, landing: null },
      ],
    });

    const page = await makeClient(fake).creatives.list();
    const [first, second] = page.items as [Creative, Creative];

    expect(first.link).toBe('https://www.avito.ru/item/1');
    expect(first.originUrl).toBe('https://www.avito.ru/item/1');
    expect(first.kktuFieldValues).toEqual({ inn: '7712345678', docs: 'a.pdf,b.pdf', empty: '' });
    expect(first.kktuFields).toEqual([{ key: 'inn', value: '7712345678' }]);
    expect(first.landing?.targetType).toBe(LandingTargetType.Item);
    expect(first.landing?.inheritsParentLanding).toBe(true);
    expect(second.kktuFieldValues).toBeNull();
    expect(second.landing).toBeNull();
  });
});

describe('Дочерний аккаунт: isSelfAdvertisingEnabled (swagger 1.6.1)', () => {
  it('по умолчанию true', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/create-nonpayer-child-account`, { accountID: 1 });

    await makeClient(fake).childAccounts.createNonpayerChild('Дочка');
    expect(JSON.parse(fake.lastRequest().body!)).toEqual({
      shortName: 'Дочка',
      isSelfAdvertisingEnabled: true,
    });
  });

  it('явное false передаётся как есть', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/create-nonpayer-child-account`, { accountID: 1 });

    await makeClient(fake).childAccounts.createNonpayerChild('Дочка', false);
    expect(JSON.parse(fake.lastRequest().body!)).toEqual({
      shortName: 'Дочка',
      isSelfAdvertisingEnabled: false,
    });
  });
});

describe('ContractBuilder: флаги договора необязательны (swagger 1.6.1)', () => {
  const service = (): ContractBuilder =>
    ContractBuilder.service()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Distribution)
      .date('2025-01-01')
      .number('A-1')
      .intermediary({ inn: '7712345678' });

  const intermediary = (): ContractBuilder =>
    ContractBuilder.intermediaryContract()
      .advertiser(987)
      .counterpartyType(ContractCounterpartyType.DirectWithAdvertiser)
      .subject(ContractSubject.Mediation)
      .object('commercial')
      .date('2025-01-01')
      .number('N-1')
      .intermediary({ inn: '7712345678' });

  it('без флагов — полей нет в теле (API подставит false)', () => {
    for (const body of [service().build(), intermediary().build()]) {
      expect('isReportingRequired' in body).toBe(false);
      expect('isFundsAllocationToPrincipal' in body).toBe(false);
    }
  });

  it('явно заданные флаги уходят как есть', () => {
    const body = intermediary().reportingRequired(false).fundsAllocationToPrincipal(true).build();
    expect(body.isReportingRequired).toBe(false);
    expect(body.isFundsAllocationToPrincipal).toBe(true);
    expect(service().reportingRequired(true).build().isReportingRequired).toBe(true);
  });
});

describe('ContractsFilter: clients и contractors — объект фильтра (исправление 400)', () => {
  it('список ID отправляется как { ids: [...] }', () => {
    const m = new ContractsFilter().clients([1, 2]).contractors([3]).toMap();
    expect(m.clients).toEqual({ ids: [1, 2] });
    expect(m.contractors).toEqual({ ids: [3] });
  });

  it('AdvertisersFilter отправляется как { ids, inns, roles }', () => {
    const m = new ContractsFilter()
      .clients(new AdvertisersFilter().inns(['7712345678']).roles(['rd']))
      .contractors(new AdvertisersFilter().ids([5]).inns(['500100732259']))
      .toMap();
    expect(m.clients).toEqual({ inns: ['7712345678'], roles: ['rd'] });
    expect(m.contractors).toEqual({ ids: [5], inns: ['500100732259'] });
  });

  it('форма тела запроса contracts.list', async () => {
    const fake = new FakeFetch();
    fake.enqueueToken();
    fake.enqueueJson('POST', `${ACCT}/contracts`, { total: 0, contracts: [] });

    const filter = new ContractsFilter()
      .clients([987])
      .contractors(new AdvertisersFilter().roles(['ra']));
    await makeClient(fake).contracts.list({ filter });
    expect(JSON.parse(fake.lastRequest().body!)).toEqual({
      filter: { clients: { ids: [987] }, contractors: { roles: ['ra'] } },
      limit: 20,
      page: 1,
    });
  });
});
