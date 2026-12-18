/**
 * Типы моделей ответов API (swagger 1.8.0).
 *
 * Имена полей соответствуют JSON-ответам API (включая особенности регистра,
 * например `accountID` против `accountId`).
 *
 * Поля-перечисления в ответах типизированы как {@link OpenEnum}: неизвестное
 * значение (новый статус, код причины и т. п.) разбирается без ошибки и
 * сохраняется строкой.
 */

import type { CounterGoalCondition } from './counter-goal-condition.js';
import type {
  AudienceType,
  BudgetFrequency,
  CampaignBudgetFrequency,
  CampaignPaymentModel,
  CampaignStatus,
  CampaignStrategy,
  CampaignType,
  ContractType,
  ConversionGoalType,
  CounterGoalStatus,
  CounterGoalTargetType,
  CounterStatus,
  CreativeStatus,
  FrequencyPeriod,
  GroupAutoBidMode,
  GroupBiddingMode,
  GroupFormat,
  GroupPriceControl,
  GroupStatus,
  LandingTargetType,
  LegalRole,
  LegalType,
  OpenEnum,
  Paces,
  ScheduleType,
  UserRole,
} from './enums.js';

/** Реквизиты рекламного аккаунта. */
export interface Account {
  inn?: string;
  shortName?: string;
  longName?: string;
  ogrn?: string;
  kpp?: string;
  legalAddress?: string;
  actualAddress?: string;
  contact?: Record<string, unknown>;
  manager?: Record<string, unknown>;
}

/**
 * Баланс аккаунта. `balance` и `bonusBalance` — целые рубли **без копеечной
 * части**; для точной суммы используйте поля `*Kopeks`.
 */
export interface Balance {
  /** Денежный баланс в целых рублях без копеек. Точная сумма — `balanceKopeks`. */
  balance: number;
  /** Бонусный баланс в целых рублях без копеек. Точная сумма — `bonusBalanceKopeks`. */
  bonusBalance: number;
  /** Полный денежный баланс в копейках. */
  balanceKopeks?: number;
  /** Полный бонусный баланс в копейках. */
  bonusBalanceKopeks?: number;
}

/** Рекламодатель. */
export interface Advertiser {
  id?: number;
  shortName?: string;
  longName?: string;
  inn?: string;
  ogrn?: string;
  kpp?: string;
  legalAddress?: string;
  actualAddress?: string;
  legalType?: OpenEnum<LegalType>;
  legalRole?: OpenEnum<LegalRole>;
  accountId?: number;
}

/** Договор. */
export interface Contract {
  id?: number;
  accountID?: number;
  client?: Advertiser;
  contractor?: Advertiser;
  type?: OpenEnum<ContractType>;
  date?: string;
  number?: string;
  subject?: string;
  object?: string;
  cid?: string;
  description?: string;
  parentId?: number;
  isAgentActingForPublisher?: boolean | null;
  isCreativeReporter?: boolean | null;
}

/**
 * Коды причин текущего статуса (`statusReasons`). API возвращает `[]`, если
 * причин нет; порядок не отражает приоритет. Возможны новые коды.
 */
export type StatusReasons = string[];

/**
 * Посадочная страница кампании или креатива. Обязательные поля в ответе —
 * `id`, `accountId`, `link`, `status`.
 */
export interface Landing {
  id: number;
  accountId: number;
  /** Готовая актуальная ссылка для перехода на посадочную страницу. */
  link: string;
  /** Статус посадочной страницы. */
  status: string;
  /**
   * Тип цели посадочной страницы: `external`, `item`, `user_profile`,
   * `brands_profile` или `brandspace` (см. {@link LandingTargetType}). В swagger
   * это строка, а не enum: возможны и другие значения.
   */
  targetType?: OpenEnum<LandingTargetType>;
  /** ID счётчика; `null`, если не задан. */
  counterId?: number | null;
  resolvedUrl?: string | null;
  /** Признак наследования страницы кампании. При `false` поле может отсутствовать. */
  inheritsParentLanding?: boolean;
}

/**
 * Сохранённые цели кампании. Объект может отсутствовать или быть `null`, если
 * цели не заданы.
 */
export interface CampaignGoals {
  /** Типы действий на Авито (строки). */
  clickIn?: string[];
  /** ID целей счётчика. */
  clickOut?: number[];
}

