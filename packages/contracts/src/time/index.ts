import type { DateTime } from 'luxon';

// Zona que define los dias y meses de publishedDate/publishedMonth en todos los servicios.
export const APPLICATION_ZONE = 'America/Lima';

// Medianoche (epoch millis) del dia de `time` en APPLICATION_ZONE, `daysAgo` dias antes.
export const startOfDay = (time: DateTime, daysAgo = 0) =>
  time
    .setZone(APPLICATION_ZONE)
    .minus({ days: daysAgo })
    .startOf('day')
    .toMillis();

// Mes de `time` en APPLICATION_ZONE como YYYYMM (ej. 202601).
export const yearMonthOf = (time: DateTime) => {
  const { year, month } = time.setZone(APPLICATION_ZONE);
  return year * 100 + month;
};
