import { english, type Translate } from '../i18n/messages';
import type { StormBulletin } from './stormBulletins';
import type { LiveForecast } from './liveForecast';

const UNITS: Record<string, string> = {
  'km/h': 'kilometer-per-hour',
  km: 'kilometer',
  m: 'meter',
  s: 'second',
  '°C': 'celsius',
};

export function reading(value: number | null | undefined, unit: string, digits = 1, locale = "en-IN") {
  if (value == null) return '—';
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
    style: 'unit',
    unit: UNITS[unit] ?? unit,
    unitDisplay: 'short',
  });
  return number.format(value);
}

export function reviewForecast(forecast: LiveForecast | null, bulletins: StormBulletin[] | null, area: string, tr: Translate = english, locale = "en-IN") {
  const wind = forecast?.weather?.windSpeed;
  const gusts = forecast?.weather?.windGusts;
  const waves = forecast?.marine?.waveHeight;
  const coverage = wind != null && waves != null;
  const attention = (waves != null && waves >= 2.5) || (wind != null && wind >= 30) || (gusts != null && gusts >= 40);
  const summary = !forecast ? tr("Waiting for forecast data.")
    : attention ? tr("The model shows elevated wind or waves. Check official local warnings.")
    : !coverage ? tr("Some wind or wave estimates are missing. Check another official source before planning a trip.")
    : tr("Wind and wave estimates are available. Check official local warnings and conditions before leaving.");
  const storm = bulletins == null ? tr("The storm feed has not returned a recent check.")
    : bulletins.length ? tr("Latest bulletin for India: {0} Check the stated area and validity before applying it locally.", bulletins[0].title)
    : tr("NDMA Sachet returned no storm bulletins from the last 24 hours. Check official local warnings before leaving.");
  return {
    attention,
    summary,
    storm,
    conditions: forecast
      ? tr("{0}: Wind {1}, gusts {2}, wave height {3}. {4}", area, reading(wind, 'km/h', 1, locale), reading(gusts, 'km/h', 1, locale), reading(waves, 'm', 2, locale), summary)
      : summary,
    checks: [
      { title: tr("Weather model"), detail: forecast?.weather ? tr("Wind {0} and gusts {1} from Open-Meteo.", reading(wind, 'km/h', 1, locale), reading(gusts, 'km/h', 1, locale)) : tr("Weather model data unavailable.") },
      { title: tr("Ocean model"), detail: forecast?.marine ? tr("Wave height {0} and wave period {1} at the nearest ocean model point.", reading(waves, 'm', 2, locale), reading(forecast.marine.wavePeriod, 's', 1, locale)) : tr("Ocean model data unavailable.") },
      { title: tr("Official bulletins"), detail: storm },
      { title: tr("Condition check"), detail: tr("{0} The app flags waves of 2.5 m or more, sustained wind of 30 km/h or more, or gusts of 40 km/h or more as a prompt to review local advisories.", summary) },
    ],
  };
}

export type ForecastReview = ReturnType<typeof reviewForecast>;
