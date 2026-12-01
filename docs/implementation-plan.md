# SagarMitra implementation plan and requirements

## Implementation order

1. Restore the live SOS control. Show VHF Channel 16 guidance, India’s emergency call link, and coordinates the user can read aloud or select. Keep the simulator drill separate.
2. Capture device GPS with permission. Use that point as the origin for sample Mumbai routes. Reject candidates that intersect the bundled coastline or the simulator’s shipping and restricted overlays. Suppress routes for restricted or unsafe sample cells and when nearby wind and wave estimates are missing, stale, or elevated.
3. Move Open-Meteo requests into a Vercel API. Keep official storm notices separate and retain their source, publication time, and language when available.
4. Persist shared exercise advisories. Run the same API against SQLite locally and Neon Postgres on Vercel. Keep the authority session requirement on writes and show published exercise advisories in the Mumbai simulator.
5. Verify the live-dashboard SOS and map, the forecast API’s partial-failure behavior, and advisory publication from an authority session into a separate public browser.

## How data fetching works

| Data | Source and path | Timing, storage, and failure behavior |
| --- | --- | --- |
| Device position | Browser geolocation after the user selects **Use my location**. The route starts at the captured coordinates, and the blue marker identifies the origin. | The app keeps coordinates and reported accuracy in memory. Location requested inside SOS stays in that dialog. Forecast requests round coordinates to three decimal places before sending them to SagarMitra’s API and then to Open-Meteo. |
| Weather | `GET /api/forecast?lat=…&lon=…` fetches 2 m air temperature and 10 m wind speed, direction, and gusts from Open-Meteo’s weather API. | The browser requests data on entry, after a location change, after reconnecting, every six hours while visible, and on manual refresh. The model valid time and the time the backend fetched it are displayed separately. |
| Sea state | The same request fetches wave height, direction, period, and sea-surface temperature in parallel from Open-Meteo’s marine API. It selects an ocean model point. | The API asks for 13 hourly wind and wave readings and the dashboard shows up to 12 future hours. Each source has an eight-second timeout. One usable source yields a partial forecast. If both fail, the API returns an unavailable error and the open page can retain its previous forecast without marking it current. |
| Forecast caching | The preset public Mumbai coordinate can be cached by the browser for one minute and Vercel for up to five minutes when both sources return. | Location-specific and partial results use `no-store`. Forecasts and coordinates are never inserted into the advisory database. Hosting request logs can contain the rounded query coordinates. |
| Storm bulletins | `GET /api/storm-bulletins` proxies NDMA Sachet’s India RSS feed. The browser selects recent storm-related headlines and can request the official CAP notice by ID for the chosen language. | The browser checks every 15 minutes while visible. It filters the latest 24 hours, removes repeated titles, and shows up to six notices. Vercel can cache a successful upstream response for five minutes. The feed covers India, so the listed notice area and validity matter. |
| Exercise grid | Eight Mumbai cells, vessel tracks, and catch scenarios ship with the app. The coastline is simplified Natural Earth data. | The GPS view renders its base coastline locally. Grid values are sample data. Routes use the captured origin, sample cells and hazards, and a local weather check. The forecast is for the area near the device location and does not cover every point of the route. |
| Shared exercise advisories | `GET /api/advisories` lists the latest 50 entries. `POST /api/advisories` validates the payload and requires the existing authority session and site origin. | SQLite or Neon stores advisories across restarts. The publication ID makes a repeated request with the same ID idempotent. An open simulator checks for changes once a minute while visible. Existing browser-only advisories stay on the browser where they were written. |

## Database and deployment requirements

- **Local development.** Use Node 22.13 or newer and run `npm install` and `npm run dev`. SQLite creates `.data/sagarmitra.sqlite` at the first advisory request. The file is excluded from Git. Use the authority setup in the README for publishing.
- **Vercel production.** Create or connect a Neon Postgres database and set its connection string as the **Production** environment variable `DATABASE_URL`. The connection role needs permission to create and read/write the advisory table. The app creates the table on its first request. Keep the existing authority environment variable and redeploy after adding the database URL. Until then, publishing returns a storage-unavailable message. A Vercel function’s local disk is ephemeral, so SQLite is for local runs. Firebase is optional and unnecessary for this implementation.
- **API access.** The current Open-Meteo endpoints and NDMA public feed use no keys. Review Open-Meteo licensing, quotas, and service terms before commercial operation. The map uses OpenStreetMap tiles for the preset Mumbai view and the bundled coastline for device GPS.
- **Verification.** Confirm a published advisory appears from a second browser. Check the deployed forecast endpoint for the default Mumbai point, then test GPS denial, blocked cells, a valid GPS route, and SOS coordinates. Verify the production database with a clearly labeled exercise record in a preview or staging environment.

## Requirements for operational deployment

- Navigational routing needs official nautical charts, charted depths and obstructions, tide and weather along the route, traffic and restricted zones, vessel draft, and maritime validation. The eight-cell sample grid and bundled coastline do not provide that data.
- In-app SOS delivery needs a staffed, authorized responder, an agreed delivery channel, delivery acknowledgments and escalation, and end-to-end drills. Today the app offers phone and radio instructions and a position the user can report.
- Shared catch reports need user or vessel accounts, authorization, consent for personal fields, a retention policy, and an offline synchronization design. Current practice reports stay in the browser. Named authority accounts, audit records, monitored scheduled ingestion, push notices, and provider uptime monitoring are further operational work.

## Sources

- [Open-Meteo weather API](https://open-meteo.com/en/docs) and [marine API](https://open-meteo.com/en/docs/marine-weather-api)
- [NDMA Sachet](https://sachet.ndma.gov.in/) and [INCOIS](https://incois.gov.in/)
- [India Emergency Response Support System](https://112.gov.in/) and [Indian Coast Guard search and rescue](https://indiancoastguard.gov.in/search-and-rescue)
