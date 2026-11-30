import type { LanguageCode } from '../types/marine';

type Value = string | number | boolean | null | undefined | readonly (number | string)[];
type Catalog = Record<string, string>;
export type Translate = (message: string, ...values: Value[]) => string;

const catalogs = import.meta.glob<Catalog>('./catalogs/*.json', { import: 'default' });
const pending = new Map<LanguageCode, Promise<Catalog>>();

export function loadCatalog(language: LanguageCode): Promise<Catalog> {
  const load = catalogs[`./catalogs/${language}.json`];
  if (language === 'en' || !load) return Promise.resolve({});
  let promise = pending.get(language);
  if (!promise) {
    promise = load().catch((error) => {
      pending.delete(language);
      throw error;
    });
    pending.set(language, promise);
  }
  return promise;
}

export function messageTranslator(language: LanguageCode, catalog: Catalog = {}): Translate {
  const numbers = new Intl.NumberFormat(`${language}-IN`, { maximumFractionDigits: 8, useGrouping: false });
  return (message, ...values) => (Object.prototype.hasOwnProperty.call(catalog, message) ? catalog[message] : message)
    .replace(/\{(\d+)\}/g, (placeholder, index: string) => {
      const value = values[Number(index)];
      return Number(index) >= values.length ? placeholder : typeof value === 'number' ? numbers.format(value) : String(value ?? '');
    });
}

export const english = messageTranslator('en');
