/** Ресурс аккаунта: реквизиты, баланс, дерево сущностей, создание тестового аккаунта. */

import { ValidationError } from '../errors.js';
import type {
  Account,
  Balance,
  CampaignTreeNode,
  CreatedAccount,
  CreativeTreeNode,
  EntityTree,
  GroupTreeNode,
  SandboxAccountInput,
} from '../types.js';
import { BaseResource } from './base.js';

export class AccountResource extends BaseResource {
  /**
   * Реквизиты текущего аккаунта (GET v1/account/{accountID}).
   *
   * Право ключа: `public` — есть у любого действующего ключа аккаунта.
   */
  async get(signal?: AbortSignal): Promise<Account> {
    const response = await this.http.request<{ account?: Account } & Account>(
      'GET',
      this.accountPath(),
      undefined,
      signal,
    );
    // Ответ может приходить как {"account": {...}} либо плоским объектом.
    return response.data.account ?? response.data;
  }

  /**
   * Баланс текущего аккаунта (GET v1/account/{accountID}/balance).
   *
   * `balance` и `bonusBalance` — целые рубли без копеек; точная сумма — в
   * `balanceKopeks` и `bonusBalanceKopeks`.
   *
   * Право ключа: `billing.read`.
   */
  async getBalance(signal?: AbortSignal): Promise<Balance> {
    const response = await this.http.request<Balance>(
      'GET',
      this.accountPath('balance'),
      undefined,
      signal,
    );
    return response.data;
  }

  /**
   * Дерево кампаний, групп и креативов аккаунта: у каждого узла ID и название.
   *
   * GET v1/account/{accountID}/entity-tree
   *
   * Без `campaignIds` (или с пустым списком) возвращает дерево всех кампаний
   * аккаунта — параметр `campaignIDs` в запрос не передаётся. С ID — только
   * перечисленные кампании (параметр повторяется для каждого ID). Чужие и
   * несуществующие ID API молча пропускает; порядок кампаний в ответе может не
   * совпадать с порядком в запросе. Список ID передаётся в URL: используйте до
   * ~1000 ID за вызов, для всего аккаунта — вызов без ID. Стоимость — 1 API-балл.
   *
   * Право ключа: `public` — есть у любого действующего ключа аккаунта.
   */
  async getEntityTree(campaignIds?: readonly number[], signal?: AbortSignal): Promise<EntityTree> {
    const response = await this.http.request<{ campaigns?: RawCampaignNode[] | null }>(
      'GET',
      this.accountPath('entity-tree'),
      undefined,
      signal,
      { campaignIDs: campaignIds },
    );
    return { campaigns: normalizeTree(response.data.campaigns) };
  }

  /**
   * Создаёт тестовый аккаунт (только в песочнице).
   *
   * POST v1/account/{accountID}
   *
   * Ответ `207 Multi-Status` (аккаунт создан, тестовые данные подготовлены не
   * полностью) — тоже успех: причины перечислены в `warnings`. Тестовые
   * кампании, группы и креативы создаются асинхронно: успешный ответ не
   * гарантирует, что они уже есть, — они могут появиться позже или не
   * создаться при ошибке.
   *
   * Права ключа не проверяются (нужен OAuth-токен песочницы).
   */
  async createSandboxAccount(
    input: SandboxAccountInput,
    signal?: AbortSignal,
  ): Promise<CreatedAccount> {
    if (!input.contact || Object.keys(input.contact).length === 0) {
      throw new ValidationError('Для создания аккаунта необходимо передать contact.');
    }
    if (!input.legalType) {
      throw new ValidationError('Для создания аккаунта необходимо передать legalType.');
    }
    const response = await this.http.request<CreatedAccount>(
      'POST',
      this.accountPath(),
      input,
      signal,
    );
    // До 2026-06-06 поля warnings в ответе не было: приводим к пустому массиву.
    const warnings = Array.isArray(response.data.warnings) ? response.data.warnings : [];
    return { ...response.data, warnings };
  }
}

/** Узлы дерева в ответе API: `groups` и `creatives` могут отсутствовать. */
type RawGroupNode = Omit<GroupTreeNode, 'creatives'> & { creatives?: CreativeTreeNode[] | null };
type RawCampaignNode = Omit<CampaignTreeNode, 'groups'> & { groups?: RawGroupNode[] | null };

/** Приводит отсутствующие `groups` и `creatives` к пустым спискам. */
function normalizeTree(campaigns: RawCampaignNode[] | null | undefined): CampaignTreeNode[] {
  return (campaigns ?? []).map((campaign) => ({
    ...campaign,
    groups: (campaign.groups ?? []).map((group) => ({
      ...group,
      creatives: group.creatives ?? [],
    })),
  }));
}
