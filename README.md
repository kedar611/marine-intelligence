# SagarMitra

The Fisherman dashboard is public. It opens on a live Mumbai coast forecast and offers an optional device location. Forecasts refresh every six hours while the app is open, and NDMA Sachet storm bulletins are checked every 15 minutes. The forecast assistant and voice readout use those readings. The Mumbai simulator contains the exercise scenarios, agent reasoning, sample map layers, and SOS drill. Coastal Authority, Ocean Analytics, and Grid Data are available after sign-in.

The voice readout combines bundled speech clips with the current wind and wave readings. The clips were synthesized with eSpeak NG and encoded with LAME. To regenerate them, run `node scripts/generate-voice-assets.mjs <espeak-ng-directory> <lamejs-directory>` with the unpacked npm packages `espeak-ng@1.0.2` and `lamejs@1.2.1`.

See the [implementation plan and data requirements](docs/implementation-plan.md) for SOS, GPS sample routing, forecast refresh behavior, and SQLite and Neon setup.

## Set up authority sign-in

1. Run `npm run authority:setup` once. It creates `.env.authority-login` with the login ID and password, and `.env.authority-production` with the server configuration. Keep both files private.
2. For Vercel, import `.env.authority-production` under the project's Environment Variables and select Production. Deploy again to activate the login.
3. To test locally, run `npm run dev`. The local server reads the generated configuration automatically.

To replace the credentials and invalidate existing sessions, generate a new pair of files and replace the Vercel variable before redeploying.
