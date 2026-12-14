# Talk Plant To Me 🪴

A field guide for plant parents. Search hundreds of thousands of plants and open a care sheet for each one: light, water, humidity, temperature, soil pH, bloom months, and where it grows wild.

The idea came from my mom, an avid gardener who wanted to learn more about her plants. The first version (2020) was a React app; this is the 2026 rebuild with [Astro](https://astro.build), powered by the [Trefle API](https://trefle.io).

**Live:** https://talk-plant-to-me.netlify.app

## How it works

Pages render on the server (a Netlify Function), which calls Trefle with a secret token, so the token never reaches the browser. Netlify's CDN caches rendered pages to stay well inside Trefle's rate limit.

| What | Where |
| --- | --- |
| Trefle client | `src/lib/trefle.ts` |
| Home, search and browse | `src/pages/index.astro` |
| Plant care sheet | `src/pages/plants/[slug].astro` |
| Colors and fonts | `src/styles/global.css` |

## Run it locally

Requires Node 20.3+ and a free Trefle token from https://trefle.io.

```bash
cp .env.example .env   # then paste your token after TREFLE_TOKEN=
npm install
npm run dev            # http://localhost:4321
```

## Deploy

On Netlify, link this repo and set the `TREFLE_TOKEN` environment variable (Site configuration → Environment variables). `netlify.toml` has the build settings.