/** Рекламная кампания. */
export interface Campaign {
  id?: number;
  name?: string;
  status?: OpenEnum<CampaignStatus>;
  /** Все коды причин текущего статуса; `[]`, если причин нет. */
  statusReasons?: StatusReasons;
  /** Главная причина статуса; `""`, если не определена (даже при непустом `statusReasons`). */
  topStatusReason?: string;
  /**
   * Сумма бюджетов групп в целых рублях с НДС. `null` или отсутствует у
   * кампаний с `budgetFrequency: 'mixed'`; у пустой кампании — `0`.
   */
  budget?: number | null;
  /** Сумма бюджетов групп в копейках с НДС. Отсутствует или `null` так же, как `budget`. */
  budgetKopeks?: number | null;
  /** Тип агрегата бюджета: `daily`, `entirePeriod` или `mixed`. */
  budgetFrequency?: OpenEnum<CampaignBudgetFrequency>;
  paymentModel?: OpenEnum<CampaignPaymentModel>;
  campaignType?: OpenEnum<CampaignType>;
  startDate?: string;
  endDate?: string;
  userId?: number;
  accountId?: number;
  advertiserId?: number;
  contractId?: number;
  managerID?: number;
  additionalAgreementID?: number;
  /** ID доп. соглашения к исполнительскому договору. */
  performanceAdditionalAgreementID?: number | null;
  createdAt?: string;
  updatedAt?: string;
  /**
   * Стратегия кампании: `maxClicks`, `maxConversion`, `maxImpressions` или
   * `maxReach`. Неизвестное значение приходит строкой.
   */
  campaignStrategy?: OpenEnum<CampaignStrategy>;
  /** Цели кампании; отсутствует или `null`, если цели не заданы. */
  goals?: CampaignGoals | null;
  /** Посадочная страница кампании; отсутствует или `null`, если не задана. */
  landing?: Landing | null;
}

/** Правило частотного ограничения группы. */
export interface FrequencyRule {
  /** Количество показов за период. */
  count: number;
  /** Период: `no_limit`, `day`, `week` или `month`. */
  period: OpenEnum<FrequencyPeriod>;
}

/** Часы активности (0–23) по дням недели. */
export interface ActivitySchedule {
  monday?: number[];
  tuesday?: number[];
  wednesday?: number[];
  thursday?: number[];
  friday?: number[];
  saturday?: number[];
  sunday?: number[];
}

/** Настройки ставки группы (`Group.bidding`). */
export interface GroupBidding {
  /** Режим ставки: `manual` или `autoBid`. */
  mode: OpenEnum<GroupBiddingMode>;
  /** Режим автоставки: `minBid` или `maxBid`. */
  autoBidMode?: OpenEnum<GroupAutoBidMode>;
  /**
   * Сохранённая ставка или верхняя граница в рублях с НДС, дробное число с
   * копеечной точностью. Для `minBid` отсутствует; отсутствие или `null` не
   * равно `0`.
   */
  price?: number | null;
}

/** Группа объявлений. */
export interface Group {
  id?: number;
  name?: string;
  accountID?: number;
  campaignID?: number;
  userID?: number;
  status?: OpenEnum<GroupStatus>;
  /** Все коды причин текущего статуса; `[]`, если причин нет. */
  statusReasons?: StatusReasons;
  /** Главная причина статуса; `""`, если не определена. */
  topStatusReason?: string;
  /** Доступные действия с группой. */
  actions?: string[];
  /** Бюджет группы в рублях с НДС. */
  budget?: number;
  /** Бюджет группы в копейках с НДС. */
  budgetKopeks?: number;
  /** Частота расходования бюджета: `daily` или `entirePeriod`. */
  budgetFrequency?: OpenEnum<BudgetFrequency>;
  /** Ставка в рублях с НДС. */
  price?: number;
  /** Ставка в копейках с НДС. */
  priceKopeks?: number;
  priceControl?: OpenEnum<GroupPriceControl>;
  paymentModel?: OpenEnum<CampaignPaymentModel>;
  campaignType?: OpenEnum<CampaignType>;
  format?: OpenEnum<GroupFormat>;
  pace?: OpenEnum<Paces>;
  /** Правила частотного ограничения. */
  frequencyRules?: FrequencyRule[];
  /**
   * Частота показов первого правила частотного ограничения.
   *
   * @deprecated Сохранено в ответе для совместимости. Используйте `frequencyRules`.
   */
  frequencyCount?: number;
  /**
   * Период первого правила частотного ограничения.
   *
   * @deprecated Сохранено в ответе для совместимости. Используйте `frequencyRules`.
   */
  frequencyPeriod?: OpenEnum<FrequencyPeriod>;
  scheduleType?: OpenEnum<ScheduleType>;
  activitySchedule?: ActivitySchedule;
  startASAP?: boolean;
  periodStartAt?: string | null;
  periodEndAt?: string | null;
  periodTimezone?: string;
  audienceType?: OpenEnum<AudienceType>;
  targetingAgeIDs?: number[];
  targetingAudienceIDs?: string[];
  targetingFamilyStatusIDs?: number[];
  targetingGenderIDs?: number[];
  targetingIncomeIDs?: number[];
  targetingInterestIDs?: string[];
  targetingLocationIDs?: number[];
  targetingParentStatusIDs?: number[];
  advertiserID?: number;
  managerID?: number;
  haveCreative?: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Настройки ставки; отсутствует или `null`, если не возвращены. */
  bidding?: GroupBidding | null;
}

