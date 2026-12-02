# Asset contract (shared by site, app and map)

Generated with Higgsfield into `assets/`. Code must load these paths and fall back to simple geometry or a CSS still while a file is missing.

| Path | What | Used by |
|---|---|---|
| assets/models/monorail.glb | East Nile monorail car (one car, nose forward = +X) | site city stage, map train animation |
| assets/models/bike.glb | Pedal bike | site solution chapter, app point detail |
| assets/models/bike_point.glb | Bike parking point / dock with 3 bikes | site, map spot posts |
| assets/models/pedestrian_walk.glb | Person with a walk-cycle animation clip | site walker, map walkers |
| assets/models/rider.glb | Person riding a bike (static pose) | site, map |
| assets/models/minibus.glb | Feeder shuttle minibus | site, app shuttle option |
| assets/images/logo-mark.png | RAILHOP mark, transparent | all |
| assets/images/onboarding-{1,2,3}.webp | App onboarding illustrations | app |
| assets/images/chapter-*.webp | Section art for the website | site |
| assets/video/hero-dive.mp4 (+ hero-dive.jpg poster) | AI illustration: dive from above New Capital to a monorail station. Always shown with the label "AI illustration" | site |

`assets/spend.json` is the Higgsfield credit ledger. Hard stop at 100 credits.
