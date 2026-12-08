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

Create a Cloudflare Pages project named `bzead` and configure the repository
with the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` GitHub Actions
secrets. The API token needs permission to edit Cloudflare Pages for the
account. Pushes to `main` build the static site into `dist/` and deploy it to
Cloudflare Pages. The workflow uses Node.js 22 and `npm ci`.

The `public/_redirects` file supports client-side routes, while
`public/_headers` applies security headers and caching rules. For local Pages
preview, run `npm run build` followed by `npm run cloudflare:dev`.
