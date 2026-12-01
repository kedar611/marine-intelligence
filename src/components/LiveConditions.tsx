import { useLocale } from '../i18n/LocaleProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Compass, Grid2X2, Info, LocateFixed, PhoneCall, RefreshCw, Thermometer, ThermometerSun, Volume2, VolumeX, Waves, Wind } from 'lucide-react';
import { distanceBetweenPoints, loadLiveForecast, type LiveForecast, type UserLocation } from '../services/liveForecast';
import { LiveLocationMap } from './LiveLocationMap';
import { useOnlineRefresh } from '../services/useOnlineRefresh';
import { AdvisoryPlayback, AUDIO_ERROR } from '../services/voiceService';
import { reading, reviewForecast } from '../services/forecastAgent';
import type { LanguageCode } from '../types/marine';
import { ForecastAssistant, ForecastReasoning } from './ForecastAssistant';
import { StormBulletins, type StormFeed } from './StormBulletins';
import { EmergencyModal } from './EmergencyModal';

const FORECAST_INTERVAL = 6 * 60 * 60 * 1000;
const MUMBAI_COAST = { latitude: 18.56, longitude: 72.76, accuracy: 0 } satisfies UserLocation;

function formatForecastTime(time: number, timezone: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short', timeZone: timezone,
  }).format(time);
}

function locate(maximumAge = 60000): Promise<UserLocation> {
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
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge });
  });
}

const card = 'min-w-0 break-words rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-4';
const action = 'touch-target inline-flex min-h-9 max-w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold disabled:opacity-50 sm:gap-2 sm:px-3.5 sm:text-sm';

