const MODELS = {
  weather: {
    url: 'https://api.open-meteo.com/v1/forecast',
    selection: 'nearest',
    current: { airTemperature: 'temperature_2m', windSpeed: 'wind_speed_10m', windDirection: 'wind_direction_10m', windGusts: 'wind_gusts_10m' },
    hourly: 'wind_speed_10m',
    series: 'hourlyWind',
  },
  marine: {
    url: 'https://marine-api.open-meteo.com/v1/marine',
    selection: 'sea',
    current: { waveHeight: 'wave_height', waveDirection: 'wave_direction', wavePeriod: 'wave_period', seaTemperature: 'sea_surface_temperature' },
    hourly: 'wave_height',
    series: 'hourlyWaves',
  },
};

const number = (value) => Number.isFinite(value) ? value : null;

async function readModel(model, latitude, longitude) {
  const params = new URLSearchParams({
    latitude, longitude, cell_selection: model.selection, current: Object.values(model.current).join(','),
    hourly: model.hourly, forecast_hours: '13', timeformat: 'unixtime', timezone: 'auto',
  });
  const response = await fetch(`${model.url}?${params}`, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw new Error('Open-Meteo unavailable');
  const data = await response.json();
  const coordinates = [data?.latitude, data?.longitude, data?.current?.time];
  if (!coordinates.every(Number.isFinite)) return null;
  const current = Object.fromEntries(Object.entries(model.current).map(([key, field]) => [key, number(data.current[field])]));
  if (Object.values(current).every((value) => value === null)) return null;
  const times = data.hourly?.time;
  const values = data.hourly?.[model.hourly];
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    time: data.current.time * 1000,
    timezone: typeof data.timezone === 'string' ? data.timezone : 'UTC',
    ...current,
    [model.series]: Array.isArray(times) && Array.isArray(values)
      ? times.slice(0, 24).flatMap((time, index) => Number.isFinite(time) ? [[time * 1000, number(values[index])]] : [])
      : [],
  };
}

function send(res, status, body, cache = 'private, no-store') {
  res.statusCode = status;
  res.setHeader('Cache-Control', cache);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function coordinate(params, key, limit) {
  const value = params.get(key);
  if (!value || !/^-?\d{1,3}(\.\d{1,3})?$/.test(value) || Math.abs(Number(value)) > limit) return null;
  return Number(value).toFixed(3);
}

export default async function forecast(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }
  const params = new URL(req.url, 'http://localhost').searchParams;
  const latitude = coordinate(params, 'lat', 90);
  const longitude = coordinate(params, 'lon', 180);
  if (latitude === null || longitude === null) return send(res, 400, { error: 'Valid coordinates are required.' });
  const [weather, marine] = await Promise.all([
    readModel(MODELS.weather, latitude, longitude).catch(() => null),
    readModel(MODELS.marine, latitude, longitude).catch(() => null),
  ]);
  if (!weather && !marine) return send(res, 502, { error: 'Weather and marine forecasts are unavailable.' });
  const publicMumbai = latitude === '18.560' && longitude === '72.760';
  return send(res, 200, { weather, marine, loadedAt: Date.now() },
    publicMumbai && weather && marine ? 'public, max-age=60, s-maxage=300' : 'private, no-store');
}
