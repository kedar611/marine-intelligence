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

type HourlySeries = [number, number | null][];
type ForecastResponse = {
  weather: (Omit<WeatherReading, 'hourlyWind'> & { hourlyWind: HourlySeries }) | null;
  marine: (Omit<MarineReading, 'hourlyWaves'> & { hourlyWaves: HourlySeries }) | null;
  loadedAt: number;
};

export async function loadLiveForecast(location: UserLocation, signal: AbortSignal): Promise<LiveForecast> {
  const params = new URLSearchParams({
    lat: location.latitude.toFixed(3),
    lon: location.longitude.toFixed(3),
  });
  const response = await fetch('/api/forecast?' + params, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error('Weather and marine forecasts are unavailable');
  const { weather, marine, loadedAt } = await response.json() as ForecastResponse;
  return {
    loadedAt,
    weather: weather && { ...weather, hourlyWind: new Map(weather.hourlyWind) },
    marine: marine && { ...marine, hourlyWaves: new Map(marine.hourlyWaves) },
  };
}

export function distanceBetweenPoints(from: UserLocation, to: { latitude: number; longitude: number }): number {
  const radians = Math.PI / 180;
  const a = Math.sin((to.latitude - from.latitude) * radians / 2) ** 2
    + Math.cos(from.latitude * radians) * Math.cos(to.latitude * radians)
    * Math.sin((to.longitude - from.longitude) * radians / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, a)));
}
