# SagarMitra

The Fisherman view is public. It starts with a live Mumbai coast forecast and offers an optional device location. Forecasts refresh every six hours while the app is open, and NDMA Sachet storm bulletins are checked every 15 minutes. Coastal Authority, Ocean Analytics, and Grid Data are available after sign-in. Their exercise data is separate from the public forecasts.

## Set up authority sign-in

1. Run `npm run authority:setup` once. It creates `.env.authority-login` with the login ID and password, and `.env.authority-production` with the server configuration. Keep both files private.
2. For Vercel, import `.env.authority-production` under the project's Environment Variables and select Production. Deploy again to activate the login.
3. To test locally, run `npm run dev`. The local server reads the generated configuration automatically.

To replace the credentials and invalidate existing sessions, generate a new pair of files and replace the Vercel variable before redeploying.
