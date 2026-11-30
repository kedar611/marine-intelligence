import type { StormBulletin } from './stormBulletins';
import type { LiveForecast } from './liveForecast';

export function reading(value: number | null | undefined, unit: string, digits = 1) {
  return value == null ? '—' : `${Number(value.toFixed(digits))} ${unit}`;
}

export function reviewForecast(forecast: LiveForecast | null, bulletins: StormBulletin[] | null, area: string) {
  const wind = forecast?.weather?.windSpeed;
  const gusts = forecast?.weather?.windGusts;
  const waves = forecast?.marine?.waveHeight;
  const coverage = wind != null && waves != null;
  const attention = (waves != null && waves >= 2.5) || (wind != null && wind >= 30) || (gusts != null && gusts >= 40);
  const summary = !forecast ? 'Waiting for forecast data.'
    : attention ? 'The model shows elevated wind or waves. Check official local warnings.'
    : !coverage ? 'Some wind or wave estimates are missing. Check another official source before planning a trip.'
    : 'Wind and wave estimates are available. Check official local warnings and conditions before leaving.';
  const storm = bulletins == null ? 'The storm feed has not returned a recent check.'
    : bulletins.length ? `Latest bulletin for India: ${bulletins[0].title} Check the stated area and validity before applying it locally.`
    : 'NDMA Sachet returned no storm bulletins from the last 24 hours. Check official local warnings before leaving.';
  return {
    attention,
    summary,
    storm,
    conditions: forecast
      ? `${area}: Wind ${reading(wind, 'km/h')}, gusts ${reading(gusts, 'km/h')}, wave height ${reading(waves, 'm', 2)}. ${summary}`
      : summary,
    checks: [
      { title: 'Weather model', detail: forecast?.weather ? `Wind ${reading(wind, 'km/h')} and gusts ${reading(gusts, 'km/h')} from Open-Meteo.` : 'Weather model data unavailable.' },
      { title: 'Ocean model', detail: forecast?.marine ? `Wave height ${reading(waves, 'm', 2)} and wave period ${reading(forecast.marine.wavePeriod, 's')} at the nearest ocean model point.` : 'Ocean model data unavailable.' },
      { title: 'Official bulletins', detail: storm },
      { title: 'Condition check', detail: `${summary} The app flags waves of 2.5 m or more, sustained wind of 30 km/h or more, or gusts of 40 km/h or more as a prompt to review local advisories.` },
    ],
  };
}

export type ForecastReview = ReturnType<typeof reviewForecast>;
