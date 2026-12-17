export const WEEK_GRID_START_HOUR = 0;
export const WEEK_GRID_INITIAL_HOUR = 8;
export const WEEK_GRID_END_HOUR = 23;
export const SLOT_HEIGHT_PX = 64;
export const MAX_VISIBLE_ATTENDEES = 4;
export const MONTH_NAMES_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

/** Russian short weekday names starting from Monday. */
export const WEEKDAY_SHORT_NAMES = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

export const AGENDA_DATE_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