/** Значение поля динамической формы ККТУ у креатива. */
export interface KktuFieldValue {
  /** Внутренний ключ поля. */
  key: string;
  /** Значение поля, приведённое к строке. */
  value: string;
}

/** Креатив. */
export interface Creative {
  id?: number;
  name?: string;
  title?: string;
  description?: string;
  buttonText?: string;
  /** Целевая ссылка креатива. */
  link?: string;
  status?: OpenEnum<CreativeStatus>;
  /** Все коды причин текущего статуса; `[]`, если причин нет. */
  statusReasons?: StatusReasons;
  /** Главная причина статуса; `""`, если не определена. */
  topStatusReason?: string;
  groupID?: number;
  campaignID?: number;
  accountID?: number;
  advertiserID?: number;
  managerID?: number;
  userID?: number;
  landingID?: number | null;
  /**
   * Оригинальная ссылка для аналитики.
   *
   * @deprecated С swagger 1.6.0. Используйте `link` (ссылка креатива) или
   * `landing.link`.
   */
  originUrl?: string | null;
  /** Ссылка на предпросмотр креатива. */
  previewUrl?: string | null;
  paymentModel?: OpenEnum<CampaignPaymentModel>;
  campaignType?: OpenEnum<CampaignType>;
  /** Значения полей ККТУ. */
  kktuFields?: KktuFieldValue[];
  /**
   * Сохранённые значения полей ККТУ: ключ — идентификатор поля, значение —
   * строка (пустые строки и CSV документов сохраняются). Не содержит
   * сформированную юридическую информацию и поля типа `info`; прежнее
   * представление — `kktuFields`. Отсутствует или `null`, если значений нет.
   */
  kktuFieldValues?: Record<string, string> | null;
  /** Посадочная страница креатива; отсутствует или `null`, если не задана. */
  landing?: Landing | null;
  /**
   * Устаревшее представление юридических данных.
   *
   * @deprecated С swagger 1.2.0. Используйте `kktuFields`.
   */
  legalInfo?: Record<string, unknown>;
}

/** Креатив в дереве сущностей аккаунта. */
export interface CreativeTreeNode {
  id: number;
  name: string;
}

/** Группа в дереве сущностей аккаунта. */
export interface GroupTreeNode {
  id: number;
  name: string;
  /** Креативы группы; `[]`, если их нет. */
  creatives: CreativeTreeNode[];
}

/** Кампания в дереве сущностей аккаунта. */
export interface CampaignTreeNode {
  id: number;
  name: string;
  /** Группы кампании; `[]`, если их нет. */
  groups: GroupTreeNode[];
}

/** Дерево кампаний, групп и креативов аккаунта (ID и названия). */
export interface EntityTree {
  campaigns: CampaignTreeNode[];
}

/** Пользователь аккаунта. */
export interface User {
  id?: number;
  role?: OpenEnum<UserRole>;
  hasLoggedIn?: boolean;
}

/** Дочерний аккаунт (данные аккаунта вложены в поле `account`). */
export interface ChildAccount {
  account?: {
    id?: number;
    shortName?: string;
  };
  contract?: Record<string, unknown>;
  balance?: Balance;
}

