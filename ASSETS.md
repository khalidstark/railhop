# Asset contract (shared by site, app and map)

Generated with Higgsfield into `assets/`. **All GLBs are meshopt-compressed with WebP textures**: GLTFLoader needs `loader.setMeshoptDecoder(MeshoptDecoder)` from `three/examples/jsm/libs/meshopt_decoder.module.js`. Models are normalised so the longest side is about 1 unit; scale to real size (monorail car ~13 m long, bike ~1.8 m, person 1.75 m, minibus ~7 m, bike point ~3 m wide). Monorail and minibus noses point along +X.

Code must load these paths and fall back to simple geometry or a CSS still while a file is missing.

| Path | What | Used by |
|---|---|---|
| assets/models/monorail.glb | East Nile monorail car (one car, nose forward = +X) | site city stage, map train animation |
| assets/models/bike.glb | Pedal bike | site solution chapter, app point detail |
| assets/models/bike_point.glb | Bike parking point / dock with 3 bikes | site, map spot posts |
| assets/models/pedestrian.glb | Student, static A-pose, 1.75 m tall when scaled (no animation clip: the Higgsfield walk rig failed). Animate walking procedurally: glide along the path, small vertical bob (~3 cm at 2 steps/s) and slight sway | site walker, map walkers |
| assets/models/rider.glb | Person riding a bike (static pose) | site, map |
| assets/models/minibus.glb | Feeder shuttle minibus | site, app shuttle option |
| (logo) | Use the RAILHOP logo SVG from the teammate prototype (Railhop_RealMap_IdentityFlow_Prototype.html header). No generated logo | all |
| assets/images/onboarding-{1,2,3}.webp | App onboarding illustrations | app |
| assets/images/chapter-{walk,owners,rebalance,network}.webp | Editorial illustrations (16:9) for website sections: the long walk in the heat; owners add inspected bikes; riders rebalance for HopPoints; the 2-points-per-station network | site |
| assets/video/hero-dive.mp4 (+ hero-dive.jpg poster) | 5 s, 1280x720, no audio, 1 MB. AI illustration: the monorail pulls into an elevated station, camera drops to a teal bike point and a student rides off. Always shown with the label "AI illustration" | site |

`assets/spend.json` is the Higgsfield credit ledger. Hard stop at 100 credits.
