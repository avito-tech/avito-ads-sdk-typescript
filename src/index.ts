/**
 * Публичный API SDK Авито Реклама.
 *
 * @example
 * ```ts
 * import { AvitoAdsClient } from 'avito-ads';
 *
 * const client = new AvitoAdsClient({
 *   clientId: 'CLIENT_ID',
 *   clientSecret: 'CLIENT_SECRET',
 *   accountId: 123456789,
 * });
 * const balance = await client.account.getBalance();
 * ```
 */

export { AvitoAdsClient } from './client.js';
export { API_VERSION, SDK_VERSION, DEFAULT_USER_AGENT } from './version.js';
export {
  optionsFromEnv,
  type AvitoAdsClientOptions,
  type Environment,
  type FetchLike,
  type FetchResponseLike,
} from './config.js';

export { ContractBuilder } from './contract-builder.js';
export { CounterGoalCondition } from './counter-goal-condition.js';

// Перечисления и их типы.
export {
  LegalType,
  LegalRole,
  UserRole,
  ContractType,
  ContractSubject,
  ContractAction,
  ContractCounterpartyType,
  CampaignPaymentModel,
  CampaignType,
  CampaignStatus,
  GroupStatus,
  CreativeStatus,
  CampaignBudgetFrequency,
  BudgetFrequency,
  ConversionGoalType,
  FrequencyPeriod,
  GroupFormat,
  AudienceType,
  Paces,
  GroupPriceControl,
  ScheduleType,
  CampaignStrategy,
  GroupBiddingMode,
  GroupAutoBidMode,
  LandingTargetType,
  CounterStatus,
  CounterGoalTargetType,
  CounterGoalOccurrenceType,
  CounterGoalStatus,
  type OpenEnum,
} from './enums.js';

// Ошибки и type-guards.
export {
  AvitoAdsError,
  ConfigurationError,
  ValidationError,
  AvitoApiError,
  BadRequestError,
  AuthenticationError,
  AccessDeniedError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
  NetworkError,
  isRateLimitError,
  isNotFoundError,
  isConflictError,
  isServerError,
} from './errors.js';

// Фильтры.
export {
  AdvertisersFilter,
  ContractsFilter,
  CampaignsFilter,
  GroupsFilter,
  CreativesFilter,
  type DateRange,
} from './filters.js';

// Пагинация.
export {
  MAX_LIMIT,
  DEFAULT_LIMIT,
  type ListRequest,
  type PaginatedResult,
  type UncountedPaginatedResult,
  type FilterInput,
} from './pagination.js';

// Хранилище токена.
export { MemoryTokenStorage, type TokenStorage, type StoredToken } from './token.js';

// Параметры запросов.
export type { StatisticsOptions } from './resources/statistics.js';
export type { CounterListRequest, CounterGoalListRequest } from './resources/counters.js';

// Типы моделей.
export type {
  Account,
  Balance,
  Advertiser,
  Contract,
  Campaign,
  CampaignGoals,
  Landing,
  Group,
  GroupBidding,
  FrequencyRule,
  ActivitySchedule,
  Creative,
  KktuFieldValue,
  StatusReasons,
  EntityTree,
  CampaignTreeNode,
  GroupTreeNode,
  CreativeTreeNode,
  User,
  ChildAccount,
  CreatedContract,
  CreatedAdvertiser,
  CreatedAccount,
  CreatedChildAccount,
  StatsData,
  Conversions,
  ConversionData,
  CustomGoal,
  EntityStatistic,
  CampaignStatistic,
  GroupStatistic,
  CreativeStatistic,
  CampaignStatisticResult,
  AdvertiserInput,
  SandboxAccountInput,
  Counter,
  CounterGoal,
  CreateCounterInput,
  UpdateCounterInput,
  CreateCounterGoalInput,
  UpdateCounterGoalInput,
} from './types.js';
