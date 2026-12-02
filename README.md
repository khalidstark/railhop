# RAILHOP

Close the gap. Complete the journey. Last-mile bikes from the East Nile monorail stations (GIW26, Track 1: Urban Mobility, Team 10).

| Folder | What | URL path |
|---|---|---|
| `site/` | Scroll-driven 3D story website | `/` |
| `app/` | RAILHOP web app (installable PWA). DEMO MODE: simulated backend | `/app` |
| `map/` | GIS analysis map (synced from the analysis repo) | `/map` |
| `shared/data/` | Data used by all three: 44 pilot points, routes, monorail track, stations, isochrones, demand, business case figures | |
| `shared/tiles/buildings/` | GlobalBuildingAtlas building tiles for the East-monorail corridor (z12-14) | |
| `assets/` | 3D models, images and video (see ASSETS.md) | |

Geography and analysis are real data (OpenStreetMap, WorldPop/census demand model, GlobalBuildingAtlas). Bikes, bookings, shuttles and HopPoints are simulated and labelled.
Money and demand figures come from the team business case (`shared/data/business_case.json`), each with its label.
