# DiveFinder

Find dive sites, check live water conditions (temperature, current, visibility),
and see what marine life you might encounter — all in one place.

## Stack

- **Frontend:** React + Vite (`/client`)
- **Backend:** Node.js + Express (`/server`)
- **Data sources:**
  - Dive sites: mock dataset for now (see `server/src/services/diveSiteService.js`), swap in [thediveapi.com](https://thediveapi.com/) or similar once you have a key
  - Water conditions: [Stormglass.io](https://stormglass.io/) (temperature, current, visibility, wave height)
  - Marine life: [OBIS](https://api.obis.org/) species occurrence records (free, no key required)

## Getting started

```bash
git clone <your-repo-url>
cd dive-spot-finder
npm install --workspaces

# copy env template and add your API keys (optional at first — the app
# runs on mock data if keys are missing)
cp server/.env.example server/.env
```

Run both apps in separate terminals:

```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

The Vite dev server proxies `/api/*` requests to the Express server, so the
frontend can just call `/api/sites`, `/api/conditions`, `/api/species`.

## API keys

| Service    | Env var                 | Needed for                          | Free tier                |
|------------|--------------------------|--------------------------------------|---------------------------|
| Stormglass | `STORMGLASS_API_KEY`     | water temp, current, visibility, waves | 10 requests/day free     |
| DiveSite API | `DIVE_SITE_API_KEY`    | real dive site database (currently mocked) | check thediveapi.com |
| OBIS       | none                      | marine species occurrence data       | free, no key needed       |

Without keys, `/api/conditions` and `/api/sites` return clearly-labeled mock
data so you can build the rest of the app before signing up anywhere.

## Project structure

```
dive-spot-finder/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── App.jsx
│       ├── api.js          # fetch helpers for the backend
│       └── index.css
├── server/                 # Express backend
│   └── src/
│       ├── index.js
│       ├── config.js
│       ├── routes/         # /api/sites, /api/conditions, /api/species
│       └── services/       # external API integration logic
└── README.md
```

## Roadmap ideas

- [ ] Replace mock dive site data with a real provider (thediveapi.com or a self-hosted dataset)
- [ ] Add a map view (e.g. Leaflet or Mapbox) for browsing sites geographically
- [ ] Let users submit their own visibility/current reports (weather APIs don't measure true underwater visibility)
- [ ] Cache Stormglass responses (free tier is only 10 req/day)
- [ ] Filter marine species results by season