/** Результат создания договора. */
export interface CreatedContract {
  id: number;
}

/** Результат создания рекламодателя. */
export interface CreatedAdvertiser {
  id: number;
}

/**
 * Результат создания тестового аккаунта (песочница). Ответ `207` (аккаунт
 * создан, тестовые данные подготовлены не полностью) тоже считается успехом.
 */
export interface CreatedAccount {
  accountID: number;
  /** Предупреждения о не выполненных sandbox-операциях; `[]` — аккаунт подготовлен полностью. */
  warnings: string[];
}

/** Результат создания дочернего аккаунта. */
export interface CreatedChildAccount {
  accountID: number;
  clientKey?: string;
  clientSecret?: string;
}

/** Количество конверсий одного типа (контактов или подписок) с разбивкой по платформам. */
export interface ConversionData {
  totalCount: number;
  webCount: number;
  mavCount: number;
  androidCount: number;
  iosCount: number;
  /** Отношение событий к кликам (0.05 = 5%). */
  cr: number;
}

/** Главная цель click-out кампании. */
export interface CustomGoal {
  id: number;
  name: string;
}

/**
 * Конверсии кампании или группы. Отсутствие поля или `null` — API не вернул
 * значение; `0` — значение известно и равно нулю.
 */
export interface Conversions {
  /** Контакты; только для click-in кампаний. */
  contacts?: ConversionData | null;
  /** Подписки; только для click-in кампаний. */
  subscriptions?: ConversionData | null;
  /** Количество событий главной цели click-out кампании. */
  goalHits?: number | null;
  /** Стоимость целевого действия в копейках. */
  cpaKopeks?: number | null;
  /** Целевое действие, по которому рассчитаны CPA и CR. */
  goalType?: OpenEnum<ConversionGoalType>;
  /** Главная цель click-out кампании. */
  customGoal?: CustomGoal | null;
  /** Отношение целевых событий к кликам (0.05 = 5%). */
  cr?: number | null;
}

/** Точка статистики (за день или агрегированная). */
export interface StatsData {
  timestamp?: string;
  views?: number;
  clicks?: number;
  ctr?: number;
  /** Потрачено денег в рублях. */
  spend?: number;
  /** Потрачено бонусов в рублях. */
  spendBonus?: number;
  /** Потрачено денег в копейках. */
  spendKopeks?: number;
  /** Потрачено бонусов в копейках. */
  spendBonusKopeks?: number;
  cpm?: number;
  cpc?: number;
  videoViews25?: number;
  videoViews50?: number;
  videoViews75?: number;
  videoViews100?: number;
  q25?: number;
  q50?: number;
  q75?: number;
  vtr?: number;
  /**
   * Конверсии за день или за период. Отсутствует или `null`, если конверсии не
   * запрошены (`includeConversions`) или данных нет. В статистике креативов не
   * возвращается.
   */
  conversions?: Conversions | null;
}

/** Общие поля статистики по сущности (кампании, группе или креативу). */
export interface EntityStatistic {
  id?: number;
  name?: string;
  /** Статистика по дням. */
  data?: StatsData[];
  /** Итог за период. */
  totalData?: StatsData;
}

/** Статистика кампании. */
export interface CampaignStatistic extends EntityStatistic {
  paymentModel?: OpenEnum<CampaignPaymentModel>;
  campaignType?: OpenEnum<CampaignType>;
}

/** Статистика группы. */
export type GroupStatistic = EntityStatistic;

/** Статистика креатива. */
export interface CreativeStatistic extends EntityStatistic {
  /** ID группы креатива. */
  groupId?: number;
}

/** Статистика по кампании со сводками по группам и креативам. */
export interface CampaignStatisticResult {
  campaign?: CampaignStatistic;
  groups?: GroupStatistic[];
  creatives?: CreativeStatistic[];
}

/** Входные данные для создания рекламодателя. */
export interface AdvertiserInput {
  inn: string;
  shortName: string;
  longName: string;
  ogrn: string;
  legalAddress: string;
  actualAddress: string;
  legalRole: string;
  legalType: string;
  kpp?: string;
}

