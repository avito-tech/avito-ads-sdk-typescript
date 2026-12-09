/** Ресурс рекламодателей. */

import { iteratePages, type ListRequest, type PaginatedResult } from '../pagination.js';
import type { Advertiser, AdvertiserInput, CreatedAdvertiser } from '../types.js';
import { BaseResource } from './base.js';

export class AdvertiserResource extends BaseResource {
  /**
   * Создаёт рекламодателя (POST v1/account/{accountID}/create-advertiser).
   *
   * Форматы реквизитов: ИНН — 10 цифр (юрлицо) или 12 (ИП); КПП — 9 цифр,
   * обязателен для юрлица, для ИП можно не передавать; ОГРН — 13 цифр, ОГРНИП —
   * 15. Если рекламодатель и аккаунт — одно и то же лицо, договор не нужен;
   * иначе после создания рекламодателя создайте договор.
   *
   * Право ключа: `advertiser.write`.
   */
  async create(input: AdvertiserInput, signal?: AbortSignal): Promise<CreatedAdvertiser> {
    const response = await this.http.request<CreatedAdvertiser>(
      'POST',
      this.accountPath('create-advertiser'),
      input,
      signal,
    );
    return response.data;
  }

  /**
   * Список рекламодателей (POST v1/account/{accountID}/advertisers).
   *
   * Право ключа: `advertiser.read`.
   */
  list(req: ListRequest = {}, signal?: AbortSignal): Promise<PaginatedResult<Advertiser>> {
    return this.listResource<Advertiser>(
      this.accountPath('advertisers'),
      'advertisers',
      req,
      signal,
    );
  }

  /** Перебор всех рекламодателей по всем страницам. Право ключа: `advertiser.read`. */
  iterate(
    req: ListRequest = {},
    signal?: AbortSignal,
  ): AsyncGenerator<Advertiser, void, undefined> {
    return iteratePages<Advertiser>(req, (r) => this.list(r, signal));
  }
}
