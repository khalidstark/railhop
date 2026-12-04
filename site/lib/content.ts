// Every word on the page, in English and Arabic. Figures are not typed here: they come from
// generated/business_case.json (the team business case) or are computed from the shared data,
// and reach the text through {placeholders}.

import bc from "@/generated/business_case.json";
import opt from "@/generated/pilot_optimisation_with_giu.json";
import opt12 from "@/generated/pilot_optimisation.json";
import cap51 from "@/generated/pilot_optimisation_cap5.1.json";
import cap12 from "@/generated/pilot_optimisation_cap12.json";
import optStations from "@/generated/pilot_stations.json";
import stationAr from "@/generated/station_names_ar.json";
import stationsOrder from "@/generated/stations_order.json";

export const BC = bc;
// The plan we present: the optimiser with CBD forced open, paired with the GIU campus.
export const OPT = opt;
// The same optimiser without the GIU link (12 points): kept for comparison.
export const OPT12 = opt12;
export const OPT_STATIONS = optStations as { scenario: string; station: string; station_id: string; demand_share: number; ride_km: number; fare_egp: number; trips_day_station: number; open_in_pilot: number; bikes_A: number; bikes_B: number }[];
export const STATION_AR = stationAr as Record<string, string>;
export const STATIONS_ORDER = stationsOrder as { id: string; name: string; ar: string; no: number }[];
// Ride-cap sensitivity of the 12-point pilot (base case): optimiser runs with the cap at 5.1, 8, 12.
export const CAP_SENSITIVITY = [{ cap: 5.1, net: cap51.runs.Base.C_optimised_pilot.net_month }, { cap: 8, net: opt12.runs.Base.C_optimised_pilot.net_month }, { cap: 12, net: cap12.runs.Base.C_optimised_pilot.net_month }];
// What the GIU link costs and how many GIU student passes cover it.
export const GIU = (() => {
  const cost = opt12.runs.Base.C_optimised_pilot.net_month - opt.runs.Base.C_optimised_pilot.net_month;
  const pass = bc.university.pass_egp_month, passes = Math.ceil(cost / pass);
  return { cost, passes, pass, withPasses: opt.runs.Base.C_optimised_pilot.net_month + passes * pass };
})();
export type Lang = "en" | "ar";