/** Входные данные для создания тестового аккаунта. */
export interface SandboxAccountInput {
  inn: string;
  shortName: string;
  longName: string;
  ogrn: string;
  legalAddress: string;
  /** Тип юрлица: `ul` или `ip` (см. {@link LegalType}). Обязателен. */
  legalType: string;
  /** Контактное лицо: `name` и `phone`. */
  contact: Record<string, unknown>;
  /** Фактический адрес. Если не передан, API использует `legalAddress`. */
  actualAddress?: string | null;
  kpp?: string;
}

/**
 * Счётчик сайта. Даты — строки RFC 3339 (`2026-10-02T11:21:04.16+03:00`).
 * `null` в полях `lastEventAt`, `favicon`, `ecomEnabled`, `dataLayerName` —
 * значения нет (в отличие от `false` и пустой строки).
 */
export interface Counter {
  id: number;
  accountID: number;
  name: string;
  /** Основной домен сайта с протоколом. */
  mainDomain: string;
  /** Домены счётчика; `[]`, если их нет. */
  domains: string[];
  /**
   * Статус поступления событий: `active`, `no_data` (событий не было или
   * последнее старше семи дней) или `unknown` (см. {@link CounterStatus});
   * неизвестное значение приходит строкой.
   */
  status: OpenEnum<CounterStatus>;
  createdAt: string;
  /** Дата и время последнего события; `null`, если событий не было. */
  lastEventAt: string | null;
  /**
   * Иконка сайта в формате data URI. Приходит только при `withFavicon: true`
   * и если иконка доступна; иначе `null`.
   */
  favicon: string | null;
  /** Сбор событий электронной торговли; `null` — значение не задано. */
  ecomEnabled: boolean | null;
  /** Имя слоя данных; `null` — используется имя по умолчанию. */
  dataLayerName: string | null;
}

/** Цель счётчика. */
export interface CounterGoal {
  id: number;
  counterID: number;
  name: string;
  /**
   * Тип цели (см. {@link CounterGoalTargetType}); `unknown` — тип не определён,
   * возможны и другие значения.
   */
  targetType: OpenEnum<CounterGoalTargetType>;
  /**
   * Статус цели: `active`, `no_data` или `unknown` (см. {@link CounterGoalStatus});
   * возможны и другие значения.
   */
  status: OpenEnum<CounterGoalStatus>;
  /** Дата и время последнего события; `null`, если событий не было. */
  lastEventAt: string | null;
  /** Условие срабатывания; `null`, если API его не вернул. */
  occurrenceCondition: CounterGoalCondition | null;
}

/** Входные данные для создания счётчика. */
export interface CreateCounterInput {
  /**
   * Основной домен сайта с протоколом `http` или `https`, до 100 символов
   * (проверяет API). Обязателен.
   */
  mainDomain: string;
  /**
   * Имя счётчика, до 100 символов (проверяет API). Не задано — не передаётся,
   * API возьмёт заголовок сайта или домен.
   */
  name?: string;
}

/**
 * Изменение счётчика: передаются только заданные поля, не заданные (или
 * `null`) API не меняет. Нужно хотя бы одно поле.
 */
export interface UpdateCounterInput {
  /** Новое имя счётчика, до 100 символов. */
  name?: string;
  /** Включить или выключить сбор событий электронной торговли. */
  ecomEnabled?: boolean;
  /**
   * Имя слоя данных, до 100 символов. Вернуть имя по умолчанию (`null`) через
   * API нельзя.
   */
  dataLayerName?: string;
}

/** Входные данные для создания цели счётчика. */
export interface CreateCounterGoalInput {
  /** Название цели, от 1 до 100 символов (проверяет API). */
  name: string;
  /** Тип цели: значение {@link CounterGoalTargetType} или строка. */
  targetType: OpenEnum<CounterGoalTargetType>;
  /**
   * Условие срабатывания: {@link CounterGoalCondition.pageView},
   * {@link CounterGoalCondition.jsEvent}, {@link CounterGoalCondition.visit} или
   * готовый объект тела запроса (отправляется как есть).
   */
  occurrenceCondition: CounterGoalCondition | Record<string, unknown>;
}

/**
 * Изменение цели счётчика: передаются только заданные поля, не заданные (или
 * `null`) API не меняет. Нужно хотя бы одно поле. Условие срабатывания не
 * меняется.
 */
export interface UpdateCounterGoalInput {
  /** Новое название цели. */
  name?: string;
  /** Новый тип цели: значение {@link CounterGoalTargetType} или строка. */
  targetType?: OpenEnum<CounterGoalTargetType>;
}
