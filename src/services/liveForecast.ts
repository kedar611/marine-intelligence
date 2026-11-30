export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
}

interface ModelReading {
  latitude: number;
  longitude: number;
  time: number;
  timezone: string;
}

interface WeatherReading extends ModelReading {
  airTemperature: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  hourlyWind: Map<number, number | null>;
}

interface MarineReading extends ModelReading {
  waveHeight: number | null;
  waveDirection: number | null;
  wavePeriod: number | null;
  seaTemperature: number | null;
  hourlyWaves: Map<number, number | null>;
}

export interface LiveForecast {
  weather: WeatherReading | null;
  marine: MarineReading | null;
  loadedAt: number;
}

type Values = Record<string, unknown>;
const finiteNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

function object(value: unknown): Values {
  return value && typeof value === 'object' ? value as Values : {};
}

function hourlySeries(hourly: Values, field: string) {
  const result = new Map<number, number | null>();
  const times = hourly.time;
  const readings = hourly[field];
  if (Array.isArray(times) && Array.isArray(readings)) {
    times.forEach((time, index) => {
      if (finiteNumber(time) !== null) result.set(time * 1000, finiteNumber(readings[index]));
    });
  }
  return result;
}

async function requestModel(
  endpoint: string,
  location: UserLocation,
  fields: Record<string, string>,
  signal: AbortSignal,
) {
  const params = new URLSearchParams({
    latitude: location.latitude.toFixed(3),
    longitude: location.longitude.toFixed(3),
    forecast_hours: '13',
    timeformat: 'unixtime',
    timezone: 'auto',
    ...fields,
  });
  const response = await fetch(`${endpoint}?${params}`, { signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`Forecast service returned ${response.status}`);

  const payload = object(await response.json());
  const current = object(payload.current);
  const latitude = finiteNumber(payload.latitude);
  const longitude = finiteNumber(payload.longitude);
  const time = finiteNumber(current.time);
  if (latitude === null || longitude === null || time === null) throw new Error('Forecast data is missing');

  const reading: ModelReading = {
    latitude,
    longitude,
    time: time * 1000,
    timezone: typeof payload.timezone === 'string' ? payload.timezone : 'UTC',
  };
  return { reading, current, hourly: object(payload.hourly) };
}

async function getWeather(location: UserLocation, signal: AbortSignal): Promise<WeatherReading | null> {
  const { reading, current, hourly } = await requestModel('https://api.open-meteo.com/v1/forecast', location, {
    current: 'temperature_2m,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'wind_speed_10m',
    cell_selection: 'nearest',
  }, signal);
  const airTemperature = finiteNumber(current.temperature_2m);
  const windSpeed = finiteNumber(current.wind_speed_10m);
  return airTemperature === null && windSpeed === null ? null : {
    ...reading,
    airTemperature,
    windSpeed,
    windDirection: finiteNumber(current.wind_direction_10m),
    windGusts: finiteNumber(current.wind_gusts_10m),
    hourlyWind: hourlySeries(hourly, 'wind_speed_10m'),
  };
}

async function getMarine(location: UserLocation, signal: AbortSignal): Promise<MarineReading | null> {
  const { reading, current, hourly } = await requestModel('https://marine-api.open-meteo.com/v1/marine', location, {
    current: 'wave_height,wave_direction,wave_period,sea_surface_temperature',
    hourly: 'wave_height',
    cell_selection: 'sea',
  }, signal);
  const waveHeight = finiteNumber(current.wave_height);
  const seaTemperature = finiteNumber(current.sea_surface_temperature);
  return waveHeight === null && seaTemperature === null ? null : {
    ...reading,
    waveHeight,
    waveDirection: finiteNumber(current.wave_direction),
    wavePeriod: finiteNumber(current.wave_period),
    seaTemperature,
    hourlyWaves: hourlySeries(hourly, 'wave_height'),
  };
}

export async function loadLiveForecast(location: UserLocation, signal: AbortSignal): Promise<LiveForecast> {
  const [weather, marine] = await Promise.allSettled([getWeather(location, signal), getMarine(location, signal)]);
  const result = {
    weather: weather.status === 'fulfilled' ? weather.value : null,
    marine: marine.status === 'fulfilled' ? marine.value : null,
    loadedAt: Date.now(),
  };
  if (!result.weather && !result.marine) throw new Error('Weather and marine forecasts are unavailable');
  return result;
}

export function distanceBetweenPoints(from: UserLocation, to: { latitude: number; longitude: number }): number {
  const radians = Math.PI / 180;
  const a = Math.sin((to.latitude - from.latitude) * radians / 2) ** 2
    + Math.cos(from.latitude * radians) * Math.cos(to.latitude * radians)
    * Math.sin((to.longitude - from.longitude) * radians / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, a)));
}
