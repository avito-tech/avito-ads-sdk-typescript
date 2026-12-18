/**
 * Конструктор тела запроса для создания договора.
 *
 * Инкапсулирует правила обязательности полей по типу договора и проверяет их в
 * {@link ContractBuilder.build} до отправки, чтобы вместо ответа 400 вернуть
 * понятную ошибку валидации.
 *
 * Правила по типу (таблица «Что обязательно по типу» документации API):
 *
 * | Тип            | Обязательно             | Нельзя                              |
 * | -------------- | ----------------------- | ----------------------------------- |
 * | `service`      | subject, date           | cid                                 |
 * | `intermediary` | subject, object, date   | cid                                 |
 * | `external`     | cid                     | parentId, number, subject, object   |
 *
 * `number` (номер договора или доп. соглашения) необязателен для `service` и
 * `intermediary`; для `external` не передаётся.
 *
 * Поле `intermediary` (данные исполнителя) обязательно, если не задан parentId,
 * и недопустимо, если parentId задан (доп. соглашение).
 *
 * Флаги `isReportingRequired` и `isFundsAllocationToPrincipal` необязательны для
 * всех типов: если флаг не задан, он не попадает в тело запроса и API
 * подставляет `false`; заданный явно уходит как есть.
 */

import {
  assertEnum,
  ContractType,
  validContractActions,
  validContractSubjects,
  validContractTypes,
  validCounterpartyTypes,
} from './enums.js';
import { ValidationError } from './errors.js';

/** Обязательные и запрещённые поля по типу договора. */
const TYPE_RULES: Record<ContractType, { required: string[]; forbidden: string[] }> = {
  [ContractType.Service]: { required: ['subject', 'date'], forbidden: ['cid'] },
  [ContractType.Intermediary]: { required: ['subject', 'object', 'date'], forbidden: ['cid'] },
  [ContractType.External]: {
    required: ['cid'],
    forbidden: ['parentId', 'number', 'subject', 'object'],
  },
};

export class ContractBuilder {
  private data: Record<string, unknown> = {};

  /** Создаёт пустой конструктор. */
  static create(): ContractBuilder {
    return new ContractBuilder();
  }

  /** Конструктор договора на оказание услуг. */
  static service(): ContractBuilder {
    return new ContractBuilder().type(ContractType.Service);
  }

  /** Конструктор посреднического договора. */
  static intermediaryContract(): ContractBuilder {
    return new ContractBuilder().type(ContractType.Intermediary);
  }

  /** Конструктор внешнего договора. */
  static external(cid: string): ContractBuilder {
    return new ContractBuilder().type(ContractType.External).cid(cid);
  }

  advertiser(advertiserId: number): this {
    this.data.advertiserId = advertiserId;
    return this;
  }

  type(value: string): this {
    this.data.type = assertEnum(value, validContractTypes, 'ContractType');
    return this;
  }

  counterpartyType(value: string): this {
    this.data.description = assertEnum(value, validCounterpartyTypes, 'ContractCounterpartyType');
    return this;
  }

  /** Предмет договора. Обязателен для `service` и `intermediary`; для `external` не передаётся. */
  subject(value: string): this {
    this.data.subject = assertEnum(value, validContractSubjects, 'ContractSubject');
    return this;
  }

  /** Действие по договору. Обязательно для `intermediary`; для `external` не передаётся. */
  object(value: string): this {
    this.data.object = assertEnum(value, validContractActions, 'ContractAction');
    return this;
  }

  /** CID внешнего договора. Обязателен для `external`; для `service` и `intermediary` не передаётся. */
  cid(cid: string): this {
    this.data.cid = cid;
    return this;
  }

  /** Дата в формате YYYY-MM-DD. Обязательна для `service` и `intermediary`. */
  date(date: string): this {
    this.data.date = date;
    return this;
  }

  /**
   * Номер договора или доп. соглашения. Необязателен для `service` и
   * `intermediary`; для `external` не передаётся — {@link ContractBuilder.build}
   * вернёт ошибку.
   */
  number(number: string): this {
    this.data.number = number;
    return this;
  }

  /**
   * На исполнителе лежит обязанность отчитываться по креативам
   * (`isReportingRequired`). Необязателен: не задан — API подставит `false`.
   */
  reportingRequired(value: boolean): this {
    this.data.isReportingRequired = value;
    return this;
  }

  /**
   * Денежные средства на размещение рекламы идут в сторону принципала
   * (`isFundsAllocationToPrincipal`). Необязателен: не задан — API подставит `false`.
   */
  fundsAllocationToPrincipal(value: boolean): this {
    this.data.isFundsAllocationToPrincipal = value;
    return this;
  }

  /** ID родительского договора — для доп. соглашения. Для `external` не передаётся. */
  parentId(parentId: number): this {
    this.data.parentId = parentId;
    return this;
  }

  /** Данные исполнителя (посредника). */
  intermediary(data: Record<string, unknown>): this {
    this.data.intermediary = data;
    return this;
  }

  /**
   * Проверяет правила по типу договора и возвращает тело запроса.
   *
   * @throws {@link ValidationError} при нарушении правил.
   */
  build(): Record<string, unknown> {
    this.require('advertiserId', 'Не задан advertiserId.');
    this.require('type', 'Не задан type договора.');
    this.require('description', 'Не задан тип контрагента (counterpartyType).');

    const contractType = this.data.type as string;
    const hasParent = 'parentId' in this.data;

    const rule = TYPE_RULES[contractType as ContractType];
    if (rule) {
      for (const key of rule.required) {
        this.require(
          key,
          `Для договора типа ${contractType} обязательно: ${rule.required.join(', ')}; не задан ${key}.`,
        );
      }
      for (const key of rule.forbidden) {
        if (key in this.data) {
          throw new ValidationError(
            `Для договора типа ${contractType} нельзя передавать: ${rule.forbidden.join(', ')}; передан ${key}.`,
          );
        }
      }
    }

    const hasIntermediary = 'intermediary' in this.data;
    if (hasParent && hasIntermediary) {
      throw new ValidationError(
        'Для доп. соглашения (задан parentId) нельзя передавать intermediary.',
      );
    }
    if (!hasParent && !hasIntermediary) {
      throw new ValidationError(
        'Не задан parentId — необходимо передать данные исполнителя (intermediary).',
      );
    }

    return { ...this.data };
  }

  private require(key: string, message: string): void {
    if (!(key in this.data)) {
      throw new ValidationError(message);
    }
  }
}
