export class DateUtils {
  public static tryParseFlexibleDate(value: string): Date | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }

    const direct = Date.parse(trimmed);
    if (!Number.isNaN(direct)) {
      return new Date(direct);
    }

    // Normalize SQL-like datetime: 1996-08-01 00:00:00.000 -> 1996-08-01T00:00:00.000
    const sqlDateTime = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)$/);
    if (sqlDateTime) {
      const normalized = `${sqlDateTime[1]}T${sqlDateTime[2]}`;
      const parsed = Date.parse(normalized);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed);
      }
    }

    // Normalize date-only form to local midnight if needed
    const dateOnly = trimmed.match(/^\d{4}-\d{2}-\d{2}$/);
    if (dateOnly) {
      const parsed = Date.parse(`${trimmed}T00:00:00`);
      if (!Number.isNaN(parsed)) {
        return new Date(parsed);
      }
    }

    return undefined;
  }

  public static hasTimeComponent(value: string): boolean {
    return /(?:t|\s)\d{1,2}:\d{2}/i.test(value);
  }

  public static isLikelyDateString(value: string): boolean {
    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }

    // Guard against pure numbers being treated as dates
    if (/^\d+$/.test(trimmed)) {
      return false;
    }

    return /^\d{4}-\d{2}-\d{2}/.test(trimmed) || /\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(trimmed);
  }
}
