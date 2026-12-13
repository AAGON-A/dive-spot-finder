# DiveFinder

A database of dive sites with the key info for each one and a 7-day diving
forecast, rated per day as an **Easy**, **Moderate** or **Challenging dive**, or **Skip**. It starts with 12 sites
in Coiba National Park, Panama.

## Stack

- **Frontend:** React + Vite (`/client`)
- **Backend:** Node.js 22.13+ and Express (`/server`), with a SQLite database
  through Node's built-in `node:sqlite` (nothing extra to install or run)
- **Data sources (all free, no API keys):**
  - Forecasts: [Open-Meteo](https://open-meteo.com/) Marine API (waves, swell,
    ocean current, water temperature, sea level for tides) and Forecast API
    (wind, gusts, air temperature, rain, clouds, thunderstorms, sunrise and sunset)
  - Marine life: [OBIS](https://api.obis.org/) species occurrence records
  - Map: [Leaflet](https://leafletjs.com/) with Esri satellite imagery and OpenStreetMap

## Getting started

```bash
git clone https://github.com/AAGON-A/dive-spot-finder.git
cd dive-spot-finder
npm install
```

Run both apps in separate terminals:

```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173
```

On first start the server creates `server/data/divefinder.db` and fills it
with the Coiba starter sites. The file is git-ignored, so your edits stay on
your machine. Delete it to start over from the starter sites.

## Deploying (Vercel + Turso)

The page is a static Vite build and the API runs as one Vercel serverless
function (`api/index.js` wraps the same Express app). Vercel can't keep a
database file between requests, so the deployed app uses a hosted
[Turso](https://turso.tech) SQLite database instead of the local file.

Set these environment variables in the Vercel project:

| Variable             | What it is                                    |
|----------------------|-----------------------------------------------|
| `TURSO_DATABASE_URL` | `libsql://...` URL of the Turso database      |
| `TURSO_AUTH_TOKEN`   | Turso database token                          |
| `ADMIN_PASSWORD`     | Password for adding, editing and deleting sites |

The database is created and filled with the Coiba sites on the first request.
Anyone can view the sites; changing them asks for the password.

## How the rating works

Each site has limits for waves, current and wind. You can set them per site;
blank limits fall back to defaults for the site's level:

| Level        | Waves | Current | Wind  |
|--------------|-------|---------|-------|
| beginner     | 1.0 m | 0.8 kn  | 15 kn |
| intermediate | 1.5 m | 1.2 kn  | 18 kn |
| advanced     | 2.0 m | 2.0 kn  | 22 kn |

For each day the app takes the worst forecast values between 07:00 and 16:00
local time and compares them with the limits:

| Rating           | When                                        |
|------------------|---------------------------------------------|
| Easy dive        | every value under 75% of its limit          |
| Moderate dive    | any value between 75% and 100% of its limit |
| Challenging dive | any value over its limit, up to 130%        |
| Skip             | any value more than 30% over its limit      |

Thunderstorms forecast during those hours make a day at least a Moderate dive.

Each day also shows:

- **Best time:** the longest run of dive hours with the day's best conditions
  and no thunderstorms. A run that includes high or low tide wins, since slack
  water is usually close to the tide turn.
- **Tides:** high and low tide times, found from Open-Meteo's hourly sea level
  height (accurate to within about half an hour).
- **Rain:** rain during dive hours, the highest chance of rain, cloud cover and
  thunderstorm risk. If more than 25 mm fell in the 3 days before
  (`RECENT_RAIN_MM` in `rating.js`, a rule of thumb), the day gets a note that
  visibility near the coast may be reduced.
- **Sun and moon:** sunrise, sunset and the moon phase. Around new and full
  moon the tides are bigger (spring tides), so currents tend to be stronger.

Caveats:
- Ocean current comes from a coarse global model, so treat it as a rough guide.
- Tide times come from a global ocean model. Slack water can lag high and low
  tide at some sites.
- No forecast service predicts underwater visibility, so the app doesn't show one.
- The starter sites' coordinates are approximate (marked as such in the app).
  Edit them once you have GPS marks.

Forecasts are saved in the database and reused for 3 hours
(`FORECAST_MAX_AGE_HOURS`). If Open-Meteo can't be reached, the last saved
forecast is shown.

## API

| Method | Path                       | What it does                               |
|--------|----------------------------|--------------------------------------------|
| GET    | `/api/sites?query=`        | List sites, each with today's rating       |
| POST   | `/api/sites`               | Add a site (`name`, `lat`, `lng` required) |
| GET    | `/api/sites/:id`           | One site                                   |
| PUT    | `/api/sites/:id`           | Update any fields of a site                |
| DELETE | `/api/sites/:id`           | Delete a site and its saved forecast       |
| GET    | `/api/sites/:id/forecast`  | 7-day rated forecast (`?refresh=1` to force a fetch) |
| GET    | `/api/sites/:id/species`   | Marine life recorded nearby (OBIS)         |

## Project structure

```
server/src/
  index.js                  Express app
  config.js                 settings (port, database path, forecast cache age)
  db/database.js            SQLite schema and first-run seeding
  data/coibaSites.js        Coiba starter sites
  routes/sites.js           /api/sites endpoints
  services/sitesService.js  site storage and validation
  services/forecastService.js  Open-Meteo fetch and cache
  services/rating.js        daily rating, best dive window, rain notes
  services/tides.js         high and low tides from hourly sea level
  services/moon.js          moon phase
  services/speciesService.js   OBIS lookup
client/src/
  App.jsx                   layout and site selection
  api.js                    calls to the server
  components/               SiteMap, SiteList, SiteDetail, ForecastTable, SiteForm, RatingBadge
```

## Ideas for next

- Dive log: record your own dives, including the visibility you actually saw
- Seasonal calendar per site (whales, whale sharks)
- Emergency info: nearest recompression chamber, ranger station
- Rating for the boat ride out, separate from the site

