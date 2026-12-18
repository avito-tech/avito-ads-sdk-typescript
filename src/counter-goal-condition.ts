/**
 * Условие срабатывания цели счётчика: тип модели и конструкторы условия для
 * создания цели ({@link CounterGoalCondition.pageView},
 * {@link CounterGoalCondition.jsEvent}, {@link CounterGoalCondition.visit}).
 */

import { CounterGoalOccurrenceType, type OpenEnum } from './enums.js';

/**
 * Условие срабатывания цели счётчика (`occurrenceCondition`).
 *
 * В ответе API заполнено поле, нужное для типа события: `watchPageUrl` — для
 * просмотра страницы, `goalName` — для JS-события, `ecomEventName` — для
 * события электронной торговли; у визита дополнительных полей нет.
 * Отсутствие поля или `null` — значения нет (в отличие от пустой строки).
 *
 * Для создания цели используйте конструкторы условия:
 *
 * ```ts
 * CounterGoalCondition.pageView('https://example.com/thanks*'); // просмотр страницы
 * CounterGoalCondition.jsEvent('order_sent'); // JS-событие
 * CounterGoalCondition.visit(); // визит
 * ```
 */
export interface CounterGoalCondition {
  /**
   * Тип события: `pageView`, `jsGoal`, `visit` или `ecom` (см.
   * {@link CounterGoalOccurrenceType}). В ответе API — строка: возможны и другие
   * значения.
   */
  occurrenceType?: OpenEnum<CounterGoalOccurrenceType> | null;
  /** Маска URL страницы — для просмотра страницы (`pageView`). */
  watchPageUrl?: string | null;
  /** Имя JS-события — для `jsGoal`. */
  goalName?: string | null;
  /** Тип события электронной торговли — для `ecom` (только в ответе). */
  ecomEventName?: string | null;
}

/**
 * Конструкторы условия срабатывания для создания цели счётчика. SDK отправляет
 * канонические значения `occurrenceType`: `pageView`, `jsGoal`, `visit`.
 * Длину маски URL и имени события SDK не проверяет — проверяет API.
 */
export const CounterGoalCondition = {
  /**
   * Просмотр страницы: цель срабатывает на страницах, подходящих под маску URL.
   *
   * @param watchPageUrl маска URL, от 1 до 3000 символов без учёта пробелов по краям.
   */
  pageView(watchPageUrl: string): CounterGoalCondition {
    return { occurrenceType: CounterGoalOccurrenceType.PageView, watchPageUrl };
  },

  /**
   * JS-событие: цель срабатывает, когда код сайта отправляет событие с этим
   * именем.
   *
   * @param goalName имя JS-события, от 1 до 100 символов без учёта пробелов по краям.
   */
  jsEvent(goalName: string): CounterGoalCondition {
    return { occurrenceType: CounterGoalOccurrenceType.JsGoal, goalName };
  },

  /**
   * Визит на сайт. Цель «Визит» уже создаётся вместе со счётчиком.
   */
  visit(): CounterGoalCondition {
    return { occurrenceType: CounterGoalOccurrenceType.Visit };
  },
};
