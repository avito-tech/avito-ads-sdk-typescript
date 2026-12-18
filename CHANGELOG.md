# Changelog

Все заметные изменения в этом проекте документируются в этом файле.

Формат основан на [Keep a Changelog](https://keepachangelog.com/ru/1.0.0/),
проект придерживается [семантического версионирования](https://semver.org/lang/ru/).

Версия SDK равна версии публичного API. Здесь описаны изменения SDK; изменения самого API —
в [официальном changelog API Авито Рекламы](https://www.avito.ru/developers/api-catalog/ads/changelog), ссылки на его записи
есть в каждом релизе начиная с 1.4.0.

## [1.8.0] — 2026-12-18

Синхронизация с публичным swagger 1.8.0. Существующие методы и модели API не менялись.

Изменения API:

- [2026-12-14](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-12-14) — swagger 1.8.0,
  шесть методов для счётчиков и их целей.

### Added

- Ресурс `client.counters` — счётчики сайта и их цели:
  - `list(req?, signal?)` и `iterate(req?, signal?)` — счётчики аккаунта (`Counter`). `req` —
    `CounterListRequest`: `page`, `limit` (1–200, по умолчанию 100, как в API), `withFavicon`
    (иконки сайтов; передаётся только `true`);
  - `create({ mainDomain, name? }, signal?)` — создаёт счётчик и возвращает его ID; не заданное
    `name` не передаётся. Вместе со счётчиком создаётся цель «Визит»;
  - `update(counterId, { name?, ecomEnabled?, dataLayerName? }, signal?)` — в запрос попадают
    только заданные поля, ответ `204` без тела; имя слоя данных нельзя вернуть к значению по
    умолчанию;
  - `listGoals(counterId, req?, signal?)` и `iterateGoals(counterId, req?, signal?)` — цели
    счётчика (`CounterGoal`), `req` — `CounterGoalListRequest` (`page`, `limit`);
  - `createGoal(counterId, { name, targetType, occurrenceCondition }, signal?)` — создаёт цель и
    возвращает её ID;
  - `updateGoal(counterId, goalId, { name?, targetType? }, signal?)` — только заданные поля, ответ
    `204` без тела; условие срабатывания не меняется.

  Права ключа: `counter.read` — списки, `counter.write` — создание и изменение. Лимит каждого
  метода — 10 запросов в минуту: `iterate()` и `iterateGoals()` по умолчанию берут страницы по
  200, а при ответе `429` транспорт повторяет запрос с учётом `Retry-After`.

- Конструкторы условия срабатывания цели: `CounterGoalCondition.pageView(url)` (просмотр
  страницы), `.jsEvent(name)` (JS-событие), `.visit()` (визит). SDK отправляет канонические
  значения `pageView`, `jsGoal`, `visit`; готовый объект условия тоже принимается и уходит как есть.
- Типы `Counter`, `CounterGoal`, `CounterGoalCondition`, `CreateCounterInput`,
  `UpdateCounterInput`, `CreateCounterGoalInput`, `UpdateCounterGoalInput`. `lastEventAt`,
  `favicon`, `ecomEnabled`, `dataLayerName` и `occurrenceCondition` — `null`, если значения нет
  (отличается от `false` и пустой строки).
- Перечисления `CounterStatus` (`unknown`, `active`, `no_data`) и `CounterGoalTargetType`
  (`purchase`, `subscription`, `application_filling_out`, `contact`, `registration`, `visit`,
  `ecom`), константы известных значений `CounterGoalOccurrenceType` (`pageView`, `jsGoal`, `visit`,
  `ecom`) и `CounterGoalStatus` (`active`, `no_data`, `unknown`). В ответах все они открытые
  (`OpenEnum`): неизвестное значение приходит строкой.
- `UncountedPaginatedResult<T>` — страница списка счётчиков и целей. API не возвращает общее
  число элементов: `total` — `null`, `hasNextPage()` — пришло ровно `limit` элементов; обход
  останавливается на неполной странице.
- Проверки до запроса (`ValidationError`): `page` ≥ 1 и `limit` 1–200 в списках счётчиков и
  целей; изменение счётчика или цели без единого поля (API отвечает 400 на пустой запрос);
  создание без `mainDomain` или без `name`, `targetType`, `occurrenceCondition` цели. Длину полей и
  протокол домена проверяет API.
- Раздел README «Счётчики и цели»; в «Права ключа» — `counter.read` и `counter.write`.

### Fixed

- `ContractBuilder.build()` требовал `number` для договоров `service` и `intermediary`, хотя API
  не требует его с swagger 1.6.1 (2026-11-26; в 1.7.1 это изменение ошибочно отнесли к правкам
  описаний). Правила билдера теперь — по таблице «Что обязательно по типу» документации API:
  `service` — обязательны `subject` и `date`, нельзя `cid`; `intermediary` — обязательны
  `subject`, `object` и `date`, нельзя `cid`; `external` — обязателен `cid`, нельзя `parentId`,
  `number`, `subject` и `object` (раньше для `external` проверялся только `parentId`). Тексты
  ошибок называют правило типа и поле.
- Ошибка API с телом не в JSON (например, `text/plain`) теряла текст ответа: сообщение было
  общим «Ошибка API (HTTP N).». Теперь текст ответа без пробелов по краям (до 1000 символов)
  становится сообщением ошибки — например, `counter with this domain already exists for this
account` или `visit goal already exists for this counter`. JSON-ошибки (`code`, `message`)
  разбираются как раньше; пустое тело — по-прежнему общее сообщение.

## [1.7.1] — 2026-12-09

Синхронизация с публичным swagger 1.7.1 (включает изменения 1.6.0, 1.6.1 и 1.7.0).

Изменения API:

- [2026-12-08](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-12-08) — swagger 1.7.1,
  `campaignIDs` в дереве сущностей необязателен;
- [2026-11-26](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-11-26) — swagger 1.6.1,
  баланс, пагинация, создание аккаунта, рекламодателя и договора;
- [2026-11-25](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-11-25) — swagger 1.6.0
  (стратегия, цели и посадочная кампаний, ставка групп, посадочная и ККТУ креативов) и 1.7.0
  (дерево сущностей, права ключа).

### Added

- `account.getEntityTree(campaignIds?, signal?)` — дерево кампаний → групп → креативов с ID и
  названиями (`EntityTree`, `CampaignTreeNode`, `GroupTreeNode`, `CreativeTreeNode`). Без ID или с
  пустым списком — все кампании аккаунта, параметр `campaignIDs` не передаётся; с ID — только
  перечисленные кампании (параметр повторяется для каждого ID). Отсутствующие `groups` и
  `creatives` приводятся к `[]`. Право `public`, 1 API-балл.
- Кампании: `campaignStrategy` (перечисление `CampaignStrategy`: `maxClicks`, `maxConversion`,
  `maxImpressions`, `maxReach`), `goals` (`CampaignGoals`: `clickIn`, `clickOut`) и `landing`.
- Группы: `bidding` (`GroupBidding`): `mode` (`GroupBiddingMode`: `manual`, `autoBid`),
  `autoBidMode` (`GroupAutoBidMode`: `minBid`, `maxBid`), `price` — рубли с НДС, дробное, для
  `minBid` отсутствует. Формат группы `GroupFormat.MediaNative` (`mediaNative`).
- Креативы: `landing` и `kktuFieldValues` (`Record<string, string>`; `kktuFields` остаётся).
- Тип `Landing` (`id`, `accountId`, `link`, `status`, `targetType`, `counterId`, `resolvedUrl`,
  `inheritsParentLanding`) и константы известных `targetType` — `LandingTargetType` (`external`,
  `item`, `user_profile`, `brands_profile`, `brandspace`); значение — строка, возможны и другие.
- Раздел README «Права ключа»: метод SDK → право; нужное право — в описании каждого метода.
  `AccessDeniedError` (403) описан как «ключу не хватает права».
- Транспорт: query-параметры запроса (массив — повтором параметра, пустые не передаются).

Новые перечисления — открытые (`OpenEnum`): неизвестное значение приходит строкой без ошибки.
`goals`, `landing`, `bidding`, `kktuFieldValues` могут отсутствовать или быть `null`.

### Changed

- `childAccounts.createNonpayerChild(shortName, isSelfAdvertisingEnabled = true, signal?)`:
  второй параметр необязателен, по умолчанию `true` (как в API). Длина `shortName` — до 63
  символов, SDK её не проверяет.
- `ContractBuilder`: `reportingRequired()` (`isReportingRequired`) и
  `fundsAllocationToPrincipal()` (`isFundsAllocationToPrincipal`) необязательны для всех типов
  договоров. Не задан — поле не попадает в тело запроса, API подставит `false`; задан явно —
  уходит как есть. Раньше `build()` требовал `isReportingRequired` для `service` и `intermediary`
  и `isFundsAllocationToPrincipal` для `intermediary`. Остальные правила не менялись.
- Описания методов: баланс `balance`/`bonusBalance` — целые рубли без копеек (точная сумма — в
  `*Kopeks`); форматы ИНН, КПП и ОГРН рекламодателя; асинхронное создание тестовых сущностей в
  песочнице.
- Необязательные `limit`, `page`, `filter` в списках (swagger 1.6.1) поведения SDK не меняют: SDK
  по-прежнему передаёт `limit` и `page`.

### Fixed

- Фильтр договоров по клиентам и исполнителям приводил к ответу 400:
  `ContractsFilter.clients()` и `contractors()` отправляли массив ID, а API ожидает объект фильтра
  сторон договора (`ContractPartyFilter`: `ids`, `inns`, `roles`). Теперь методы принимают
  `AdvertisersFilter` (отправляется как `{ ids, inns, roles }`) или, как раньше, список ID —
  он отправляется как `{ ids: [...] }`.

### Deprecated

- `Creative.originUrl` — ссылка креатива в `link` (или `landing.link`).

## [1.5.1] — 2026-11-25

Синхронизация с публичным swagger 1.5.1 (включает изменения 1.5.0).

Изменения API:

- [2026-11-23](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-11-23) — swagger 1.5.1, конверсии в статистике;
- [2026-11-16](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-11-16) — swagger 1.5.0, единый лимит длины `name`.

### Added

- Конверсии в статистике кампании и групп: `statistics.campaign()` и `statistics.groups()`
  принимают последним параметром `StatisticsOptions` (`includeConversions`, `signal`);
  `AbortSignal` по-прежнему можно передать напрямую. `StatsData.conversions` — `Conversions`:
  `contacts`, `subscriptions` (`ConversionData`, только click-in), `goalHits`, `cpaKopeks`, `cr`
  (нет поля или `null` — значения нет, `0` — ноль), `goalType` и `customGoal` (главная цель
  click-out кампании). Без `includeConversions` запрос не меняется. У креативов `conversions`
  не возвращается.
- Перечисление `ConversionGoalType` (`contacts`, `subscriptions`, `customGoal`); неизвестное
  значение сохраняется строкой. Типы `StatisticsOptions`, `Conversions`, `ConversionData`,
  `CustomGoal`.

### Changed

- `statistics.groups()` и `statistics.creatives()` проверяют число ID до запроса: от 1 до 5000,
  иначе `ValidationError`. Раньше API отвечал на пустой список ошибкой 400; больше 5000 ID API
  теперь тоже отклоняет.
- Лимит 99 символов у `name` кампаний, групп и креативов (swagger 1.5.0) методов SDK
  не касается: методов создания и изменения имени в SDK нет.

## [1.4.0] — 2026-11-13

Синхронизация с публичным swagger 1.4.0. С этого релиза версия SDK совпадает с версией
публичного API (swagger).

Изменения API:

- [2026-10-20](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-10-20) — swagger 1.4.0;
- [2026-10-19](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-10-19);
- [2026-09-30](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-09-30) — swagger 1.3.0;
- [2026-09-04](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-09-04) — swagger 1.2.1;
- [2026-08-24](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-08-24) — swagger 1.2.0;
- [2026-07-22](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-07-22) — swagger 1.1.1;
- [2026-06-30](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-06-30) — swagger 1.1.0;
- [2026-06-06](https://www.avito.ru/developers/api-catalog/ads/changelog#info/2026-06-06).

### Added

- Константы `API_VERSION` и `SDK_VERSION` (`1.4.0`), `DEFAULT_USER_AGENT`; `openapi.json` в
  корне репозитория — копия swagger 1.4.0. Проверка в CI (`npm run check:version`): версия в
  `package.json` == `info.version` в `openapi.json` == `API_VERSION`.
- Денежные поля в копейках: `Balance.balanceKopeks`, `Balance.bonusBalanceKopeks`,
  `StatsData.spendKopeks`, `StatsData.spendBonusKopeks`, `Campaign.budgetKopeks`,
  `Group.budgetKopeks`, `Group.priceKopeks`.
- `statusReasons` (массив кодов) и `topStatusReason` (строка) у кампаний, групп и креативов.
- Кампания: `budgetFrequency` (`daily` / `entirePeriod` / `mixed`),
  `performanceAdditionalAgreementID`.
- Группа: `frequencyRules` (`{ count, period }`), `budgetFrequency` (`daily` / `entirePeriod`),
  `actions`, `activitySchedule`, `audienceType`, `format`, `pace`, `periodStartAt`,
  `periodEndAt`, `periodTimezone`, `priceControl`, `scheduleType`, `startASAP`, `userID`,
  `targeting*` (8 полей).
- Креатив: `kktuFields` (`{ key, value }`), `landingID`, `originUrl`, `previewUrl`, `userID`.
- Договор: `isAgentActingForPublisher`, `isCreativeReporter`.
- Песочница: `CreatedAccount.warnings`; ответ `207 Multi-Status` считается успехом.
- Ошибка `ConflictError` (HTTP 409 у `groups.changeBudget` / `groups.changePrice`, наследник
  `AvitoApiError`) и type-guard `isConflictError`.
- Статусы кампании `will_launch_soon`, `partially_active`, `will_stop_soon`, `pausing`,
  `unpausing`; статусы креатива `will_launch_soon`, `pausing`, `unpausing` (константы и фильтры
  `statuses`).
- Перечисления `CampaignBudgetFrequency`, `BudgetFrequency`, `FrequencyPeriod`, `GroupFormat`,
  `AudienceType`, `Paces`, `GroupPriceControl`, `ScheduleType`; тип `OpenEnum<T>`.
- Типы `CampaignStatistic`, `GroupStatistic`, `CreativeStatistic`, `FrequencyRule`,
  `ActivitySchedule`, `KktuFieldValue`, `StatusReasons`.

### Changed

- Поля-перечисления в ответах типизированы как `OpenEnum<T>` (известные значения плюс любая
  строка): неизвестный статус, `budgetFrequency` или код причины разбирается без ошибки.
  Проверка значений — только на входе.
- `statistics.groups()` возвращает `GroupStatistic[]`, `statistics.creatives()` —
  `CreativeStatistic[]`; `paymentModel` / `campaignType` остались только у `CampaignStatistic`,
  `groupId` — только у `CreativeStatistic` (API других полей не возвращает).
- `SandboxAccountInput.actualAddress` необязателен (API подставит `legalAddress`).
- User-Agent по умолчанию — `avito-ads-sdk-typescript/1.4.0` (было
  `avito-ads-typescript/0.1.0`); тот же UA уходит в запрос токена.

### Deprecated

- `Creative.legalInfo` — используйте `kktuFields` (устарело в swagger 1.2.0).
- `Group.frequencyCount` / `Group.frequencyPeriod` — используйте `frequencyRules` (в ответе
  сохранены для совместимости и соответствуют первому правилу).

### Breaking

- `Campaign.budget` и `Campaign.budgetKopeks` — `number | null`: у кампании с
  `budgetFrequency: 'mixed'` сумма отсутствует или `null`, у пустой кампании — `0`.
- `SandboxAccountInput.legalType` обязателен (как в swagger); без него `createSandboxAccount`
  бросает `ValidationError`.
- Пользовательский User-Agent теперь дополняется меткой SDK, а не заменяет её:
  `my-app/1.0 avito-ads-sdk-typescript/1.4.0`.
- Изменения swagger, ломающие клиентов API: из `BudgetFrequency` удалено значение `weekly`;
  входные `frequencyCount` / `frequencyPeriod` при создании группы заменены на `frequencyRules`
  (метода создания группы в SDK нет).

## [1.0.0] - 2026-06-08

### Added

- Первый релиз TypeScript SDK для API Авито Реклама.
- Ресурсы: аккаунт и баланс, дочерние аккаунты и переводы средств/бонусов,
  рекламодатели, договоры (с `ContractBuilder`), кампании, группы, креативы,
  статистика, пользователи.
- OAuth2 `client_credentials` с кэшированием и автоматическим обновлением токена.
- Окружения production и sandbox.
- Автоматические повторы при `429`/`5xx` и обновление токена при `401`.
- Таймаут и отмена через `AbortSignal`.
- Типизированные ошибки (классы и type-guards), чтение `Api-Point-Balance`.
- Постраничная выборка и обход всех страниц через `for await`.
- Без рантайм-зависимостей (нативный `fetch`); поставка ESM + CommonJS и `.d.ts`.
- Тесты на Vitest (моки `fetch`); примеры в каталоге `examples`.
