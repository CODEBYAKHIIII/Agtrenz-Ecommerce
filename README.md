# BZEAD ecommerce UI

Frontend-only React application for the BZEAD multivendor ecommerce experience.
Screens and routes are preserved, but backend-dependent actions are unavailable
in this repository. No demo or mock backend data is included.

## Development

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

## Cloudflare Workers deployment

Connect this repository to a Cloudflare Worker named `bzead` using Workers
Builds. Set the build command to `npm run build`, the deploy command to
`npx wrangler deploy`, and the build output directory to `dist`. Workers Builds
will build and deploy automatically when you push to the configured branch.

The Wrangler config publishes `dist/` as static assets and sends unknown paths
to the SPA entry point. `public/_headers` applies security headers and caching
rules. For a local Cloudflare preview, run `npm run build` followed by
`npm run cloudflare:dev`.