export function LiveConditions({ isOffline, language, stormFeed, compact = false, onOpenGridMap }: {
  isOffline: boolean;
  language: LanguageCode;
  stormFeed: StormFeed;
  compact?: boolean;
  onOpenGridMap: () => void;
}) {
  const { tr, locale } = useLocale();
  const timeLabel = (time: number, timezone: string) => formatForecastTime(time, timezone, locale);
  const measure = (value: number | null | undefined, unit: string, digits = 1) => reading(value, unit, digits, locale);
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [forecast, setForecast] = useState<LiveForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [forecastError, setForecastError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');
  const activeRequest = useRef<AbortController | null>(null);
  const locationRequest = useRef<object | null>(null);
  const point = location ?? MUMBAI_COAST;

  useEffect(() => {
    setPlaying(false);
    setAudioError('');
    return () => AdvisoryPlayback.stop();
  }, [language, forecast]);

  useEffect(() => () => {
    locationRequest.current = null;
  }, []);

  useEffect(() => {
    if (isOffline) {
      locationRequest.current = null;
      setLocating(false);
      setLoading(false);
    }
    return () => {
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [isOffline, point]);

  const refresh = useCallback(async () => {
    if (isOffline || activeRequest.current) return;
    const request = new AbortController();
    activeRequest.current = request;
    setForecastError('');
    setLoading(true);
    const timeout = window.setTimeout(() => request.abort(), 12000);
    try {
      const data = await loadLiveForecast(point, request.signal);
      if (activeRequest.current === request) setForecast(data);
    } catch {
      if (activeRequest.current === request) setForecastError("The forecast service is unavailable right now. Try refreshing in a moment.");
    } finally {
      window.clearTimeout(timeout);
      if (activeRequest.current === request) {
        activeRequest.current = null;
        setLoading(false);
      }
    }
  }, [isOffline, point]);
  useOnlineRefresh(!isOffline, FORECAST_INTERVAL, refresh);

  async function updateLocation() {
    const request = {};
    locationRequest.current = request;
    setLocating(true);
    setLocationError('');
    try {
      const next = await locate();
      if (locationRequest.current !== request) return;
      setForecast(null);
      setLocation(next);
    } catch (cause) {
      if (locationRequest.current === request && cause instanceof Error) setLocationError(cause.message);
    } finally {
      if (locationRequest.current === request) {
        setLocating(false);
        locationRequest.current = null;
      }
    }
  }

  function clearLocation() {
    locationRequest.current = null;
    setLocating(false);
    setLocation(null);
    setForecast(null);
    setLocationError('');
  }

  const weather = forecast?.weather;
  const marine = forecast?.marine;
  const marineDistance = marine ? distanceBetweenPoints(point, marine) : null;
  const timezone = weather?.timezone ?? marine?.timezone ?? 'Asia/Kolkata';
  const hours = [...new Set([...(weather?.hourlyWind.keys() ?? []), ...(marine?.hourlyWaves.keys() ?? [])])]
    .filter((hour) => hour >= (forecast?.loadedAt ?? Date.now()))
    .sort((a, b) => a - b)
    .slice(0, 12);
  const area = location ? tr("Your location") : tr("Mumbai coast");
  const live = Boolean(forecast && !isOffline && !forecastError);
  const review = reviewForecast(forecast, stormFeed.data?.entries ?? null, area, tr, locale);
  const recentRouteForecast = forecast && live && Date.now() - forecast.loadedAt < FORECAST_INTERVAL &&
    weather?.windSpeed != null && marine?.waveHeight != null &&
    Math.abs(Date.now() - weather.time) < FORECAST_INTERVAL && Math.abs(Date.now() - marine.time) < FORECAST_INTERVAL &&
    marineDistance != null && marineDistance <= 20 && distanceBetweenPoints(point, weather) <= 20;
  const routeWeather = review.attention ? 'rough' : recentRouteForecast ? 'available' : 'unavailable';
  const sourceStatus = forecast
    ? tr("{0} from Open-Meteo. Fetched {1}. Forecasts refresh every six hours while this page is open.", live ? tr("Latest forecast") : tr("Last available forecast"), timeLabel(forecast.loadedAt, timezone))
    : loading ? tr("Fetching weather and marine models from Open-Meteo…") : tr("No forecast has been loaded.");
  const listenAvailable = weather?.windSpeed != null || marine?.waveHeight != null;

  function listen() {
    if (playing) {
      AdvisoryPlayback.stop();
      setPlaying(false);
      return;
    }
    if (!forecast || !listenAvailable) return;
    setAudioError('');
    setPlaying(true);
    AdvisoryPlayback.playForecast(language, forecast, (played) => {
      setPlaying(false);
      if (!played) setAudioError(AUDIO_ERROR);
    });
  }

  const metrics = [
    { label: tr("Wind speed"), value: measure(weather?.windSpeed, 'km/h'), detail: tr("Gusts {0}", measure(weather?.windGusts, 'km/h')), icon: Wind, color: 'text-sky-700 dark:text-sky-300' },
    { label: tr("Wave height"), value: measure(marine?.waveHeight, 'm', 2), detail: tr("Period {0}", measure(marine?.wavePeriod, 's')), icon: Waves, color: 'text-teal-700 dark:text-teal-300' },
    { label: tr("Sea temperature"), value: measure(marine?.seaTemperature, '°C'), detail: tr("Ocean surface"), icon: Thermometer, color: 'text-orange-700 dark:text-orange-300' },
    { label: tr("Air temperature"), value: measure(weather?.airTemperature, '°C'), detail: weather ? tr("Weather model") : tr("Unavailable"), icon: ThermometerSun, color: 'text-amber-700 dark:text-amber-300' },
  ];

  return (
    <section aria-labelledby="live-conditions-title" className="space-y-4">
      <div className="rounded-2xl border border-sky-900 bg-gradient-to-br from-sky-950 via-slate-900 to-slate-950 p-4 text-white shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                live ? 'bg-emerald-400/15 text-emerald-200' : 'bg-amber-400/15 text-amber-100'
              }`}>
                <span className={`h-2 w-2 rounded-full ${live ? 'bg-emerald-300' : 'bg-amber-300'}`} aria-hidden="true" />
                {isOffline ? tr("Offline") : forecastError ? tr("Forecast unavailable") : live ? tr("Live forecast") : tr("Fetching forecast")}
              </span>
              <a href="https://open-meteo.com/" className="text-xs font-semibold text-sky-200 underline">Open-Meteo</a>
            </div>
            <h1 id="live-conditions-title" className="mt-2 text-2xl font-extrabold tracking-tight">{area}</h1>
            <p role="status" className="mt-1 text-xs text-slate-200">{sourceStatus}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setEmergencyOpen(true)}
              className={`${action} bg-red-700 text-white hover:bg-red-600`}>
              <PhoneCall className="h-4 w-4 shrink-0" /> SOS
            </button>
            <button type="button" disabled={locating || isOffline} onClick={() => void updateLocation()}
              className={`${action} bg-sky-500 text-slate-950 hover:bg-sky-400`}>
              <LocateFixed className="h-4 w-4 shrink-0" /> {locating ? tr("Finding location…") : location ? tr("Update location") : tr("Use my location")}
            </button>
            <button type="button" disabled={loading || isOffline} onClick={() => void refresh()}
              className={`${action} border border-slate-500 hover:bg-white/10`}>
              <RefreshCw className={`h-4 w-4 shrink-0 ${loading ? 'motion-safe:animate-spin' : ''}`} />
              {loading ? tr("Refreshing…") : tr("Refresh forecast")}
            </button>
            {location && <button type="button" onClick={clearLocation} className={`${action} text-sky-100 underline`}>{tr("Reset to Mumbai")}</button>}
          </div>
        </div>
        {(locationError || forecastError) && <p className="mt-2 text-sm text-amber-200" role="alert">{tr(locationError || forecastError)}</p>}
        {isOffline && <p className="mt-2 text-sm text-amber-200">{forecast ? tr("Showing the forecast loaded before going offline.") : tr("Connect to load a forecast.")}</p>}
        <p className="mt-3 text-xs text-slate-300">{tr("The public map starts at Mumbai. If you allow location access, Open-Meteo receives approximate coordinates for the forecast.")}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-3">
          <button type="button" disabled={!listenAvailable} onClick={listen}
            className={`${action} bg-white text-slate-900 hover:bg-sky-100`}>
            {playing ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0 text-sky-700" />}
            {playing ? tr("Stop listening") : tr("Listen to forecast")}
          </button>
          <button type="button" onClick={() => setReasoningOpen(true)} className={`${action} border border-slate-500 hover:bg-white/10`}>
            <Info className="h-4 w-4 shrink-0" /> {tr("View agent reasoning")}</button>
          <p className={`text-xs ${review.attention ? 'font-semibold text-amber-200' : 'text-slate-200'}`}>{review.summary}</p>
        </div>
        {audioError && <p role="status" className="mt-2 text-xs text-amber-200">{tr(audioError)}</p>}
      </div>

      <div className={`grid grid-cols-2 gap-2.5 ${compact ? '' : 'lg:grid-cols-4'}`}>
        {metrics.map(({ label, value, detail, icon: Icon, color }) => (
          <div className={card} key={label}>
            <p className="flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <span className="min-w-0">{label}</span><Icon className={`h-4 w-4 shrink-0 ${color}`} />
            </p>
            <p className="mt-1 text-xl font-extrabold sm:text-2xl">{value}</p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{detail}</p>
          </div>
        ))}
      </div>

      <div className={`grid min-w-0 grid-cols-1 gap-4 ${compact ? '' : 'lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]'}`}>
        <div className="min-w-0 space-y-4">
          <div className={card}>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Compass className="h-4 w-4 shrink-0 text-sky-700 dark:text-sky-300" /> {tr("Fisherman map")}</h2>
              <button type="button" onClick={onOpenGridMap}
                className={`${action} border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200`}>
                <Grid2X2 className="h-4 w-4 shrink-0" /> {tr("Mumbai grid map")}
              </button>
            </div>
            <LiveLocationMap location={point} marinePoint={marine ?? null} locationLabel={area}
              showMumbaiStreetMap={!location} isOffline={isOffline} routeWeather={routeWeather}
              onUseLocation={() => void updateLocation()} locating={locating} />
            {location && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{tr("{0}°, {1}° · Location accuracy about {2} m", Number(location.latitude.toFixed(4)), Number(location.longitude.toFixed(4)), Math.round(location.accuracy))}</p>}
            {marineDistance !== null && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{tr("Ocean model point {0} away.", measure(marineDistance, 'km'))}</p>}
          </div>
          <ForecastAssistant review={review} sourceStatus={sourceStatus} />
        </div>
        <div className="min-w-0 space-y-4">
          <StormBulletins feed={stormFeed} compact />
          <div className={card}>
            <h2 className="flex items-center gap-2 text-sm font-bold"><Clock className="h-4 w-4 text-sky-700 dark:text-sky-300" /> {tr("Hourly forecast")}</h2>
            {hours.length ? (
              <div className="overflow-x-auto">
                <table className="mt-2 w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-700">
                    <tr><th scope="col" className="py-2 pr-2">{tr("Time")}</th><th scope="col" className="pr-2">{tr("Wind")}</th><th scope="col">{tr("Waves")}</th></tr>
                  </thead>
                  <tbody>
                    {hours.map((hour) => (
                      <tr className="border-b border-slate-100 last:border-0 dark:border-slate-800" key={hour}>
                        <th scope="row" className="py-2 pr-2 font-medium">{timeLabel(hour, timezone)}</th>
                        <td className="whitespace-nowrap pr-2">{measure(weather?.hourlyWind.get(hour), 'km/h')}</td>
                        <td className="whitespace-nowrap">{measure(marine?.hourlyWaves.get(hour), 'm', 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{tr("Hourly estimates are unavailable.")}</p>}
            {(weather || marine) && <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
              {weather ? tr("Wind model valid {0}. ", timeLabel(weather.time, weather.timezone)) : tr("Wind model unavailable. ")}
              {marine ? tr("Ocean model valid {0}.", timeLabel(marine.time, marine.timezone)) : tr("Ocean model unavailable for this point.")}
            </p>}
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-400">{tr("Check")} <a className="underline" href="https://incois.gov.in/">INCOIS</a> {tr("or your local maritime authority for official marine advisories.")}</p>
      {reasoningOpen && <ForecastReasoning review={review} onClose={() => setReasoningOpen(false)} />}
      {emergencyOpen && <EmergencyModal location={location} findLocation={() => locate(0)} onClose={() => setEmergencyOpen(false)} />}
    </section>
  );
}
