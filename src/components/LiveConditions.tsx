import { useEffect, useRef, useState } from 'react';
import { LocateFixed, RefreshCw } from 'lucide-react';
import { distanceBetweenPoints, loadLiveForecast, type LiveForecast, type UserLocation } from '../services/liveForecast';
import { LiveLocationMap } from './LiveLocationMap';

type LoadStage = 'locating' | 'loading' | null;

function timeLabel(time: number, timezone: string) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: timezone,
  }).format(time);
}

function valueLabel(value: number | null | undefined, unit: string, digits = 1) {
  return value == null ? '—' : `${Number(value.toFixed(digits))} ${unit}`;
}

function locate(): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation || !window.isSecureContext) {
      reject(new Error('Location is unavailable. Open the app in a browser over HTTPS.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
    }, (error) => {
      const message = error.code === 1
        ? 'Location access is blocked. Allow location for this site in your browser settings and try again.'
        : 'Your device could not find your location. Check that location services are on and try again.';
      reject(new Error(message));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}

const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900';
const action = 'inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold disabled:opacity-50';

export function LiveConditions({ isOffline }: { isOffline: boolean }) {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [forecast, setForecast] = useState<LiveForecast | null>(null);
  const [stage, setStage] = useState<LoadStage>(null);
  const [error, setError] = useState('');
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
  }, []);

  useEffect(() => {
    if (isOffline) {
      activeRequest.current?.abort();
      activeRequest.current = null;
      setStage(null);
      setError('');
    }
  }, [isOffline]);

  async function update(useDeviceLocation: boolean) {
    if (isOffline) return;
    activeRequest.current?.abort();
    const request = new AbortController();
    activeRequest.current = request;
    setError('');
    let timeout = 0;
    try {
      let point = location;
      if (useDeviceLocation) {
        setStage('locating');
        point = await locate();
        if (activeRequest.current !== request) return;
        setLocation(point);
        setForecast(null);
      }
      if (!point) return;

      setStage('loading');
      timeout = window.setTimeout(() => request.abort(), 12000);
      const data = await loadLiveForecast(point, request.signal);
      if (activeRequest.current === request) setForecast(data);
    } catch (cause) {
      if (activeRequest.current !== request) return;
      setError(useDeviceLocation && !timeout && cause instanceof Error
        ? cause.message
        : 'The forecast service is unavailable right now. Try refreshing in a moment.');
    } finally {
      window.clearTimeout(timeout);
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setStage(null);
      }
    }
  }

  function clearLocation() {
    activeRequest.current?.abort();
    activeRequest.current = null;
    setLocation(null);
    setForecast(null);
    setStage(null);
    setError('');
  }

  const weather = forecast?.weather;
  const marine = forecast?.marine;
  const marineDistance = location && marine ? distanceBetweenPoints(location, marine) : null;
  const timezone = weather?.timezone ?? marine?.timezone ?? 'UTC';
  const hours = [...new Set([...(weather?.hourlyWind.keys() ?? []), ...(marine?.hourlyWaves.keys() ?? [])])]
    .filter((hour) => hour >= (forecast?.loadedAt ?? Date.now()))
    .sort((a, b) => a - b)
    .slice(0, 12);
  const isBusy = stage !== null;

  return (
    <section aria-labelledby="live-conditions-title" className="space-y-4">
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 id="live-conditions-title" className="text-xl font-extrabold">Live marine conditions</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              See the latest wind and wave forecasts for your location.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={isBusy || isOffline} onClick={() => void update(true)}
              className={`${action} bg-sky-700 text-white hover:bg-sky-800`}>
              <LocateFixed className="h-4 w-4" />
              {location ? 'Update location' : 'Use my location'}
            </button>
            {location && (
              <>
                <button type="button" disabled={isBusy || isOffline} onClick={() => void update(false)}
                  className={`${action} border border-slate-300 dark:border-slate-700`}>
                  <RefreshCw className="h-4 w-4" />
                  Refresh forecast
                </button>
                <button type="button" onClick={clearLocation} className={`${action} text-slate-600 dark:text-slate-300`}>
                  Clear location
                </button>
              </>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
          Your browser asks for permission. Approximate coordinates go to Open-Meteo for forecasts. The map draws a bundled coastline without sending your location to a map provider. Your location stays in this view until you leave it or clear it.
        </p>
        {stage && <p className="mt-3 text-sm" role="status">{stage === 'locating' ? 'Finding your location…' : 'Loading forecasts…'}</p>}
        {error && <p className="mt-3 text-sm text-amber-900 dark:text-amber-300" role="alert">{error}</p>}
        {isOffline && (
          <p className="mt-3 text-sm text-amber-900 dark:text-amber-300" role="status">
            {forecast ? 'Offline. Showing the last forecast loaded in this view.' : 'Connect to the internet to load live forecasts.'}
          </p>
        )}
      </div>

      {location && (
        <div className={card}>
          <LiveLocationMap location={location} marinePoint={marine ?? null} />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}° · Location accuracy about {Math.round(location.accuracy)} m
          </p>
        </div>
      )}

      {forecast && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <div className={card}>
              <h2 className="font-bold">Wind and air temperature</h2>
              {weather ? (
                <>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Model estimate · {timeLabel(weather.time, weather.timezone)}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><dt>Wind</dt><dd className="font-bold">{valueLabel(weather.windSpeed, 'km/h')}</dd></div>
                    <div><dt>Gusts</dt><dd className="font-bold">{valueLabel(weather.windGusts, 'km/h')}</dd></div>
                    <div><dt>Wind from</dt><dd className="font-bold">{valueLabel(weather.windDirection, '°', 0)}</dd></div>
                    <div><dt>Air temperature</dt><dd className="font-bold">{valueLabel(weather.airTemperature, '°C')}</dd></div>
                  </dl>
                </>
              ) : <p className="mt-2 text-sm">Wind and air estimates are unavailable.</p>}
            </div>
            <div className={card}>
              <h2 className="font-bold">Waves and sea temperature</h2>
              {marine ? (
                <>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Model estimate · {timeLabel(marine.time, marine.timezone)} · Sea grid point {valueLabel(marineDistance, 'km')} away
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div><dt>Wave height</dt><dd className="font-bold">{valueLabel(marine.waveHeight, 'm', 2)}</dd></div>
                    <div><dt>Wave period</dt><dd className="font-bold">{valueLabel(marine.wavePeriod, 's')}</dd></div>
                    <div><dt>Wave from</dt><dd className="font-bold">{valueLabel(marine.waveDirection, '°', 0)}</dd></div>
                    <div><dt>Sea temperature</dt><dd className="font-bold">{valueLabel(marine.seaTemperature, '°C')}</dd></div>
                  </dl>
                </>
              ) : <p className="mt-2 text-sm">Marine estimates are unavailable for this location. Try again from a coastal or offshore location.</p>}
            </div>
          </div>
          {hours.length > 0 && (
            <div className={card}>
              <h2 className="font-bold">Hourly forecast</h2>
              <div className="overflow-x-auto">
                <table className="mt-2 w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-700">
                    <tr><th scope="col" className="py-2">Time</th><th scope="col">Wind</th><th scope="col">Waves</th></tr>
                  </thead>
                  <tbody>
                    {hours.map((hour) => (
                      <tr className="border-b border-slate-100 last:border-0 dark:border-slate-800" key={hour}>
                        <th scope="row" className="py-2 pr-2 text-xs font-medium sm:text-sm">{timeLabel(hour, timezone)}</th>
                        <td className="pr-2 whitespace-nowrap">{valueLabel(weather?.hourlyWind.get(hour), 'km/h')}</td>
                        <td className="whitespace-nowrap">{valueLabel(marine?.hourlyWaves.get(hour), 'm', 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Retrieved {timeLabel(forecast.loadedAt, timezone)} from <a className="underline" href="https://open-meteo.com/">Open-Meteo</a>. Check
            {' '}<a className="underline" href="https://incois.gov.in/">INCOIS</a> or your local maritime authority for official marine advisories.
          </p>
        </>
      )}
    </section>
  );
}
