const PREFIX = 'sagarmitra:';

export function readLocal<T>(key: string, fallback: T, validate: (value: unknown) => value is T): T {
  try {
    const stored = localStorage.getItem(PREFIX + key);
    const value: unknown = stored === null ? null : JSON.parse(stored);
    return validate(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function demoTimestamp() {
  return new Date().toISOString();
}

export function formatRecordedTime(value: string, locale: string) {
  const parsed = Date.parse(value.replace(/ IST$/, ' GMT+0530'));
  if (!Number.isFinite(parsed)) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(parsed) + ' IST';
}