export const fmt = (n: number, d = 0) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const money = (n: number) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${fmt(Math.abs(n))}`;
export function fill(s: string, v: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? String(v[k]) : `{${k}}`));
}

const en = {
  dir: "ltr",
  nav: { story: "Story", analysis: "Analysis", solution: "Solution", app: "App", business: "Business", gis: "GIS map", try: "Try the app", lang: "عربي", langLabel: "Switch to Arabic" },
  hero: {
    kicker: "GIW26 · Track 1: Urban Mobility · Team 10",
    h1a: "Close the gap.", h1b: "Complete the journey.",
    lede: "RAILHOP puts bikes at every East Nile Monorail station, so the last kilometre stops being the reason people don't ride.",
    hint: "Drag to spin · scroll to descend",
    sats: ["Buildings", "Heat", "Streets"],
    satSrc: ["GlobalBuildingAtlas", "Earth observation", "OpenStreetMap"],
    cap: "Three satellites stand for the three data feeds behind every map in this story: buildings, heat and streets.",
  },
  egypt: {
    kicker: "Cairo, Egypt",
    h: "A new monorail, running almost empty.",
    p: "The East Nile Monorail links eastern Cairo to the New Administrative Capital. The full line opened on {opened}, with service from {hours}.",
    stations: "stations", capacity: "capacity a day", riders: "riders a day", used: "of capacity used",
  },
  cairo: {
    kicker: "54.2 km of real track",
    h: "The train isn't the problem. The last kilometre is.",
    p: "Stations sit in wide new districts. R3 alone has {units} homes and about {residents} residents, {walk} minutes on foot from a station. AUC has {auc} students and GIU {giu}.",
  },
  handoff: { ai: "AI illustration", title: "Down to street level.", sub: "From orbit to the platform at Central Business District station." },
  city: {
    loading: "Loading the 3D city…",
    c0k: "East Nile Monorail · New Capital", c0h: "The train arrives.", c0p: "The monorail runs on its OpenStreetMap track. The buildings are real footprints and heights from GlobalBuildingAtlas, over Esri satellite imagery.",
    c1k: "The walk", c1h: "{min} minutes on foot.", c1p: "From Central Business District station to the German International University is {m} m on the real street network: about {min} minutes at 4.8 km/h. Too far to walk in the heat, too short for a taxi.",
    c1b: "By bike on the same streets: {bike} min (15 km/h, assumed).",
    c2k: "Catchment", c2h: "The circle lies. The street network doesn't.", c2p: "Planners draw a 1 km circle around a station. Follow a student out of CBD station instead: the bands rise as 5, 10, 15 and 25 minutes of real walking pass. In 15 minutes they reach {area} km², only {share}% of the circle. The hatched part is circle nobody reaches on foot.",
    c2l: ["1 km circle", "5 min", "10 min", "15 min", "25 min walk"],
    c3k: "Analysis 1 / 3 · Demand", c3h: "Where the people are.", c3p: "The RAILHOP demand model (WorldPop and census population, the TfC survey) scores {cells} small areas along the line. Each pillar is one area: the taller it is, the more people would use a station.", c3l: "Pillar height = demand weight × 6 m",
    c4k: "Analysis 2 / 3 · Real streets", c4h: "{line} m on the map. {bikeKm} km by bike.", c4p: "From CBD station to its neighbourhood point, a straight line says {line} m. On foot, the streets make it {walk} m. By bike, only streets that allow bikes count, and that makes it {bike} m. We plan on real streets, so the app never promises a route that doesn't exist.",
    c4n: "Streets: OpenStreetMap. A field survey comes before the first booked ride.", c4l: ["straight line", "on foot", "by bike"],
    c5k: "Analysis 3 / 3 · Placement", c5h: "44 points. Two per station.", c5p: "Point A sits at the station exit, snapped to the walk network. Point B goes where a max-cover search on the real demand reaches the most people within 250 m, 5 to 25 minutes' walk away.",
    c5a: "station points", c5b: "neighbourhood points", c5g: "gold: the 12 points the optimised pilot opens first", c5o: "later phases",
    mapBtn: "Explore the full GIS map",
    timer: "walking", dist: "distance", from: "CBD station", to: "GIU (reference point)",
    persona: "Mariam, GIU student", personaTag: "Illustrative persona", quote: "“{walk} minutes in the sun, twice a day. By bike it would be {bike}.”",
    c6l: "Pillars rise over the 44 points: teal at the station, blue in the neighbourhood.",
  },
  solution: {
    kicker: "The solution",
    h: "Bikes first. Owners add supply. Riders rebalance.",
    steps: [
      { t: "Bikes first", p: "{bpp} bikes at each of the {points} points: {bikes} bikes. Ride the last stretch, then return the bike to any point, so no redistribution van is needed. Scooters come later, only inside campuses." },
      { t: "Owners add supply", p: "Verified owners add inspected bikes during set hours and earn {share}% of net ride revenue, with insurance. New owner bikes join once rides pass {gate} per vehicle a day." },
      { t: "Riders rebalance", p: "When one point runs empty and another overflows, riders earn HopPoints for moving a bike. Points are paid only after the delivery is verified." },
    ],
    hop: "+150 HopPoints",
    sim: "SIMULATED in the demo",
    scenes: { bikes: ["Monorail station", "RAILHOP point"] as [string, string], owners: ["Owner", "Inspected bike", "Owner's share"] as [string, string, string], hop: ["Full point", "Empty point"] as [string, string] },
  },
  app: {
    kicker: "The app",
    h: "Same student, same station, three options.",
    p: "A real web app, not a mock-up. It compares walking, biking and a ride-hail car on the real street network, books a bike with parking held at the other end, and shows operations the change at once.",
    demo: "DEMO MODE — NOT LIVE",
    open: "Open the app",
    ops: "Open the Ops dashboard",
    install: "Works on any phone; add it to your home screen to install.",
    car: "Ride-hail car about 50 EGP",
    shotsNote: "Screens from the app's own test run (simulated bikes and bookings).",
    steps: [
      ["Compare", "Search “GIU”: walk, bike or a ride-hail car (about 50 EGP, estimate), on real paths."],
      ["Conditions", "Close a road: the bike route turns red and says why."],
      ["Book & scan", "A 30-minute ride, parking held at the destination, QR unlock (simulated lock)."],
      ["Return", "Drop the bike at the GIU point: the Ops count updates live."],
      ["Owner mode", "“Your bike is on a ride”: earnings, never the rider's location."],
      ["Missions", "Move 1 bike from A to B: +150 HopPoints after verification."],
      ["EN ↔ AR", "Full Arabic, right to left."],
    ],
  },
  biz: {
    kicker: "Business model",
    h: "Honest numbers.",
    p: "Every figure below comes from the team business case (2 December 2026) and keeps its label.",
    fare: "Fare", fareF: "{first} EGP for the first km, then {per} EGP per km", km: "km", egp: "EGP", fareEx: "A {km} km ride costs", fareRef: "Reference study average: {ref} EGP",
    bike: "One bike", bikeCost: "cost a month", bikeBE: "rides a day to break even",
    ridesT: "Rides per bike per day", ridesBE: "Break-even", ridesBase: "Base case (5% capture)", ridesNacto: "NACTO average, station bikes",
    pl: "Monthly result by scenario", plFull: "Full network (bikes + scooters)", plBikes: "Bikes only",
    scen: { Low: "Low", Base: "Base", High: "High" },
    bikesOnly: "Bikes only, base case", perMonth: "EGP a month", payback: "payback in about {m} months",
    fullNet: "Full network, base case",
    uni: "One university contract closes the gap", uniP: "{n} students × {pass} EGP a month = {rev} EGP, more than the {gap} EGP monthly gap.",
    students: "students",
    rollout: "Rollout", gate: "Gate", capex: "Capex",
    risks: "Risks we track", kpis: "What we measure",
    capexOwner: "owner-funded",
    opt: {
      h: "From averages to a pilot that pays.",
      p: "We tested the business case against the real map, then let an optimiser choose where the first bikes go.",
      s1: "The business case, on averages", s1p: "Bikes only, base case: demand split evenly over 44 points at a flat 14.5 EGP fare.",
      s2: "The same 44 points on the real map", s2p: "Demand is concentrated: the top 7 stations hold {top7}% of it, El Musheer alone {musheer}%. Real point-to-point trips are short, so the average fare is about {fare} EGP, not 14.5.",
      s3: "The optimised pilot", s3p: "An optimiser (a MILP solved by HiGHS, proven optimal) picks {points} points at {stations} stations with {bikes} bikes for {capex} EGP.",
      perMonth: "EGP a month, base case", payback: "payback in about {m} months", capex: "capex", bikes: "bikes", points: "points",
      scen: "By scenario", sens: "If one bike can carry more rides", sensP: "The pilot's result depends on how many rides one bike can carry a day. 8 is our assumption; NACTO's station-bike average is 5.1.", sensL: "rides per bike per day",
      demandT: "Where the demand is", demandP: "Share of the line's modelled demand, by station. Gold: opened in the pilot.",
      ncT: "New Capital opens with a university", ncP: "The New Capital stations hold {nc}% of the demand. They open when a university signs: {n} students × {pass} EGP a month.",
      howT: "How the optimiser decides", howP: "It chooses which points open and how many bikes each gets, to make the most money a month: fares in, minus bike costs, minus {overhead} EGP overhead. The rules it must keep:",
      rules: ["Open {pmin} to {pmax} points", "Spend at most {capex} EGP on bikes ({price} EGP each)", "Put {bmin} to {bmax} bikes at each open point", "One bike carries at most {cap} rides a day (assumed)", "Riders are served only at open points, and pay for their real ride distance"],
    },
  },
  cta: {
    h: "Close the gap. Complete the journey.",
    p: "Try the guided demo of the app, or explore the full analysis map.",
    app: "Try the app", map: "Explore the map",
    team: "Team 10 · GIW26 · Track 1: Urban Mobility",
    credits: "Data and credits",
    creditList: [
      "Streets, stations, monorail track: © OpenStreetMap contributors (ODbL)",
      "Population: WorldPop; census counts; TfC survey (demand model)",
      "Buildings: GlobalBuildingAtlas (TUM), heights estimated",
      "Earth: NASA Blue Marble and Black Marble; satellites: NASA 3D Resources (Aqua, Suomi NPP)",
      "Satellite imagery in the city view: Esri World Imagery",
      "Ridership 8,000/day and capacity: Metro and Monorail chairman, July 2026",
      "Money figures: GIW26 Business Case (Station Hopper), Team 10, 2 Dec 2026",
    ],
    note: "Geography and analysis use real data. Bikes, bookings and HopPoints in the app are simulated and labelled. The opening dive video is an AI illustration.",
  },
  simple: {
    egypt: { k: "Cairo, Egypt", h: "A new monorail, {util}% full.", s: "About {riders} riders a day on a line built for {cap}." },
    line: { k: "22 stations · 54 km", h: "The train isn't the problem.", s: "The last kilometre is." },
    train: { k: "New Administrative Capital", h: "The train arrives.", s: "Real track, real buildings, real satellite imagery." },
    walk: { k: "The walk", h: "{min} minutes on foot.", s: "CBD station to GIU, in the sun. By bike: {bike} minutes." },
    catch: { k: "Catchment", h: "The circle lies.", s: "15 minutes of walking reaches only {share}% of the 1 km circle.", l: ["1 km circle", "out of reach"] },
    demand: { k: "Demand", h: "Where the people are.", s: "The taller the pillar, the more people who would ride." },
    streets: { k: "Real streets", h: "{line} m on the map. {bikeKm} km by bike.", s: "We plan on real streets, so the app never promises a route that doesn't exist.", l: ["straight line", "on foot", "by bike"] },
    points: { k: "Placement", h: "Earlier two-point layout", s: "Initial siting study. The launch plan below uses station hubs and multiple parking spots." },
    sol: ["{bikes} bikes at {points} points. Ride, then return to any point.", "Owners lend inspected bikes and earn {share}% of every ride.", "Move a bike to an empty point, earn HopPoints."],
    app: { h: "Same student. Three options.", p: "Walk, bike or a ride-hail car, on real streets. Book, scan, ride.", gis: "Open the GIS map" },
    biz: {
      k: "Business", h1: "From averages to a pilot that pays.", unit: "EGP a month",
      steps: ["Team business case, on averages", "The same 44 points, on the real map", "The pilot: 14 points, 45 bikes, incl. GIU"], passes: "+ ~{n} GIU student passes → ≈ +{v}",
      h2: "The pilot.", s2: "Six stations where the demand is, plus the link to GIU.", more: "8 stations", giu: "GIU link · backed by a student pass", giuCampus: "GIU Campus", cbd: "CBD Station", payback2: "≈ 1 year with the GIU passes",
      stats: ["points", "bikes", "EGP to start", "payback"], year: "≈ {m} months",
      h3: "How it grows.", grow: ["University deal", "12-point pilot", "Scooters on campus", "Owners add bikes"],
      growS: ["A campus signs first", "Six stations, 44 bikes", "Only inside campuses", "Asset-light growth"],
      uni: "{n} students × {pass} EGP a month opens the New Capital stations.",
      details: "Details: the numbers behind it", label: "Optimiser, base case",
    },
  },
  labels: { DERIVED: "DERIVED", OBSERVED: "OBSERVED", SIMULATED: "SIMULATED" },
  source: "Source",
};

type Copy = typeof en;

const ar: Copy = {
  dir: "rtl",
  nav: { story: "الحكاية", analysis: "التحليل", solution: "الحل", app: "التطبيق", business: "نموذج العمل", gis: "خريطة GIS", try: "جرّب التطبيق", lang: "EN", langLabel: "Switch to English" },
  hero: {
    kicker: "GIW26 · المسار 1: التنقل الحضري · الفريق 10",
    h1a: "نسدّ الفجوة.", h1b: "ونكمّل الرحلة.",
    lede: "RAILHOP يضع دراجات عند كل محطة من محطات مونوريل شرق النيل، حتى لا يبقى الكيلومتر الأخير سببًا لعدم ركوب القطار.",
    hint: "اسحب للتدوير · مرّر للنزول",
    sats: ["المباني", "الحرارة", "الشوارع"],
    satSrc: ["GlobalBuildingAtlas", "رصد الأرض", "OpenStreetMap"],
    cap: "ثلاثة أقمار صناعية ترمز لمصادر البيانات الثلاثة وراء كل خريطة هنا: المباني والحرارة والشوارع.",
  },
  egypt: {
    kicker: "القاهرة، مصر",
    h: "مونوريل جديد يسير شبه فارغ.",
    p: "يربط مونوريل شرق النيل شرق القاهرة بالعاصمة الإدارية الجديدة. افتُتح الخط كاملًا في {opened}، ويعمل من {hours}.",
    stations: "محطة", capacity: "سعة يومية", riders: "راكب يوميًا", used: "من السعة مستخدمة",
  },
  cairo: {
    kicker: "54.2 كم من المسار الحقيقي",
    h: "القطار ليس المشكلة. المشكلة في الكيلومتر الأخير.",
    p: "المحطات في أحياء جديدة واسعة. في R3 وحدها {units} وحدة ونحو {residents} ساكن، على بعد {walk} دقيقة سيرًا من المحطة. وفي الجامعة الأمريكية {auc} طالب، وفي الجامعة الألمانية الدولية {giu}.",
  },
  handoff: { ai: "رسم توضيحي بالذكاء الاصطناعي", title: "إلى مستوى الشارع.", sub: "من المدار إلى رصيف محطة حي المال والأعمال." },
  city: {
    loading: "جارٍ تحميل المدينة ثلاثية الأبعاد…",
    c0k: "مونوريل شرق النيل · العاصمة الجديدة", c0h: "القطار يصل.", c0p: "يسير المونوريل على مساره في OpenStreetMap. المباني بصماتها وارتفاعاتها حقيقية من GlobalBuildingAtlas، فوق صور Esri الفضائية.",
    c1k: "المشي", c1h: "{min} دقيقة سيرًا.", c1p: "من محطة حي المال والأعمال إلى الجامعة الألمانية الدولية {m} م على شبكة الشوارع الحقيقية: نحو {min} دقيقة بسرعة 4.8 كم/س. بعيد جدًا للمشي في الحر، وقريب جدًا لسيارة أجرة.",
    c1b: "بالدراجة على نفس الشوارع: {bike} دقيقة (15 كم/س، افتراض).",
    c2k: "نطاق الخدمة", c2h: "الدائرة تكذب. شبكة الشوارع لا تكذب.", c2p: "يرسم المخططون دائرة نصف قطرها 1 كم حول المحطة. بدلًا من ذلك، اتبع طالبة تخرج من محطة حي المال: ترتفع الحلقات مع مرور 5 و10 و15 و25 دقيقة من المشي الحقيقي. في 15 دقيقة تصل إلى {area} كم²، أي {share}% فقط من الدائرة. الجزء المخطط من الدائرة لا يصله أحد سيرًا.",
    c2l: ["دائرة 1 كم", "5 د", "10 د", "15 د", "25 د مشي"],
    c3k: "التحليل 1 / 3 · الطلب", c3h: "أين يسكن الناس.", c3p: "نموذج الطلب في RAILHOP (سكان WorldPop والتعداد، ومسح TfC) يقيّم {cells} منطقة صغيرة على طول الخط. كل عمود منطقة: كلما ارتفع، زاد عدد من سيستخدمون المحطة.", c3l: "ارتفاع العمود = وزن الطلب × 6 م",
    c4k: "التحليل 2 / 3 · الشوارع الحقيقية", c4h: "{line} م على الخريطة. {bikeKm} كم بالدراجة.", c4p: "من محطة حي المال إلى نقطة الحي، الخط المستقيم يقول {line} م. مشيًا تجعلها الشوارع {walk} م. وبالدراجة لا تُحسب إلا الشوارع المسموح فيها بالدراجات، فتصبح {bike} م. نخطط على الشوارع الحقيقية، فلا يعد التطبيق أبدًا بطريق غير موجود.",
    c4n: "الشوارع: OpenStreetMap. المسح الميداني يسبق أول رحلة محجوزة.", c4l: ["خط مستقيم", "مشيًا", "بالدراجة"],
    c5k: "التحليل 3 / 3 · المواقع", c5h: "44 نقطة. نقطتان لكل محطة.", c5p: "النقطة A عند مخرج المحطة على شبكة المشي. والنقطة B حيث يصل بحث التغطية القصوى على الطلب الحقيقي إلى أكبر عدد من الناس في نطاق 250 م، على بعد 5 إلى 25 دقيقة مشيًا.",
    c5a: "نقاط المحطات", c5b: "نقاط الأحياء", c5g: "الذهبي: النقاط الـ12 التي تفتحها التجربة المحسَّنة أولًا", c5o: "مراحل لاحقة",
    mapBtn: "استكشف خريطة التحليل كاملة",
    timer: "مشي", dist: "المسافة", from: "محطة حي المال", to: "الجامعة الألمانية (نقطة مرجعية)",
    persona: "مريم، طالبة في الجامعة الألمانية", personaTag: "شخصية توضيحية", quote: "«{walk} دقيقة في الشمس، مرتين في اليوم. بالدراجة ستكون {bike}.»",
    c6l: "أعمدة ترتفع فوق النقاط الـ44: الفيروزي عند المحطة، والأزرق في الحي.",
  },
  solution: {
    kicker: "الحل",
    h: "الدراجات أولًا. الملّاك يضيفون. الركاب يعيدون التوزيع.",
    steps: [
      { t: "الدراجات أولًا", p: "{bpp} دراجات في كل نقطة من {points} نقطة: {bikes} دراجة. اركب المسافة الأخيرة ثم أعد الدراجة إلى أي نقطة، فلا حاجة لسيارة إعادة توزيع. السكوتر لاحقًا وداخل الحرم الجامعي فقط." },
      { t: "الملّاك يضيفون", p: "ملّاك موثّقون يضيفون دراجات مفحوصة في ساعات محددة ويحصلون على {share}% من صافي إيراد الرحلات، مع تأمين. تنضم دراجات الملّاك حين تتجاوز الرحلات {gate} لكل مركبة يوميًا." },
      { t: "الركاب يعيدون التوزيع", p: "حين تفرغ نقطة وتمتلئ أخرى، يكسب الركاب نقاط HopPoints مقابل نقل دراجة، ولا تُصرف إلا بعد التحقق من التسليم." },
    ],
    hop: "+150 HopPoints",
    sim: "محاكاة في العرض",
    scenes: { bikes: ["محطة المونوريل", "نقطة RAILHOP"] as [string, string], owners: ["المالك", "دراجة مفحوصة", "حصة المالك"] as [string, string, string], hop: ["نقطة ممتلئة", "نقطة فارغة"] as [string, string] },
  },
  app: {
    kicker: "التطبيق",
    h: "نفس الطالب، نفس المحطة، ثلاثة خيارات.",
    p: "تطبيق ويب حقيقي وليس نموذجًا. يقارن المشي والدراجة وسيارة الأجرة عبر التطبيقات على شبكة الشوارع الحقيقية، ويحجز دراجة مع موقف محجوز في الطرف الآخر، ويُظهر التغيير للتشغيل فورًا.",
    demo: "وضع العرض — ليس مباشرًا",
    open: "افتح التطبيق",
    ops: "افتح لوحة التشغيل",
    install: "يعمل على أي هاتف؛ أضفه إلى الشاشة الرئيسية لتثبيته.",
    car: "سيارة أجرة نحو 50 جنيهًا",
    shotsNote: "شاشات من اختبار التطبيق نفسه (دراجات وحجوزات محاكاة).",
    steps: [
      ["قارن", "ابحث عن «GIU»: مشي أو دراجة أو سيارة أجرة (نحو 50 جنيهًا، تقدير)، على مسارات حقيقية."],
      ["الظروف", "أغلق طريقًا: يتحول مسار الدراجة للأحمر ويوضح السبب."],
      ["احجز وامسح", "رحلة 30 دقيقة، موقف محجوز عند الوصول، فتح بالـQR (قفل محاكى)."],
      ["أعد الدراجة", "اتركها عند نقطة الجامعة: يتحدث عدد التشغيل فورًا."],
      ["وضع المالك", "«دراجتك في رحلة»: الأرباح، دون موقع الراكب أبدًا."],
      ["المهام", "انقل دراجة من A إلى B: ‎+150 HopPoints بعد التحقق."],
      ["EN ↔ عربي", "عربي كامل من اليمين لليسار."],
    ],
  },
  biz: {
    kicker: "نموذج العمل",
    h: "أرقام صادقة.",
    p: "كل رقم هنا من دراسة الجدوى الخاصة بالفريق (2 ديسمبر 2026) ومعه تصنيفه.",
    fare: "الأجرة", fareF: "{first} جنيه لأول كم، ثم {per} جنيه لكل كم", km: "كم", egp: "جنيه", fareEx: "رحلة {km} كم تكلف", fareRef: "متوسط الدراسة المرجعية: {ref} جنيه",
    bike: "دراجة واحدة", bikeCost: "تكلفة شهرية", bikeBE: "رحلة يوميًا لنقطة التعادل",
    ridesT: "رحلات لكل دراجة يوميًا", ridesBE: "التعادل", ridesBase: "الحالة الأساسية (استقطاب 5%)", ridesNacto: "متوسط NACTO، دراجات المحطات",
    pl: "النتيجة الشهرية حسب السيناريو", plFull: "الشبكة كاملة (دراجات + سكوتر)", plBikes: "دراجات فقط",
    scen: { Low: "منخفض", Base: "أساسي", High: "مرتفع" },
    bikesOnly: "دراجات فقط، الحالة الأساسية", perMonth: "جنيه شهريًا", payback: "استرداد في نحو {m} شهرًا",
    fullNet: "الشبكة كاملة، الحالة الأساسية",
    uni: "عقد جامعة واحد يسد الفجوة", uniP: "{n} طالبًا × {pass} جنيه شهريًا = {rev} جنيه، أكثر من الفجوة الشهرية {gap} جنيه.",
    students: "طالب",
    rollout: "خطة الإطلاق", gate: "شرط الانتقال", capex: "الاستثمار",
    risks: "مخاطر نتابعها", kpis: "ما نقيسه",
    capexOwner: "بتمويل الملّاك",
    opt: {
      h: "من المتوسطات إلى تجربة تربح.",
      p: "اختبرنا دراسة الجدوى على الخريطة الحقيقية، ثم تركنا أداة التحسين تختار أين تبدأ الدراجات.",
      s1: "دراسة الجدوى، على المتوسطات", s1p: "دراجات فقط، الحالة الأساسية: الطلب موزع بالتساوي على 44 نقطة بأجرة ثابتة 14.5 جنيه.",
      s2: "نفس الـ44 نقطة على الخريطة الحقيقية", s2p: "الطلب متركز: أعلى 7 محطات تحمل {top7}% منه، والمشير وحدها {musheer}%. والرحلات الحقيقية بين النقاط قصيرة، فمتوسط الأجرة نحو {fare} جنيه لا 14.5.",
      s3: "التجربة المحسَّنة", s3p: "أداة تحسين (برمجة خطية صحيحة يحلها HiGHS، والحل مثبت أنه الأمثل) تختار {points} نقطة في {stations} محطات بـ{bikes} دراجة مقابل {capex} جنيه.",
      perMonth: "جنيه شهريًا، الحالة الأساسية", payback: "استرداد في نحو {m} شهرًا", capex: "الاستثمار", bikes: "دراجة", points: "نقطة",
      scen: "حسب السيناريو", sens: "لو حملت الدراجة رحلات أكثر", sensP: "نتيجة التجربة تعتمد على عدد الرحلات التي تحملها الدراجة يوميًا. افتراضنا 8؛ ومتوسط NACTO لدراجات المحطات 5.1.", sensL: "رحلة لكل دراجة يوميًا",
      demandT: "أين الطلب", demandP: "حصة كل محطة من الطلب المقدَّر على الخط. الذهبي: يُفتتح في التجربة.",
      ncT: "العاصمة الجديدة تبدأ مع جامعة", ncP: "محطات العاصمة الجديدة تحمل {nc}% من الطلب. تُفتتح حين توقّع جامعة: {n} طالبًا × {pass} جنيه شهريًا.",
      howT: "كيف تقرر أداة التحسين", howP: "تختار أي النقاط تُفتح وكم دراجة في كل منها، لتحقيق أعلى صافٍ شهري: الأجرة ناقص تكاليف الدراجات ناقص {overhead} جنيه مصاريف عامة. القواعد التي تلتزم بها:",
      rules: ["فتح {pmin} إلى {pmax} نقطة", "إنفاق {capex} جنيه كحد أقصى على الدراجات ({price} جنيه للواحدة)", "من {bmin} إلى {bmax} دراجات في كل نقطة مفتوحة", "الدراجة تحمل {cap} رحلات يوميًا كحد أقصى (افتراض)", "الخدمة فقط عند النقاط المفتوحة، والراكب يدفع مسافته الحقيقية"],
    },
  },
  cta: {
    h: "نسدّ الفجوة. ونكمّل الرحلة.",
    p: "جرّب العرض الموجَّه للتطبيق، أو استكشف خريطة التحليل كاملة.",
    app: "جرّب التطبيق", map: "استكشف الخريطة",
    team: "الفريق 10 · GIW26 · المسار 1: التنقل الحضري",
    credits: "البيانات والمصادر",
    creditList: en_credits(),
    note: "الجغرافيا والتحليل من بيانات حقيقية. الدراجات والحجوزات وHopPoints في التطبيق محاكاة ومعلَّمة. فيديو النزول الافتتاحي رسم توضيحي بالذكاء الاصطناعي.",
  },
  simple: {
    egypt: { k: "القاهرة، مصر", h: "مونوريل جديد، ممتلئ {util}% فقط.", s: "نحو {riders} راكب يوميًا على خط بُني لـ{cap}." },
    line: { k: "22 محطة · 54 كم", h: "القطار ليس المشكلة.", s: "المشكلة في الكيلومتر الأخير." },
    train: { k: "العاصمة الإدارية الجديدة", h: "القطار يصل.", s: "مسار حقيقي، ومبانٍ حقيقية، وصور فضائية حقيقية." },
    walk: { k: "المشي", h: "{min} دقيقة سيرًا.", s: "من محطة حي المال إلى الجامعة الألمانية، تحت الشمس. بالدراجة: {bike} دقيقة." },
    catch: { k: "نطاق الخدمة", h: "الدائرة تكذب.", s: "15 دقيقة من المشي تصل إلى {share}% فقط من دائرة الكيلومتر.", l: ["دائرة 1 كم", "خارج الوصول"] },
    demand: { k: "الطلب", h: "أين يسكن الناس.", s: "كلما ارتفع العمود، زاد من سيركب." },
    streets: { k: "الشوارع الحقيقية", h: "{line} م على الخريطة. {bikeKm} كم بالدراجة.", s: "نخطط على الشوارع الحقيقية، فلا يعد التطبيق بطريق غير موجود.", l: ["خط مستقيم", "مشيًا", "بالدراجة"] },
    points: { k: "المواقع", h: "التصميم الأولي لنقاط الركن", s: "دراسة اختيار المواقع الأولى. تعتمد خطة الإطلاق التالية على عدة نقاط ركن لكل محطة." },
    sol: ["{bikes} دراجة في {points} نقطة. اركب ثم أعدها لأي نقطة.", "الملّاك يعيرون دراجات مفحوصة ويكسبون {share}% من كل رحلة.", "انقل دراجة إلى نقطة فارغة واكسب HopPoints."],
    app: { h: "نفس الطالب. ثلاثة خيارات.", p: "مشي أو دراجة أو سيارة أجرة، على شوارع حقيقية. احجز، امسح، اركب.", gis: "افتح خريطة GIS" },
    biz: {
      k: "نموذج العمل", h1: "من المتوسطات إلى تجربة تربح.", unit: "جنيه شهريًا",
      steps: ["دراسة جدوى الفريق، على المتوسطات", "نفس الـ44 نقطة على الخريطة الحقيقية", "التجربة: 14 نقطة و45 دراجة، ومعها الجامعة الألمانية"], passes: "+ نحو {n} اشتراك طلابي في الجامعة الألمانية ← ≈ +{v}",
      h2: "التجربة.", s2: "ست محطات حيث الطلب، ومعها الوصلة إلى الجامعة الألمانية.", more: "8 محطات", giu: "وصلة الجامعة الألمانية · يدعمها اشتراك طلابي", giuCampus: "حرم الجامعة الألمانية", cbd: "محطة حي المال", payback2: "≈ سنة مع اشتراكات الجامعة",
      stats: ["نقطة", "دراجة", "جنيه للبداية", "الاسترداد"], year: "≈ {m} شهرًا",
      h3: "كيف ننمو.", grow: ["اتفاق مع جامعة", "تجربة 12 نقطة", "سكوتر داخل الحرم", "الملّاك يضيفون دراجات"],
      growS: ["جامعة توقّع أولًا", "ست محطات، 44 دراجة", "داخل الحرم الجامعي فقط", "نمو بأصول خفيفة"],
      uni: "{n} طالبًا × {pass} جنيه شهريًا تفتح محطات العاصمة الجديدة.",
      details: "التفاصيل: الأرقام وراء ذلك", label: "أداة التحسين، الحالة الأساسية",
    },
  },
  labels: { DERIVED: "مشتق", OBSERVED: "مرصود", SIMULATED: "محاكاة" },
  source: "المصدر",
};

function en_credits() {
  return [
    "الشوارع والمحطات ومسار المونوريل: © مساهمو OpenStreetMap (ODbL)",
    "السكان: WorldPop، التعداد، مسح TfC (نموذج الطلب)",
    "المباني: GlobalBuildingAtlas (TUM)، الارتفاعات تقديرية",
    "الأرض: NASA Blue Marble وBlack Marble؛ الأقمار: NASA 3D Resources (Aqua، Suomi NPP)",
    "الصور الفضائية في عرض المدينة: Esri World Imagery",
    "الركاب 8,000 يوميًا والسعة: رئيس هيئة المترو والمونوريل، يوليو 2026",
    "الأرقام المالية: دراسة جدوى GIW26 (Station Hopper)، الفريق 10، 2 ديسمبر 2026",
  ];
}

export const COPY: Record<Lang, Copy> = { en, ar };
export type { Copy };
