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

## Cloudflare Pages deployment

Connect this repository to a Cloudflare Pages project named `bzead`. Set the
build command to `npm run build` and the build output directory to `dist`.
Cloudflare Pages automatically publishes successful builds and redeploys when
you push to the configured production branch. Leave the custom deploy command
empty; Pages handles deployment without GitHub Actions secrets or an API token.

`public/_headers` applies security headers and caching rules. Cloudflare Pages
serves the app entry point for client-side routes when no top-level `404.html`
is present. For local Pages preview, run `npm run build` followed by
`npm run cloudflare:dev`.
