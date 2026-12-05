# RAILHOP

## Competition submission ? December 2026

The proposed launch has seven hubs, 43 parking spots and 123 pedal bikes. The investment is EGP 1,011,000. The published scenario assumes 6% take-up and 100 unsigned student passes at EGP 300/month. It projects EGP 31,799 monthly net at launch and EGP 94,267 in the 2030 growth scenario. The proposed 72-bike proof pilot has six undecided locations. The 44-point layout, guide PDF, historical screenshots and broad 141-station study document earlier research.

The launch map opens at /map/. Use /map/?mode=study for the research map. The booking app simulates inventory, locks, payments, owner earnings and rebalancing. The filmed CBD–GIU reference trip is 2,908 m (EGP 18.55); Gate 1 and Gate 2 have separate routed fares of EGP 16.57 and EGP 17.59. Field checks of Green River crossings and campus parking, a hardware quote, actual take-up and a university agreement are pending. For rides on verified owner bikes, the agreed split of net ride revenue is 25% to the owner and 75% to RAILHOP.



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

## Build the submission

Check out both repositories at their matching submission revisions in adjacent folders named railhop and cairo-lastmile-micromobility. Install Node.js 22.18 or later and run `node scripts/assemble.mjs` from railhop. This installs missing npm dependencies, builds both frontends and copies the study and launch maps into dist. Deploy the assembled directory with its included Vercel rewrites for app deep links and shared building tiles. The basemaps require internet access.
