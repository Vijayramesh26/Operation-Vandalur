// Operation Vandalur: Tiger Escape — MVP
// Top-down 2D. Track the escaped tiger at night, keep villagers safe,
// sedate it with the right dose and bring it back alive.

const cvs = document.getElementById('game');
const ctx = cvs.getContext('2d');
const fog = document.createElement('canvas');
const fctx = fog.getContext('2d');
let VW, VH, SCALE = 1;
// Small screens (phones) render at a larger virtual size and are shown scaled down,
// so the UI keeps its layout. SCALE converts screen (CSS) pixels to canvas pixels.
function resize() {
  SCALE = Math.max(1, 600 / innerHeight, 1000 / innerWidth);
  VW = cvs.width = fog.width = Math.round(innerWidth * SCALE);
  VH = cvs.height = fog.height = Math.round(innerHeight * SCALE);
  cvs.style.width = innerWidth + 'px'; cvs.style.height = innerHeight + 'px';
}
addEventListener('resize', resize);
resize();

const FONT = '"Noto Sans Tamil", "Latha", sans-serif';
// Real tiger photos (CC0, Wikimedia Commons) for menus, news and cutscenes.
// Until one has loaded, photo() returns null and the drawn version is used.
const PHOTOS = {};
for (const n of ['water', 'sleeping', 'snarl', 'zoo', 'cub']) {
  const im = new Image(); im.onload = () => { im.ok = true; }; im.src = `assets/photos/tiger-${n}.jpg`; PHOTOS[n] = im;
}
const photo = n => (PHOTOS[n].ok ? PHOTOS[n] : null);
// The player's name as the forest officer, asked once and kept in localStorage.
let officerName = '';
try { officerName = localStorage.getItem('tigerOfficer') || ''; } catch (e) { /* storage blocked */ }
const OFFICER = () => (officerName ? `Officer ${officerName}` : 'the officer');
const named = s => (officerName ? s.replace(/\b[Oo]fficer([,!.])/g, `Officer ${officerName}$1`) : s);
let nameBox = null;
function askName(then) {
  if (nameBox) return;
  nameBox = document.createElement('div');
  nameBox.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);z-index:20;font-family:"Noto Sans Tamil",sans-serif';
  nameBox.innerHTML = `<form style="background:#10200c;border:2px solid #d4af37;padding:22px 26px;max-width:90vw;color:#fff;text-align:center">
    <div style="color:#ff9800;font-weight:bold;font-size:20px">FOREST OFFICER</div>
    <div style="color:#ffd5d5;font-size:15px;margin:4px 0 14px">உங்கள் பெயர் என்ன, அதிகாரி?</div>
    <div style="font-size:15px;margin-bottom:10px">Enter your name</div>
    <input maxlength="16" autocomplete="off" style="font-size:20px;padding:8px 10px;width:230px;max-width:70vw;border:2px solid #ff9800;background:#fff;color:#111">
    <div style="margin-top:14px"><button style="font-size:17px;font-weight:bold;padding:8px 26px;background:#ff9800;border:0;color:#111;cursor:pointer">OK</button></div></form>`;
  const form = nameBox.querySelector('form'), input = nameBox.querySelector('input');
  input.value = officerName;
  const close = () => { nameBox.remove(); nameBox = null; if (then) then(); };
  form.onsubmit = e => {
    e.preventDefault();
    officerName = input.value.replace(/[^\p{L}\p{M} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    try { localStorage.setItem('tigerOfficer', officerName); } catch (err) { /* storage blocked */ }
    close();
  };
  input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') close(); };
  document.body.appendChild(nameBox);
  setTimeout(() => input.focus(), 50);
}
const OFFICER_BTN = () => ({ x: VW - 290, y: 18, w: 270, h: 38 });
const DOSES = [null, { name: 'LOW', amt: 25 }, { name: 'MED', amt: 45 }, { name: 'HIGH', amt: 70 }];
const SLEEP_AT = 100;
const EDGE = 110; // the tiger never goes closer than this to the edge of the map
const OUT = 450; // scenery drawn beyond the map edge (nobody can walk there)
const OVERDOSE_AT = 150;
const MAX_BARRICADES = 4;

// ---------- levels ----------
const LEVELS = [
  {
    name: 'Vandalur Forest', ta: 'வண்டலூர் காடு', place: 'Vandalur forest', placeTa: 'வண்டலூர் காட்டில்',
    world: { w: 2400, h: 1800 }, zoo: { x: 80, y: 80, w: 420, h: 300 },
    village: { x: 1900, y: 1300 }, villageR: 280, houses: 8, villagers: 10, bus: { x: 2260, y: 1660 },
    lakes: [{ x: 900, y: 1380, r: 190 }],
    roads: [{ x: 0, y: 880, w: 2400, h: 70 }, { x: 1480, y: 0, w: 70, h: 1800 }],
    trees: 170, start: { x: 300, y: 460 }, tigerStart: { x: 560, y: 300 },
    torch: 230, darts: 6, panicRate: 6, sedDecay: 3, corner: 0.6, fleeSpeed: 175,
    news: [['Tiger escapes from Vandalur Zoo! Forest Dept on high alert', 'வண்டலூர் பூங்காவில் இருந்து புலி தப்பியது! வனத்துறை உஷார்']],
    brief: [
      ['Fellow citizens, tiger T37 has escaped from Vandalur Zoo tonight.',
       'அன்பார்ந்த மக்களே, இன்றிரவு வண்டலூர் பூங்காவில் இருந்து T37 என்ற புலி தப்பியுள்ளது.'],
      ['I have ordered a special task force of the Forest Department and Police.',
       'வனத்துறை மற்றும் காவல்துறை சிறப்புப் படை அமைக்க உத்தரவிட்டுள்ளேன்.'],
      ['Officer, keep the villagers safe. Evacuate them if the tiger comes close.',
       'அதிகாரியே, கிராம மக்களை பாதுகாப்பாக வைத்திருங்கள். புலி நெருங்கினால் வெளியேற்றுங்கள்.'],
      ['No harm to the people, no harm to the tiger. Bring it back safely!',
       'மக்களுக்கும் புலிக்கும் எந்த தீங்கும் வரக்கூடாது. புலியை பத்திரமாக மீட்டு வாருங்கள்!'],
    ],
  },
  {
    name: 'Kelambakkam Road', ta: 'கேளம்பாக்கம் சாலை', place: 'Kelambakkam Road', placeTa: 'கேளம்பாக்கம் சாலையில்',
    world: { w: 2600, h: 1800 }, traffic: true,
    village: { x: 2150, y: 420 }, villageR: 220, houses: 6, villagers: 8, bus: { x: 2480, y: 120 },
    lakes: [{ x: 500, y: 1450, r: 160 }],
    roads: [{ x: 0, y: 820, w: 2600, h: 110 }, { x: 1300, y: 0, w: 80, h: 1800 }],
    trees: 190, start: { x: 200, y: 1100 }, tigerStart: { x: 700, y: 500 },
    torch: 210, darts: 6, panicRate: 6, sedDecay: 3, corner: 0.6, fleeSpeed: 175,
    news: [['Tiger breaks free again near Kelambakkam Road!', 'கேளம்பாக்கம் சாலை அருகே புலி மீண்டும் தப்பியது!']],
    brief: [
      ['During transport back, the tiger broke free near Kelambakkam Road!',
       'திரும்ப கொண்டு செல்லும் வழியில், கேளம்பாக்கம் சாலை அருகே புலி தப்பியது!'],
      ['Heavy traffic on the highway. Use police barricades to stop vehicles.',
       'நெடுஞ்சாலையில் அதிக போக்குவரத்து. வாகனங்களை நிறுத்த போலீஸ் தடுப்புகளை பயன்படுத்துங்கள்.'],
      ['Do not let any vehicle hit the tiger!',
       'எந்த வாகனமும் புலியை மோதக்கூடாது!'],
    ],
  },
  {
    rain: true, name: 'Guduvanchery Village', ta: 'கூடுவாஞ்சேரி கிராமம்', place: 'Guduvanchery', placeTa: 'கூடுவாஞ்சேரியில்',
    world: { w: 2400, h: 1800 }, curious: true,
    village: { x: 1350, y: 850 }, villageR: 430, houses: 16, villagers: 18, bus: { x: 2280, y: 1515 },
    lakes: [{ x: 380, y: 380, r: 140 }],
    roads: [{ x: 0, y: 1480, w: 2400, h: 70 }],
    trees: 140, start: { x: 150, y: 1650 }, tigerStart: { x: 350, y: 1000 },
    torch: 230, darts: 7, panicRate: 5, sedDecay: 3, corner: 0.6, fleeSpeed: 175,
    news: [['Tiger enters Guduvanchery village — crowds gather', 'கூடுவாஞ்சேரி கிராமத்தில் புலி — மக்கள் கூட்டம்']],
    brief: [
      ['The tiger has entered Guduvanchery village!',
       'புலி கூடுவாஞ்சேரி கிராமத்திற்குள் நுழைந்துவிட்டது!'],
      ['People are gathering to film it on their phones. This is dangerous.',
       'மக்கள் செல்போனில் படம் பிடிக்க கூடுகிறார்கள். இது ஆபத்தானது.'],
      ['Evacuate the crowd before panic spreads!',
       'பதற்றம் பரவுவதற்கு முன் கூட்டத்தை வெளியேற்றுங்கள்!'],
    ],
  },
  {
    name: 'GST Road Railway Line', ta: 'ஜி.எஸ்.டி சாலை ரயில் பாதை', place: 'the railway line', placeTa: 'ரயில் பாதை அருகே',
    world: { w: 2600, h: 1800 }, rail: { y: 860, h: 70, every: 20 },
    village: { x: 1950, y: 420 }, villageR: 260, houses: 8, villagers: 10, bus: { x: 2470, y: 140 },
    lakes: [{ x: 2050, y: 1300, r: 160 }],
    roads: [{ x: 0, y: 1560, w: 2600, h: 70 }],
    trees: 170, start: { x: 250, y: 1400 }, tigerStart: { x: 900, y: 1250 },
    torch: 230, darts: 6, panicRate: 6, sedDecay: 3, corner: 0.6, fleeSpeed: 175,
    news: [['Tiger spotted near GST Road railway line', 'ஜி.எஸ்.டி சாலை ரயில் பாதை அருகே புலி']],
    brief: [
      ['The tiger is heading toward the railway line near GST Road.',
       'ஜி.எஸ்.டி சாலை அருகே உள்ள ரயில் பாதையை நோக்கி புலி செல்கிறது.'],
      ['Trains pass frequently. Listen for the horn!',
       'ரயில்கள் அடிக்கடி செல்கின்றன. ஹாரன் சத்தத்தை கவனியுங்கள்!'],
      ['Keep the tiger off the tracks when a train comes.',
       'ரயில் வரும்போது புலியை தண்டவாளத்தில் இருந்து விலக்கி வையுங்கள்.'],
    ],
  },
  {
    rain: true, name: 'Lake & Marsh', ta: 'ஏரி சதுப்பு நிலம்', place: 'the lake', placeTa: 'ஏரிக்கரையில்',
    world: { w: 2600, h: 2000 }, swim: true,
    village: { x: 2200, y: 330 }, villageR: 220, houses: 6, villagers: 8, bus: { x: 2515, y: 120 },
    lakes: [{ x: 1300, y: 1000, r: 360 }, { x: 1650, y: 760, r: 220 }, { x: 950, y: 1260, r: 200 }],
    marsh: [{ x: 650, y: 650, r: 260 }, { x: 1950, y: 1450, r: 280 }, { x: 1250, y: 1560, r: 200 }, { x: 700, y: 1650, r: 180 }],
    roads: [{ x: 2480, y: 0, w: 70, h: 2000 }],
    trees: 150, start: { x: 200, y: 1880 }, tigerStart: { x: 800, y: 1450 },
    torch: 220, darts: 8, panicRate: 6, sedDecay: 5, corner: 0.35, fleeSpeed: 195,
    news: [['Tiger hides in lake marshes — search operation begins', 'ஏரி சதுப்பில் பதுங்கிய புலி — தேடுதல் நடவடிக்கை தொடக்கம்']],
    brief: [
      ['The tiger is hiding in the lake marshes.',
       'புலி ஏரி சதுப்பு நிலத்தில் பதுங்கியுள்ளது.'],
      ['It can swim across the lake, but you cannot. The marsh will slow you down.',
       'புலி ஏரியை நீந்திக் கடக்கும், உங்களால் முடியாது. சதுப்பு நிலம் உங்களை மெதுவாக்கும்.'],
      ['This tiger is angry and wakes faster. You have 8 darts. Good luck, officer!',
       'இந்தப் புலி கோபமாக உள்ளது, விரைவில் மயக்கம் தெளியும். உங்களிடம் 8 ஊசிகள் உள்ளன. வாழ்த்துக்கள் அதிகாரியே!'],
    ],
  },
  {
    name: 'Mudumalai Tiger Reserve', ta: 'முதுமலை புலிகள் காப்பகம்', place: 'Mudumalai', placeTa: 'முதுமலையில்',
    world: { w: 2600, h: 2000 }, elephants: { count: 5, x: 1300, y: 600 }, houseTypes: ['thatch', 'thatch', 'tile'],
    village: { x: 2250, y: 1650 }, villageR: 200, houses: 5, villagers: 6, bus: { x: 2500, y: 1920 },
    lakes: [{ x: 900, y: 480, r: 150 }],
    roads: [{ x: 0, y: 1000, w: 2600, h: 60 }],
    trees: 300, start: { x: 150, y: 1120 }, tigerStart: { x: 700, y: 1500 },
    torch: 190, fogAlpha: 0.95, darts: 6, panicRate: 6, sedDecay: 3, corner: 0.5, fleeSpeed: 180,
    news: [['Tiger enters Mudumalai — wild elephant herd nearby', 'முதுமலையில் புலி — அருகில் காட்டு யானைக் கூட்டம்']],
    brief: [
      ['The tiger has reached Mudumalai Tiger Reserve in the Nilgiris.',
       'புலி நீலகிரி முதுமலை புலிகள் காப்பகத்தை அடைந்துள்ளது.'],
      ['The jungle is dense and dark. A wild elephant herd is moving nearby.',
       'காடு அடர்ந்து இருட்டாக உள்ளது. அருகில் காட்டு யானைக் கூட்டம் நகர்கிறது.'],
      ['Stay away from the elephants and protect the tribal hamlet.',
       'யானைகளிடமிருந்து விலகி இருங்கள். பழங்குடி கிராமத்தை பாதுகாருங்கள்.'],
    ],
  },
  {
    name: 'Ooty Tea Estate', ta: 'ஊட்டி தேயிலைத் தோட்டம்', place: 'the tea estate', placeTa: 'தேயிலைத் தோட்டத்தில்',
    world: { w: 2600, h: 1800 }, mist: true, houseTypes: ['tile', 'concrete'],
    tea: [{ x: 160, y: 120, w: 920, h: 640 }, { x: 1300, y: 120, w: 900, h: 640 }, { x: 160, y: 1040, w: 880, h: 640 }, { x: 1300, y: 1040, w: 700, h: 640 }],
    village: { x: 2350, y: 1400 }, villageR: 200, houses: 6, villagers: 10, bus: { x: 2500, y: 1720 },
    lakes: [],
    roads: [{ x: 0, y: 860, w: 2600, h: 60 }, { x: 1160, y: 0, w: 60, h: 1800 }],
    trees: 70, start: { x: 120, y: 960 }, tigerStart: { x: 700, y: 420 },
    torch: 180, fogAlpha: 0.95, darts: 6, panicRate: 6, sedDecay: 3, corner: 0.6, fleeSpeed: 175,
    crowd: 'Workers', crowdWhere: 'estate',
    news: [['Tiger spotted in Ooty tea estate — workers alerted', 'ஊட்டி தேயிலைத் தோட்டத்தில் புலி — தொழிலாளர்களுக்கு எச்சரிக்கை']],
    brief: [
      ['Misty night at an Ooty tea estate. The tiger is hiding between the tea rows.',
       'ஊட்டி தேயிலைத் தோட்டத்தில் பனிமூட்டமான இரவு. புலி தேயிலைச் செடிகளுக்கு இடையே பதுங்கியுள்ளது.'],
      ['The mist cuts your vision and the tea bushes slow you down.',
       'பனிமூட்டம் பார்வையை குறைக்கும், தேயிலைச் செடிகள் உங்களை மெதுவாக்கும்.'],
      ['Use the drone, follow the pugmarks and protect the estate workers!',
       'ட்ரோனையும் கால்தடங்களையும் பயன்படுத்துங்கள். தோட்டத் தொழிலாளர்களைப் பாதுகாருங்கள்!'],
    ],
  },
  {
    rain: true, name: 'OMR IT Corridor', ta: 'ஓ.எம்.ஆர் ஐ.டி வழித்தடம்', place: 'OMR', placeTa: 'ஓ.எம்.ஆர்-ல்',
    world: { w: 2600, h: 1800 }, traffic: true, curious: true, streetLights: true, palms: false,
    buildings: [
      { x: 120, y: 150, w: 300, h: 220, name: 'TECH PARK 1' }, { x: 500, y: 110, w: 320, h: 300, name: 'SOFTWARE TOWER' },
      { x: 1060, y: 140, w: 260, h: 260, name: 'TECH PARK 2' }, { x: 1420, y: 160, w: 300, h: 220, name: 'DATA CENTRE' },
      { x: 1960, y: 120, w: 260, h: 300, name: 'IT TOWER' }, { x: 2300, y: 200, w: 230, h: 220, name: 'TECH PARK 3' },
      { x: 150, y: 1100, w: 280, h: 260, name: 'CAMPUS A' }, { x: 1080, y: 1130, w: 300, h: 250, name: 'CAMPUS B' },
      { x: 1960, y: 1100, w: 300, h: 240, name: 'CAMPUS C' }, { x: 2320, y: 1400, w: 200, h: 300, name: 'HOSTEL' },
    ],
    village: { x: 1500, y: 1550 }, villageR: 200, houses: 0, villagers: 14, bus: { x: 600, y: 1650 },
    lakes: [{ x: 520, y: 1520, r: 100 }],
    roads: [{ x: 0, y: 840, w: 2600, h: 120 }, { x: 900, y: 0, w: 80, h: 1800 }, { x: 1800, y: 0, w: 80, h: 1800 }],
    trees: 60, start: { x: 100, y: 1010 }, tigerStart: { x: 2200, y: 650 },
    torch: 230, fogAlpha: 0.86, darts: 7, panicRate: 5, sedDecay: 3, corner: 0.6, fleeSpeed: 180,
    crowd: 'Crowd', crowdWhere: 'IT corridor',
    news: [['Tiger on OMR! IT employees asked to stay indoors', 'ஓ.எம்.ஆர்-ல் புலி! ஐ.டி ஊழியர்கள் உள்ளேயே இருக்க அறிவுறுத்தல்']],
    brief: [
      ['The tiger has wandered into the OMR IT Corridor!',
       'புலி ஓ.எம்.ஆர் ஐ.டி வழித்தடத்திற்குள் நுழைந்துவிட்டது!'],
      ['Night-shift workers are coming out to film it, and OMR traffic is heavy.',
       'இரவுப் பணி ஊழியர்கள் படம் பிடிக்க வெளியே வருகிறார்கள். ஓ.எம்.ஆர்-ல் போக்குவரத்து அதிகம்.'],
      ['Put barricades on the roads and keep the crowd safe.',
       'சாலைகளில் தடுப்புகள் வைத்து மக்களை பாதுகாப்பாக வையுங்கள்.'],
    ],
  },
  {
    name: 'Marina Beach (Final)', ta: 'மெரினா கடற்கரை (இறுதி)', place: 'Marina Beach', placeTa: 'மெரினா கடற்கரையில்',
    world: { w: 2600, h: 1800 }, traffic: true, curious: true, streetLights: true,
    sea: { x: 2050 }, sand: { x: 1470, y: 0, w: 580, h: 1800 }, lighthouse: { x: 1640, y: 260 },
    houseTypes: ['stall'], houseSize: { w: 54, h: 40 },
    buildings: [
      { x: 150, y: 150, w: 300, h: 250, name: 'HERITAGE HALL' }, { x: 600, y: 200, w: 350, h: 220, name: 'UNIVERSITY' },
      { x: 1000, y: 120, w: 260, h: 300, name: 'MUSEUM' }, { x: 200, y: 1200, w: 320, h: 260, name: 'OFFICE' },
      { x: 720, y: 1300, w: 300, h: 250, name: 'COLLEGE' },
    ],
    village: { x: 1790, y: 1000 }, villageR: 220, houses: 9, villagers: 22, bus: { x: 1760, y: 1720 },
    lakes: [],
    roads: [{ x: 1350, y: 0, w: 110, h: 1800 }],
    trees: 80, start: { x: 200, y: 850 }, tigerStart: { x: 1000, y: 800 },
    torch: 230, fogAlpha: 0.88, darts: 8, panicRate: 5, sedDecay: 4, corner: 0.45, fleeSpeed: 190,
    crowd: 'Beach crowd', crowdWhere: 'beach',
    news: [['Tiger at Marina Beach! Police clear the crowds', 'மெரினா கடற்கரையில் புலி! கூட்டத்தை கலைக்கும் போலீஸ்']],
    brief: [
      ['Final mission: the tiger has reached Marina Beach!',
       'இறுதிப் பணி: புலி மெரினா கடற்கரையை அடைந்துவிட்டது!'],
      ['The beach is crowded. The lighthouse beam will help you spot the tiger.',
       'கடற்கரையில் கூட்டம் அதிகம். கலங்கரை விளக்கின் ஒளி புலியைக் கண்டுபிடிக்க உதவும்.'],
      ['Stop the traffic, clear the crowd and bring the tiger home. Tamil Nadu is watching!',
       'போக்குவரத்தை நிறுத்துங்கள், கூட்டத்தை கலையுங்கள், புலியை பத்திரமாக கொண்டு வாருங்கள். தமிழ்நாடே பார்க்கிறது!'],
    ],
  },
];
let L, levelIdx = 0, unlocked = 1, endless = null, endlessSel = false, endlessBest = 0;
try { endlessBest = +localStorage.getItem('tigerEndlessBest') || 0; } catch (e) { /* storage blocked */ }
let WORLD, ZOO, VILLAGE, VILLAGE_R, BUS, LAKES, MARSH, ROADS, RAIL, TORCH_R, MAX_DARTS;
let BUILDINGS = [], TEA = [], SEA = null, LIGHTHOUSE = null;
try { unlocked = clampInt(+localStorage.getItem('tigerUnlocked') || 1, 1, LEVELS.length); } catch (e) { /* storage blocked */ }
function clampInt(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.floor(v))); }
function loadLevel(i, lv) {
  if (!lv) endless = null; // a story level ends any endless run
  levelIdx = i; L = lv || LEVELS[i];
  WORLD = L.world; ZOO = L.zoo || null; VILLAGE = L.village; VILLAGE_R = L.villageR; BUS = L.bus;
  LAKES = L.lakes; MARSH = L.marsh || []; ROADS = L.roads; RAIL = L.rail || null;
  TORCH_R = L.torch; MAX_DARTS = L.darts;
  BUILDINGS = L.buildings || []; TEA = L.tea || []; SEA = L.sea || null; LIGHTHOUSE = L.lighthouse || null;
}
loadLevel(0);
const inRail = (y, pad = 0) => RAIL && y > RAIL.y - pad && y < RAIL.y + RAIL.h + pad;
const BARRICADE_LEN = 110;

// ---------- sound (synthesized with Web Audio, no files) ----------
let actx = null, muted = false;
function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
// Output chain: everything -> master -> limiter -> speakers, with a generated room reverb send.
let master = null, sfxBus = null, reverbIn = null, noiseBuffer = null;
function audioOut() {
  if (sfxBus) return sfxBus;
  master = actx.createGain(); master.gain.value = 0.9;
  const comp = actx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp).connect(actx.destination);
  const len = Math.floor(actx.sampleRate * 2.4), ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  const conv = actx.createConvolver(); conv.buffer = ir;
  reverbIn = actx.createGain(); reverbIn.gain.value = 0.22; reverbIn.connect(conv).connect(master);
  sfxBus = actx.createGain(); sfxBus.connect(master); sfxBus.connect(reverbIn);
  return sfxBus;
}
function noiseBuf() {
  if (!noiseBuffer) {
    noiseBuffer = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
    const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}
// Positional sound: at(pos, fn) plays fn's sounds panned toward pos and quieter with distance.
let sfxPan = 0, sfxVol = 1;
function at(pos, fn) {
  if (player && pos) {
    sfxPan = clamp((pos.x - player.x) / 600, -0.9, 0.9);
    sfxVol = clamp(1.15 - dist(pos, player) / 1100, 0.12, 1);
    if (L.rain) sfxVol *= 0.6; // monsoon rain drowns out distant sounds
  }
  fn(); sfxPan = 0; sfxVol = 1;
}
function route(node) {
  if (sfxPan) { const p = actx.createStereoPanner(); p.pan.value = sfxPan; node.connect(p).connect(audioOut()); }
  else node.connect(audioOut());
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = freq, delay = 0) {
  if (!actx || muted) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol * sfxVol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  route(o.connect(g));
  o.start(t0); o.stop(t0 + dur);
}
function noise(dur, vol = 0.2, filterFreq = 1000, delay = 0) {
  if (!actx || muted) return;
  const t0 = actx.currentTime + delay;
  const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf(); f.type = 'lowpass'; f.frequency.value = filterFreq;
  g.gain.setValueAtTime(vol * sfxVol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  route(src.connect(f).connect(g));
  src.start(t0, Math.random(), dur + 0.05);
}
const sfx = {
  dart() { noise(0.12, 0.35, 2500); tone(900, 0.08, 'square', 0.04, 300); },
  empty() { tone(200, 0.05, 'square', 0.08); },
  horn() { tone(311, 1.3, 'sawtooth', 0.1, 300); tone(392, 1.3, 'sawtooth', 0.08, 380); },
  honk() { tone(440, 0.15, 'square', 0.07); tone(554, 0.15, 'square', 0.05); },
  hit() { tone(320, 0.15, 'triangle', 0.25, 140); noise(0.35, 0.25, 500, 0.05); },
  roar() { noise(1.1, 0.5, 450); tone(110, 1.0, 'sawtooth', 0.25, 55); tone(140, 0.8, 'sawtooth', 0.12, 70, 0.1); },
  growl() { noise(0.5, 0.25, 300); tone(80, 0.5, 'sawtooth', 0.12, 60); },
  hurt() { tone(500, 0.25, 'square', 0.15, 120); },
  evac() { tone(600, 0.1, 'sine', 0.15, 900); tone(900, 0.12, 'sine', 0.15, 1200, 0.1); },
  drone() { for (let i = 0; i < 3; i++) tone(1400, 0.07, 'sine', 0.12, 1400, i * 0.12); },
  siren() { for (let i = 0; i < 4; i++) tone(i % 2 ? 960 : 720, 0.22, 'square', 0.06, i % 2 ? 960 : 720, i * 0.22); },
  sleep() { [660, 550, 440, 330].forEach((f, i) => tone(f, 0.25, 'sine', 0.15, f, i * 0.18)); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.2, f, i * 0.15)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.1, f, i * 0.22)); },
  shutter() { noise(0.03, 0.18, 5000); noise(0.04, 0.12, 2500, 0.07); },
  trumpet() { tone(480, 0.7, 'sawtooth', 0.14, 760); tone(640, 0.6, 'square', 0.05, 980, 0.05); noise(0.5, 0.12, 1500); },
  owl() { tone(380, 0.45, 'sine', 0.07, 355); tone(360, 0.25, 'sine', 0.06, 340, 0.55); tone(360, 0.4, 'sine', 0.06, 335, 0.85); },
  frog() { for (let i = 0; i < 4; i++) tone(110 + Math.random() * 30, 0.05, 'square', 0.03, 85, i * 0.06); },
  dog() { const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { noise(0.08, 0.12, 900, i * 0.22); tone(430, 0.1, 'sawtooth', 0.05, 260, i * 0.22); } },
  nightjar() { for (let i = 0; i < 6; i++) tone(1800, 0.02, 'square', 0.015, 1500, i * 0.09); },
  spotted() { // dramatic hit when the tiger is found again
    tone(55, 1.4, 'sine', 0.5, 38); noise(1.0, 0.2, 280);
    tone(220, 1.0, 'sawtooth', 0.05, 219); tone(311, 1.0, 'sawtooth', 0.04, 310); tone(330, 1.0, 'sawtooth', 0.04, 329);
  },
  step(kind) {
    if (kind === 'hard') noise(0.035, 0.05, 2200);
    else if (kind === 'sand') noise(0.08, 0.06, 1100);
    else if (kind === 'marsh') { noise(0.09, 0.05, 420); tone(170, 0.1, 'sine', 0.035, 80); }
    else if (kind === 'leaf') noise(0.09, 0.05, 3000);
    else noise(0.05, 0.045, 650);
  },
  heartbeat() { tone(60, 0.12, 'sine', 0.5, 40); tone(55, 0.12, 'sine', 0.4, 38, 0.18); },
  cricket() { for (let i = 0; i < 3; i++) tone(4200, 0.03, 'sine', 0.025, 4200, i * 0.06); },
  net() { noise(0.3, 0.25, 1800); tone(300, 0.25, 'triangle', 0.08, 150); },
  bait() { noise(0.12, 0.3, 400); tone(140, 0.1, 'sine', 0.12, 90); },
  flare() { tone(1200, 0.15, 'square', 0.04, 600); noise(1.2, 0.18, 3500, 0.1); },
  thunder(d = 0) { noise(0.35, 0.5, 1200, d); noise(3, 0.6, 180, d + 0.1); tone(45, 2.5, 'sine', 0.3, 30, d); },
  jingle() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sawtooth', 0.06, f, i * 0.11));
    tone(130, 1.0, 'triangle', 0.22, 130, 0.66); tone(196, 1.0, 'triangle', 0.12, 196, 0.66); noise(0.7, 0.12, 4000, 0.66);
  },
  whoosh() { noise(0.35, 0.18, 2500); tone(900, 0.3, 'sine', 0.04, 250); },
  chirp() { const f = 2400 + Math.random() * 1400; for (let i = 0; i < 3; i++) tone(f, 0.06, 'sine', 0.04, f * 1.3, i * 0.09); },
};

// ---------- helpers ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function inRect(p, r, pad = 0) {
  return p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
}

// ---------- map ----------
let trees = [], huts = [], palms = [], lamps = [], teaLayers = [], outerTrees = [];
function buildMap() {
  const R = rng(L.seed || 2026 + levelIdx * 101);
  const blocked = (p, pad) => (ZOO && inRect(p, ZOO, pad)) || LAKES.some(l => dist(p, l) < l.r + pad) ||
    ROADS.some(r => inRect(p, r, pad)) || inRail(p.y, pad) || dist(p, BUS) < 60 + pad ||
    BUILDINGS.some(b => inRect(p, b, pad)) || (SEA && p.x > SEA.x - pad) || (LIGHTHOUSE && dist(p, LIGHTHOUSE) < 50 + pad);
  const types = L.houseTypes || ['tile', 'thatch', 'concrete'];
  const HW = L.houseSize ? L.houseSize.w : 70, HH = L.houseSize ? L.houseSize.h : 56;
  huts = [];
  let guard = 0;
  while (huts.length < L.houses && guard++ < 4000) {
    const a = R() * Math.PI * 2, d = 50 + Math.sqrt(R()) * (VILLAGE_R - 40);
    const h = { x: VILLAGE.x + Math.cos(a) * d - HW / 2, y: VILLAGE.y + Math.sin(a) * d - HH / 2, w: HW, h: HH, type: types[huts.length % types.length], seed: huts.length };
    const c = { x: h.x + HW / 2, y: h.y + HH / 2 };
    if (blocked(c, 50) || c.x < 60 || c.y < 60 || c.x > WORLD.w - 60 || c.y > WORLD.h - 60) continue;
    if (huts.some(o => Math.abs(o.x - h.x) < 100 && Math.abs(o.y - h.y) < 95)) continue;
    huts.push(h);
  }
  palms = [];
  for (let i = 0; i < (L.palms === false ? 0 : 14); i++) {
    const a = i / 14 * Math.PI * 2 + R() * 0.3, d = VILLAGE_R + 60 + R() * 35;
    const p = { x: VILLAGE.x + Math.cos(a) * d, y: VILLAGE.y + Math.sin(a) * d, rot: R() * 6 };
    if (!blocked(p, 25)) palms.push(p);
  }
  trees = [];
  guard = 0;
  while (trees.length < L.trees && guard++ < 6000) {
    const t = { x: 30 + R() * (WORLD.w - 60), y: 30 + R() * (WORLD.h - 60), r: 16 + R() * 16 };
    if (blocked(t, 35) || MARSH.some(m => dist(t, m) < m.r) || (L.sand && inRect(t, L.sand, 20))) continue;
    if (dist(t, VILLAGE) < VILLAGE_R + 110) continue;
    if (dist(t, L.start) < 120 || dist(t, L.tigerStart) < 80) continue;
    if (trees.some(o => dist(o, t) < o.r + t.r + 10)) continue;
    trees.push(t);
  }
  // scenery forest beyond the map edge: looks like the jungle goes on, but it is out of bounds
  outerTrees = [];
  const onRoad = (x, y) => ROADS.some(r => { const e = roadExt(r); return x > e.x - 30 && x < e.x + e.w + 30 && y > e.y - 30 && y < e.y + e.h + 30; })
    || (RAIL && y > RAIL.y - 30 && y < RAIL.y + RAIL.h + 30);
  for (let gx = -OUT; gx < WORLD.w + OUT; gx += 90) for (let gy = -OUT; gy < WORLD.h + OUT; gy += 90) {
    const t = { x: gx + R() * 70, y: gy + R() * 70, r: 18 + R() * 18 };
    if (t.x > -t.r && t.x < WORLD.w + t.r && t.y > -t.r && t.y < WORLD.h + t.r) continue; // inside the map
    if ((SEA && t.x > SEA.x - 40) || onRoad(t.x, t.y)) continue;
    outerTrees.push(t);
  }
  // street lights along both sides of each road
  lamps = [];
  if (L.streetLights) for (const r of ROADS) {
    const horiz = r.w > r.h;
    for (let u = 80; u < (horiz ? r.w : r.h); u += 260) {
      for (const [side, shift] of [[-14, 0], [14, 130]]) {
        const l = horiz ? { x: r.x + u + shift, y: side < 0 ? r.y + side : r.y + r.h + side }
                        : { x: side < 0 ? r.x + side : r.x + r.w + side, y: r.y + u + shift };
        if (!BUILDINGS.some(b => inRect(l, b, 10)) && !(SEA && l.x > SEA.x - 10)) lamps.push(l);
      }
    }
  }
  teaLayers = TEA.map(renderTea);
}

function resolve(e, r, swim = false) {
  for (const t of trees) {
    const d = dist(e, t), min = r + t.r;
    if (d < min && d > 0) { e.x = t.x + (e.x - t.x) / d * min; e.y = t.y + (e.y - t.y) / d * min; }
  }
  if (!swim) for (const l of LAKES) {
    const dl = dist(e, l), minL = l.r + r;
    if (dl < minL && dl > 0) { e.x = l.x + (e.x - l.x) / dl * minL; e.y = l.y + (e.y - l.y) / dl * minL; }
  }
  for (const h of huts) {
    const cx = clamp(e.x, h.x, h.x + h.w), cy = clamp(e.y, h.y, h.y + h.h);
    const d = Math.hypot(e.x - cx, e.y - cy);
    if (d < r && d > 0) { e.x = cx + (e.x - cx) / d * r; e.y = cy + (e.y - cy) / d * r; }
  }
  for (const h of BUILDINGS) {
    const cx = clamp(e.x, h.x, h.x + h.w), cy = clamp(e.y, h.y, h.y + h.h);
    const d = Math.hypot(e.x - cx, e.y - cy);
    if (d < r && d > 0) { e.x = cx + (e.x - cx) / d * r; e.y = cy + (e.y - cy) / d * r; }
    else if (d === 0) { e.y = h.y + h.h + r; } // spawned inside: push out below
  }
  if (SEA) e.x = Math.min(e.x, SEA.x - r);
  for (const el of elephants) {
    const d = dist(e, el), min = r + 28 * el.size;
    if (d < min && d > 0) { e.x = el.x + (e.x - el.x) / d * min; e.y = el.y + (e.y - el.y) / d * min; }
  }
  e.x = clamp(e.x, r, WORLD.w - r);
  e.y = clamp(e.y, r, WORLD.h - r);
}
const inTea = e => TEA.some(t => inRect(e, t));

// barricade = line segment; returns true if it pushed the entity
function barricadeEnds(b) {
  const hx = Math.cos(b.a) * BARRICADE_LEN / 2, hy = Math.sin(b.a) * BARRICADE_LEN / 2;
  return [b.x - hx, b.y - hy, b.x + hx, b.y + hy];
}
function resolveBarricades(e, r) {
  let hit = false;
  for (const b of barricades) {
    const [ax, ay, bx, by] = barricadeEnds(b);
    const abx = bx - ax, aby = by - ay;
    const u = clamp(((e.x - ax) * abx + (e.y - ay) * aby) / (abx * abx + aby * aby), 0, 1);
    const cx = ax + abx * u, cy = ay + aby * u;
    const d = Math.hypot(e.x - cx, e.y - cy), min = r + 6;
    if (d < min && d > 0) { e.x = cx + (e.x - cx) / d * min; e.y = cy + (e.y - cy) / d * min; hit = true; }
  }
  return hit;
}

// ---------- state ----------
let state = 'title';
let player, tiger, villagers, darts, pugmarks, cam, panic, panicPeak, time, droneCd, droneT, dose, dartsLeft, endReason, flags;
let barricades = [], heartT = 0, cricketT = 0, growlT = 0;
time = 0; // ambience reads it before the first level starts
let vehicles = [], train = null, trainT = 0;
let elephants = [], herd = null;
let news = [];
// gear (net / bait / flare / dog squad), weather, dawn, star ratings
const GEAR = [
  { id: 'net', name: 'NET', n: 2, info: 'holds the tiger still for 5 s' },
  { id: 'bait', name: 'BAIT', n: 2, info: 'lures the tiger to one spot' },
  { id: 'flare', name: 'FLARE', n: 3, info: 'lights an area, keeps tiger away' },
  { id: 'dogs', name: 'DOGS', n: 1, info: 'track the tiger for 16 s' },
];
let gear = {}, gearSel = 0, nets = [], baits = [], flares = [], dogs = [];
let bolt = 0, lightT = 0, dawnSpawned = 0, winStars = 0, newBest = false, rainDrops = [];
let bestStars = [];
try { bestStars = JSON.parse(localStorage.getItem('tigerStars')) || []; } catch (e) { bestStars = []; }
const dawnLevel = () => clamp((time - 120) / 180, 0, 1); // night until 2:00, full dawn at 5:00

function reset() {
  buildMap();
  player = { x: L.start.x, y: L.start.y, hp: 100, stun: 0, running: false, face: 0 };
  tiger = { x: L.tigerStart.x, y: L.tigerStart.y, heading: 0, state: 'roam', stateT: 0, tx: 0, ty: 0, sed: 0, asleep: false, sleepT: 0, cornerT: 0, trail: 0, netT: 0, eatT: 0, fleeFrom: null };
  const R = rng(7);
  villagers = [];
  for (let i = 0; i < L.villagers; i++) {
    const a = R() * Math.PI * 2, d = 60 + R() * (VILLAGE_R - 60);
    const v = { x: VILLAGE.x + Math.cos(a) * d, y: VILLAGE.y + Math.sin(a) * d, state: 'idle', tx: 0, ty: 0, t: 0, scared: false };
    v.tx = v.x; v.ty = v.y;
    villagers.push(v);
  }
  darts = []; pugmarks = []; barricades = []; lastAimT = -99; joy.id = null;
  cam = { x: 0, y: 0 };
  panic = 0; panicPeak = 0; time = 0;
  droneCd = 0; droneT = 0;
  dose = 2; dartsLeft = MAX_DARTS;
  gear = {}; for (const g of GEAR) gear[g.id] = g.n;
  gearSel = 0; nets = []; baits = []; flares = []; dogs = [];
  bolt = 0; lightT = 6 + Math.random() * 8; dawnSpawned = 0;
  endReason = '';
  flags = {};
  vehicles = L.traffic ? makeVehicles() : [];
  elephants = []; herd = null;
  if (L.elephants) {
    const E = L.elephants;
    herd = { x: E.x, y: E.y, tx: E.x, ty: E.y, t: 0 };
    for (let i = 0; i < E.count; i++) {
      const ox = (i % 3 - 1) * 62, oy = (Math.floor(i / 3) - 0.5) * 62;
      elephants.push({ ox, oy, x: E.x + ox, y: E.y + oy, heading: 0, size: i === 0 ? 1.25 : 0.85 + (i % 3) * 0.1, chargeT: 0, cool: 0, phase: i * 1.7 });
    }
  }
  train = null; trainT = RAIL ? RAIL.every : 0;
  news = [];
  for (const [en, ta] of L.news) pushNews(en, ta);
  if (L.rain) pushNews(`Heavy monsoon rain lashes ${L.place} — pugmarks washing away`, `${L.placeTa} கனமழை — புலியின் கால்தடங்கள் அழிகின்றன`);
  if (levelIdx === 0) pushNews(`CM ${CM_NAME} orders special task force to capture the tiger`,
           `புலியைப் பிடிக்க சிறப்புப் படை அமைக்க முதல்வர் ${CM_NAME_TA} உத்தரவு`);
}

function pushNews(en, ta) { news.push({ en, ta, t: 0 }); if (news.length > 6) news.shift(); }
function once(key, en, ta) { if (!flags[key]) { flags[key] = true; pushNews(en, ta); } }

// ---------- input ----------
const keys = {};
const mouse = { x: 0, y: 0 };
addEventListener('keydown', e => {
  if (nameBox) return;
  keys[e.code] = true;
  audio();
  if (e.code === 'KeyM') muted = !muted;
  if (e.code === 'KeyN') musicOn = !musicOn;
  if (state === 'help') {
    if (e.code === 'KeyH' || e.code === 'Escape' || e.code === 'Enter') state = helpFrom;
    return;
  }
  if (e.code === 'KeyH' && (state === 'title' || state === 'play' || state === 'pause')) { helpFrom = state; state = 'help'; return; }
  if (state === 'pause') {
    if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') state = 'play';
    else if (e.code === 'KeyR') { reset(); state = 'play'; }
    else if (e.code === 'KeyL') state = 'title';
    return;
  }
  if (state === 'title') {
    const n = e.code.startsWith('Digit') ? +e.code.slice(5) : 0;
    if (n >= 1 && n <= unlocked) { loadLevel(n - 1); endlessSel = false; }
    else if (e.code === 'Digit0') endlessSel = true;
    else if (e.code === 'KeyO') askName();
    else if (e.code === 'Enter' || e.code === 'Space') startSelected();
  }
  else if (state === 'prologue' && (e.code === 'Enter' || e.code === 'Space')) advancePrologue();
  else if (state === 'prologue' && e.code === 'Escape') startBriefing();
  else if (state === 'briefing' && (e.code === 'Enter' || e.code === 'Space')) advanceBriefing();
  else if (state === 'briefing' && e.code === 'Escape') state = 'play';
  else if (endless && (state === 'win' || state === 'lose') && (e.code === 'Enter' || e.code === 'KeyR')) {
    if (state === 'win') nextRound(); else startEndless();
  }
  else if (state === 'win' && e.code === 'Enter') startBulletin();
  else if (state === 'ending') {
    if (e.code === 'Escape') state = 'title'; else if (e.code === 'Enter' || e.code === 'Space') advanceEnding();
  }
  else if (state === 'bulletin') {
    if (e.code === 'Enter' || e.code === 'Space') advanceBulletin();
    else if (e.code === 'Escape') endBulletin();
  }
  else if ((state === 'win' || state === 'lose') && e.code === 'Escape') state = 'title';
  else if ((state === 'win' || state === 'lose') && (e.code === 'Enter' || e.code === 'KeyR')) { reset(); state = 'play'; }
  else if (state === 'play') {
    if (e.code === 'Digit1') dose = 1;
    if (e.code === 'Digit2') dose = 2;
    if (e.code === 'Digit3') dose = 3;
    if (e.code === 'KeyE') interact();
    if (e.code === 'KeyQ') useDrone();
    if (e.code === 'KeyB') placeBarricade();
    if (e.code === 'KeyC') gearSel = (gearSel + 1) % GEAR.length;
    if (e.code === 'KeyF') useGear();
    if (e.code === 'KeyP' || e.code === 'Escape') state = 'pause';
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') state = 'pause'; });
addEventListener('keyup', e => { keys[e.code] = false; });
cvs.addEventListener('mousemove', e => {
  mouse.x = e.clientX * SCALE; mouse.y = e.clientY * SCALE;
  if (mapDrag && mapDrag.id === 'mouse') dragMap(mouse.x, mouse.y);
});
cvs.addEventListener('mousedown', () => {
  audio();
  if (state === 'title' || state === 'ending') { tapMenu(mouse.x, mouse.y); return; }
  if (state === 'briefing') { advanceBriefing(); return; }
  if (state === 'prologue') { advancePrologue(); return; }
  if (state === 'bulletin') { advanceBulletin(); return; }
  if (state === 'pause') { tapMenu(mouse.x, mouse.y); return; }
  if (state === 'play') { if (!startMapDrag('mouse', mouse.x, mouse.y)) shoot(); }
});
addEventListener('mouseup', () => { if (mapDrag && mapDrag.id === 'mouse') endMapDrag(); });

// ---- movable minimap: drag it anywhere, position is remembered ----
let mapPos = null, mapDrag = null;
try { mapPos = JSON.parse(localStorage.getItem('tigerMapPos')); } catch (e) { mapPos = null; }
function mapRect() {
  const mw = touchMode ? 130 : Math.min(220, VW * 0.2), sc = mw / WORLD.w, mh = WORLD.h * sc;
  let mx = VW - mw - 14, my = touchMode ? 134 : VH - 56 - mh - 16;
  if (mapPos) { mx = mapPos.x * VW; my = mapPos.y * VH; }
  mx = clamp(mx, 6, VW - mw - 6); my = clamp(my, 22, VH - mh - 6);
  return { mx, my, mw, mh, sc };
}
function startMapDrag(id, x, y) {
  const { mx, my, mw, mh } = mapRect();
  if (x < mx - 6 || x > mx + mw + 6 || y < my - 22 || y > my + mh + 6) return false;
  mapDrag = { id, dx: x - mx, dy: y - my };
  return true;
}
function dragMap(x, y) {
  mapPos = { x: (x - mapDrag.dx) / VW, y: (y - mapDrag.dy) / VH };
  const r = mapRect(); mapPos = { x: r.mx / VW, y: r.my / VH }; // keep it on screen
}
function endMapDrag() {
  mapDrag = null;
  try { localStorage.setItem('tigerMapPos', JSON.stringify(mapPos)); } catch (e) { /* storage blocked */ }
}

function shoot() {
  if (dartsLeft <= 0 || player.stun > 0) { sfx.empty(); return; }
  sfx.dart();
  const wx = mouse.x + cam.x, wy = mouse.y + cam.y;
  const a = Math.atan2(wy - player.y, wx - player.x);
  darts.push({ x: player.x, y: player.y, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, life: 450 / 700, amt: DOSES[dose].amt });
  dartsLeft--;
}

function interact() {
  if (tiger.asleep && dist(player, tiger) < 70) {
    state = 'win';
    sfx.win();
    if (endless) { scoreRound(); return; }
    captureShot();
    winStars = 3 - starChecks().filter(c => !c[0]).length;
    winStars = Math.max(1, winStars);
    newBest = winStars > (bestStars[levelIdx] || 0);
    if (newBest) bestStars[levelIdx] = winStars;
    try { localStorage.setItem('tigerStars', JSON.stringify(bestStars)); } catch (e) { /* storage blocked */ }
    unlocked = Math.max(unlocked, Math.min(LEVELS.length, levelIdx + 2));
    try { localStorage.setItem('tigerUnlocked', unlocked); } catch (e) { /* storage blocked */ }
    pushNews(`CM ${CM_NAME} honours forest officer${officerName ? ' ' + officerName : ''} with a medal`, `வன அதிகாரிக்கு முதல்வர் ${CM_NAME_TA} பதக்கம் வழங்கினார்`);
    pushNews('Tiger safely captured and returned to Vandalur Zoo!', 'புலி பத்திரமாக பிடிபட்டு பூங்காவிற்கு திரும்பியது!');
    return;
  }
  let best = null, bd = 50;
  for (const v of villagers) {
    if (v.state === 'evac' || v.state === 'gone') continue;
    const d = dist(player, v);
    if (d < bd) { bd = d; best = v; }
  }
  if (best) {
    best.state = 'evac';
    sfx.evac();
    panic = Math.max(0, panic - 5);
    once('evac', 'Villagers being evacuated by officers', 'அதிகாரிகள் மக்களை பாதுகாப்பாக வெளியேற்றுகின்றனர்');
  }
}

function useDrone() {
  if (droneCd > 0) return;
  droneCd = 20; droneT = 3.5;
  sfx.drone();
  once('drone', 'Forest Dept deploys drone to track the tiger', 'புலியை கண்காணிக்க ட்ரோன் பயன்படுத்தப்படுகிறது');
}

// Police barricade at the mouse (max 140px away), across the line of sight.
// Only MAX_BARRICADES can stand at once: placing another moves the oldest.
function placeBarricade() {
  const wx = mouse.x + cam.x, wy = mouse.y + cam.y;
  const a = Math.atan2(wy - player.y, wx - player.x);
  const d = Math.min(140, Math.hypot(wx - player.x, wy - player.y));
  const b = { x: player.x + Math.cos(a) * d, y: player.y + Math.sin(a) * d, a: a + Math.PI / 2 };
  if (dist(b, tiger) < 40) return; // can't drop it on top of the tiger
  barricades.push(b);
  if (barricades.length > MAX_BARRICADES) barricades.shift();
  sfx.siren();
  once('barricade', 'Police set up barricades to contain the tiger', 'புலியை தடுக்க போலீசார் தடுப்புகள் அமைத்தனர்');
}

// ---------- endless mode: random maps, rising difficulty, high score ----------
function mirrorLevel(base, fx, fy) {
  const W = base.world.w, H = base.world.h;
  const P = p => p && { ...p, x: fx ? W - p.x : p.x, y: fy ? H - p.y : p.y };
  const Rc = r => r && { ...r, x: fx ? W - r.x - r.w : r.x, y: fy ? H - r.y - r.h : r.y };
  return { ...base,
    zoo: Rc(base.zoo), village: P(base.village), bus: P(base.bus), lakes: (base.lakes || []).map(P),
    marsh: base.marsh && base.marsh.map(P), roads: base.roads.map(Rc), tea: base.tea && base.tea.map(Rc),
    buildings: base.buildings && base.buildings.map(Rc), sand: Rc(base.sand), lighthouse: P(base.lighthouse),
    rail: base.rail && { ...base.rail, y: fy ? H - base.rail.y - base.rail.h : base.rail.y },
    elephants: P(base.elephants), start: P(base.start), tigerStart: P(base.tigerStart) };
}
function makeEndlessLevel(round) {
  const R = rng(endless.seed + round * 977);
  const bi = Math.floor(R() * LEVELS.length), base = LEVELS[bi];
  const lv = mirrorLevel(base, !base.sea && R() < 0.5, R() < 0.5); // the sea must stay on the east
  const d = Math.min(round - 1, 12);
  return Object.assign(lv, {
    name: base.name.replace(' (Final)', ''), ta: base.ta.replace(' (இறுதி)', ''), endlessBase: bi,
    seed: 1 + Math.floor(R() * 1e9), rain: base.rain || R() < 0.3, mist: base.mist || R() < 0.15,
    fleeSpeed: base.fleeSpeed + d * 5, sedDecay: base.sedDecay + d * 0.25, panicRate: base.panicRate + d * 0.35,
    corner: Math.max(0.3, base.corner - d * 0.02), darts: Math.max(5, base.darts - Math.floor(d / 3)),
    villagers: base.villagers + Math.floor(d / 2),
  });
}
function startEndless() {
  endless = { round: 0, score: 0, seed: Math.floor(Math.random() * 1e9), last: null, newBest: false };
  nextRound();
}
function nextRound() {
  const e = endless;
  e.round++;
  const lv = makeEndlessLevel(e.round);
  loadLevel(lv.endlessBase, lv); endless = e;
  reset(); state = 'play';
  sfx.jingle();
}
function scoreRound() {
  const e = endless, saved = villagers.filter(v => v.state === 'gone').length;
  const parts = [['Capture', 500], ['Speed', Math.max(0, Math.round((300 - time) * 2))], ['Darts left', dartsLeft * 100],
    ['Evacuated', saved * 25], ['Calm village', Math.round((100 - panicPeak) * 3)]];
  const mult = 1 + 0.25 * (e.round - 1);
  const pts = Math.round(parts.reduce((a, q) => a + q[1], 0) * mult);
  e.last = { parts, mult, pts }; e.score += pts;
  if (e.score > endlessBest) {
    endlessBest = e.score; e.newBest = true;
    try { localStorage.setItem('tigerEndlessBest', endlessBest); } catch (err) { /* storage blocked */ }
  }
}
function startSelected() {
  if (!officerName && !askedName) { askedName = true; askName(startSelected); return; } // ask once before the first mission
  if (endlessSel) startEndless(); else if (levelIdx === 0) startPrologue(); else startBriefing();
}
let askedName = false;
function drawEndlessEnd() {
  const e = endless, y = VH / 2 - 170;
  if (state === 'win') {
    centerText(`ROUND ${e.round} CLEARED!`, y, 46, '#66bb6a');
    centerText(`சுற்று ${e.round} வெற்றி!`, y + 40, 22, '#c8e6c9');
    e.last.parts.forEach(([k, v], i) => centerText(`${k}  +${v}`, y + 90 + i * 28, 18, '#fff'));
    centerText(`x${e.last.mult.toFixed(2)} round bonus  =  +${e.last.pts}`, y + 240, 20, '#ffe082');
    centerText(`TOTAL SCORE ${e.score}`, y + 290, 34, '#ffd54f');
    if (e.newBest) centerText('NEW HIGH SCORE!', y + 325, 18, '#ff9800');
    centerText(touchMode ? 'Tap for the next round' : 'ENTER — next round (harder!)     ESC — menu', y + 370, 18, '#fff');
  } else {
    centerText('RUN OVER', y + 20, 48, '#ef5350');
    centerText('ஆட்டம் முடிந்தது', y + 62, 22, '#ffcdd2');
    centerText(endReason, y + 115, 19, '#fff');
    centerText(`Rounds cleared: ${e.round - 1}`, y + 165, 20, '#ddd');
    centerText(`FINAL SCORE ${e.score}`, y + 215, 36, '#ffd54f');
    centerText(e.newBest ? 'NEW HIGH SCORE!' : `Best: ${endlessBest}`, y + 255, 20, e.newBest ? '#ff9800' : '#ccc');
    centerText(touchMode ? 'Tap for a new run' : 'ENTER — new run     ESC — menu', y + 310, 18, '#fff');
  }
  if (touchMode) rectButton(MENU_BTNS.menu(), 'MENU');
}

// ---------- star rating ----------
function starChecks() {
  const used = MAX_DARTS - dartsLeft, maxUse = Math.ceil(MAX_DARTS / 2);
  return [
    [time <= 240, `Time ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')} (4:00)`],
    [used <= maxUse, `Darts ${used} (${maxUse})`],
    [panicPeak <= 60, `Peak panic ${Math.round(panicPeak)}% (60%)`],
  ];
}

// ---------- gear ----------
function useGear() {
  const g = GEAR[gearSel];
  if (gear[g.id] <= 0 || player.stun > 0) { sfx.empty(); return; }
  const wx = mouse.x + cam.x, wy = mouse.y + cam.y;
  const a = Math.atan2(wy - player.y, wx - player.x), d = Math.hypot(wx - player.x, wy - player.y);
  const c = Math.cos(a), s = Math.sin(a);
  if (g.id === 'net') {
    nets.push({ x: player.x, y: player.y, vx: c * 420, vy: s * 420, life: 0.45 });
    sfx.net();
  } else if (g.id === 'bait') {
    const r = Math.min(d, 90);
    baits.push({ x: player.x + c * r, y: player.y + s * r, life: 45, eaten: false });
    sfx.bait();
    once('bait', 'Officers place meat bait to lure the tiger', 'புலியை ஈர்க்க இறைச்சி வைக்கப்பட்டது');
  } else if (g.id === 'flare') {
    const r = Math.min(d, 280);
    flares.push({ x: player.x + c * r, y: player.y + s * r, life: 15 });
    sfx.flare();
  } else {
    for (let i = 0; i < 2; i++) dogs.push({ x: player.x + (i ? 14 : -14), y: player.y, life: 16, barkT: i * 0.4, heading: a, gait: 0, side: i ? 1 : -1 });
    at(player, sfx.dog);
    once('dogs', 'Police dog squad joins the tiger hunt', 'போலீஸ் மோப்ப நாய்ப் படை களமிறங்கியது');
  }
  gear[g.id]--;
}

function updateGear(dt) {
  for (const n of nets) {
    n.x += n.vx * dt; n.y += n.vy * dt; n.life -= dt;
    if (trees.some(t => dist(n, t) < t.r) || BUILDINGS.some(b => inRect(n, b))) n.life = 0;
    if (n.life > 0 && !tiger.asleep && dist(n, tiger) < 42) {
      n.life = 0;
      tiger.netT = 5; tiger.cornerT = 0;
      at(tiger, sfx.growl);
      pushNews('Tiger trapped in a net! Fire a dart now', 'புலி வலையில் சிக்கியது! இப்போது ஊசி செலுத்துங்கள்');
    }
  }
  nets = nets.filter(n => n.life > 0);
  for (const b of baits) b.life -= dt;
  baits = baits.filter(b => b.life > 0 && !b.eaten);
  for (const f of flares) f.life -= dt;
  flares = flares.filter(f => f.life > 0);
  for (const d of dogs) {
    d.life -= dt;
    const dd = dist(d, tiger);
    let tx = tiger.x - d.x, ty = tiger.y - d.y;
    if (dd < 90) { tx = -ty * d.side; ty = (tiger.x - d.x) * d.side; } // circle and hold it at bay
    const l = Math.hypot(tx, ty) || 1, ox = d.x, oy = d.y;
    d.x += tx / l * 210 * dt; d.y += ty / l * 210 * dt;
    resolve(d, 8);
    const m = Math.hypot(d.x - ox, d.y - oy);
    if (m > 0.01) d.heading = Math.atan2(d.y - oy, d.x - ox);
    d.gait += m * 0.25;
    if ((d.barkT -= dt) <= 0) { d.barkT = 0.7 + Math.random() * 0.8; at(d, sfx.dog); }
    if (dd < 150 && !tiger.asleep && tiger.netT <= 0 && tiger.state !== 'charge') {
      tiger.state = 'flee'; tiger.stateT = 1.5; tiger.fleeFrom = { x: d.x, y: d.y };
    }
  }
  dogs = dogs.filter(d => d.life > 0);
}

function updateWeatherAndDawn(dt) {
  if (L.rain) {
    bolt = Math.max(0, bolt - dt * 2.2);
    if ((lightT -= dt) <= 0) {
      lightT = 9 + Math.random() * 14; bolt = 1;
      sfx.thunder(0.4 + Math.random() * 1.2);
      if (!tiger.asleep) tiger.lastSeen = { x: tiger.x, y: tiger.y, t: time }; // lightning shows the tiger
    }
  }
  // dawn: the night lifts, but villagers wake up and step outside
  const dn = dawnLevel();
  if (dn > 0) once('dawn', 'Dawn breaks — villagers step out for the day', 'விடியல் — மக்கள் வீட்டை விட்டு வெளியே வருகின்றனர்');
  const want = Math.floor(dn * Math.ceil(L.villagers * 0.5));
  while (dawnSpawned < want) {
    dawnSpawned++;
    const h = huts.length ? huts[Math.floor(Math.random() * huts.length)] : null;
    const x = h ? h.x + h.w / 2 : VILLAGE.x + (Math.random() - 0.5) * VILLAGE_R;
    const y = h ? h.y + h.h + 12 : VILLAGE.y + (Math.random() - 0.5) * VILLAGE_R;
    villagers.push({ x, y, state: 'idle', tx: x, ty: y, t: 0, scared: false });
  }
}

// ---------- update ----------
function update(dt) {
  time += dt;
  droneCd = Math.max(0, droneCd - dt);
  droneT = Math.max(0, droneT - dt);
  for (const n of news) n.t += dt;
  updatePlayer(dt);
  updateTiger(dt);
  updateVillagers(dt);
  updateDarts(dt);
  updateGear(dt);
  updateWeatherAndDawn(dt);
  if (vehicles.length) updateTraffic(dt);
  if (elephants.length) updateElephants(dt);
  if (RAIL) updateTrain(dt);
  updateAmbient(dt);
  for (const p of pugmarks) p.age += dt * (L.rain ? 3 : 1); // rain washes them away
  pugmarks = pugmarks.filter(p => p.age < 70);

  const cm = touchMode ? 170 : 60; // look a little past the world edge so nothing hides under the buttons
  cam.x = clamp(player.x - VW / 2, -cm, Math.max(0, WORLD.w - VW) + cm);
  cam.y = clamp(player.y - VH / 2, -cm, Math.max(0, WORLD.h - VH) + cm);

  if (dist(player, tiger) < TORCH_R && !tiger.asleep && (!tiger.lastSeen || time - tiger.lastSeen.t > 12)) at(tiger, sfx.spotted);
  if (dist(player, tiger) < TORCH_R || droneT > 0 || dogs.length) tiger.lastSeen = { x: tiger.x, y: tiger.y, t: time };
  if (dist(player, tiger) < TORCH_R && !tiger.asleep)
    once('seen', `${officerName ? 'Officer ' + officerName : 'Officer'} spots the tiger near ${L.place}`, `${L.placeTa} புலி தென்பட்டது`);

  // lose conditions
  if (panic >= 100) lose(`Panic spread through the ${L.crowdWhere || 'village'}. The mission was called off.`);
  else if (player.hp <= 0) lose('You were injured by the tiger.');
  else if (dartsLeft <= 0 && darts.length === 0 && !tiger.asleep && tiger.sed < 1)
    lose('Out of tranquilizer darts.'); // only after any remaining sedation wears off
}

function lose(reason) {
  if (state !== 'play') return;
  state = 'lose'; endReason = reason;
  sfx.lose();
}

function updateAmbient(dt) {
  // heartbeat speeds up as the (awake) tiger gets closer
  const d = dist(player, tiger);
  heartT -= dt;
  if (!tiger.asleep && d < 320 && heartT <= 0) { sfx.heartbeat(); heartT = 0.45 + (d / 320) * 0.9; }
  cricketT -= dt;
  if (cricketT <= 0 && !L.rain && dawnLevel() < 0.6) { sfx.cricket(); cricketT = 1.5 + Math.random() * 3; }
  growlT = Math.max(0, growlT - dt);
}

function updatePlayer(dt) {
  const p = player;
  p.stun = Math.max(0, p.stun - dt);
  let dx = 0, dy = 0;
  if (keys.KeyW || keys.ArrowUp) dy--;
  if (keys.KeyS || keys.ArrowDown) dy++;
  if (keys.KeyA || keys.ArrowLeft) dx--;
  if (keys.KeyD || keys.ArrowRight) dx++;
  p.running = !!(keys.ShiftLeft || keys.ShiftRight) && (dx || dy);
  let mag = 1;
  if (joy.id !== null) {
    const jx = joy.x - joy.cx, jy = joy.y - joy.cy, jl = Math.hypot(jx, jy);
    if (jl > 6 * SCALE) { dx = jx; dy = jy; mag = Math.min(1, jl / (JOY_R * SCALE)); p.running = mag > 0.9; }
  }
  if (p.stun > 0) { dx = 0; dy = 0; }
  const len = Math.hypot(dx, dy) || 1;
  const sp = (p.running ? 235 : 150) * (inMarsh(p) ? 0.55 : inTea(p) ? 0.75 : 1) * Math.max(0.35, mag);
  p.x += dx / len * sp * dt;
  p.y += dy / len * sp * dt;
  p.moveSp = dx || dy ? sp : 0;
  resolve(p, 14);
  if (touchMode && [...touchRoles.values()].includes('aim')) lastAimT = time; // holding a finger keeps the aim
  if (!touchMode || time - lastAimT < 1.2) p.face = Math.atan2(mouse.y + cam.y - p.y, mouse.x + cam.x - p.x);
  else if (dx || dy) p.face = Math.atan2(dy, dx); // on touch, face where you walk
}

function pickRoamTarget() {
  const R = Math.random;
  for (let i = 0; i < 20; i++) {
    const t = R() < 0.45
      ? { x: VILLAGE.x + (R() - 0.5) * VILLAGE_R * 2.1, y: VILLAGE.y + (R() - 0.5) * VILLAGE_R * 1.8 }
      : { x: EDGE + 40 + R() * (WORLD.w - EDGE * 2 - 80), y: EDGE + 40 + R() * (WORLD.h - EDGE * 2 - 80) };
    if ((L.swim || LAKES.every(l => dist(t, l) > l.r + 30)) && !BUILDINGS.some(b => inRect(t, b, 30)) && !(SEA && t.x > SEA.x - 40)) return t;
  }
  return { x: WORLD.w / 2, y: WORLD.h / 2 };
}

function updateTiger(dt) {
  const t = tiger, p = player;
  if (t.asleep) {
    t.sleepT -= dt;
    if (t.sleepT <= 0) {
      t.asleep = false; t.sed = 55; t.state = 'flee'; t.stateT = 3;
      at(t, sfx.roar);
      pushNews('Sedation wore off — tiger on the move again!', 'மயக்கம் தெளிந்தது — புலி மீண்டும் ஓடுகிறது!');
    }
    return;
  }
  t.sed = Math.max(0, t.sed - L.sedDecay * dt);
  if (t.netT > 0) { // caught in a net: cannot move
    t.netT -= dt; t.spd = 0; t.cornerT = 0;
    if (t.netT <= 0) { t.state = 'flee'; t.stateT = 2.5; t.fleeFrom = null; at(t, sfx.roar); }
    return;
  }
  t.stateT -= dt;
  const dp = dist(t, p);
  const scareR = (p.running ? 300 : 200) * (t.eatT > 0 ? 0.5 : 1); // busy eating: lets you get closer

  if (t.state !== 'charge' && dp < 90 && t.cornerT > L.corner) {
    t.state = 'charge'; t.stateT = 0.9;
    at(t, sfx.roar);
    once('charge', `Cornered tiger charges at ${officerName ? 'Officer ' + officerName : 'officer'}!`, 'சிக்கிய புலி அதிகாரியை தாக்க பாய்ந்தது!');
  } else if (t.state === 'roam' && dp < scareR) {
    t.state = 'flee'; t.stateT = 2.5; t.fleeFrom = null;
  }
  if (t.state !== 'roam') t.eatT = 0;

  let vx = 0, vy = 0, sp = 65;
  if (t.state === 'charge') {
    sp = 270;
    vx = p.x - t.x; vy = p.y - t.y;
    if (dp < 30 && p.stun <= 0) {
      p.hp -= 25; p.stun = 1.2;
      sfx.hurt();
      t.state = 'flee'; t.stateT = 3; t.cornerT = 0;
    } else if (t.stateT <= 0) { t.state = 'flee'; t.stateT = 2; t.cornerT = 0; }
  } else if (t.state === 'flee') {
    sp = L.fleeSpeed;
    const src = t.fleeFrom || p;
    const a = Math.atan2(t.y - src.y, t.x - src.x) + Math.sin(time * 2) * 0.5;
    vx = Math.cos(a); vy = Math.sin(a);
    if (t.stateT <= 0) { t.state = 'roam'; t.tx = 0; t.fleeFrom = null; }
  } else if (t.eatT > 0) { // eating the bait
    sp = 0;
    t.eatT -= dt;
    if (t.eatT <= 0 && t.bait) { t.bait.eaten = true; t.bait = null; }
  } else if (baits.some(b => dist(b, t) < 550)) { // smells the bait
    const b = baits.reduce((m, b) => dist(b, t) < dist(m, t) ? b : m);
    vx = b.x - t.x; vy = b.y - t.y;
    if (dist(b, t) < 24) { t.eatT = 8; t.bait = b; }
  } else {
    if (!t.tx || dist(t, { x: t.tx, y: t.ty }) < 30 || t.stateT <= 0) {
      const g = pickRoamTarget(); t.tx = g.x; t.ty = g.y; t.stateT = 12;
    }
    vx = t.tx - t.x; vy = t.ty - t.y;
  }
  const len = Math.hypot(vx, vy) || 1;
  let ux = vx / len, uy = vy / len;
  if (t.state !== 'charge') for (const f of flares) { // keeps away from burning flares
    const fd = dist(t, f) || 1;
    if (fd < 230) { const k = 2 * (1 - fd / 230); ux += (t.x - f.x) / fd * k; uy += (t.y - f.y) / fd * k; }
  }
  const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  sp *= 1 - Math.min(t.sed, 95) / 140;
  const inWater = L.swim && LAKES.some(l => dist(t, l) < l.r);
  t.swimming = inWater;
  if (inWater) sp *= 0.6; else if (inMarsh(t)) sp *= 0.8; else if (inTea(t)) sp *= 0.9;
  // a roaming tiger waits at the tracks while a train is coming
  if (t.state === 'roam' && RAIL && (train || trainT < 4) && !inRail(t.y, 0) && inRail(t.y + uy * 30, 25)) sp = 0;
  const ox = t.x, oy = t.y;
  t.x += ux * sp * dt;
  t.y += uy * sp * dt;
  resolve(t, 20, L.swim);
  t.x = clamp(t.x, EDGE, WORLD.w - EDGE); t.y = clamp(t.y, EDGE, WORLD.h - EDGE); // forest boundary fence
  if (resolveBarricades(t, 20) && growlT <= 0 && dp < 400) { at(t, sfx.growl); growlT = 3; }
  const moved = Math.hypot(t.x - ox, t.y - oy);
  const blocked = moved < sp * dt * 0.4;
  if (t.state === 'flee' && blocked) t.cornerT += dt;
  else t.cornerT = Math.max(0, t.cornerT - dt * 0.5);
  if (t.state === 'roam' && blocked) t.stateT -= dt * 4; // stuck on a barricade: pick a new target sooner
  if (moved > 0.01) t.heading = Math.atan2(t.y - oy, t.x - ox);
  t.spd = moved / dt;
  t.gait = (t.gait || 0) + moved * 0.16;
  t.trail += moved;
  if (t.trail > 38 && !inWater) {
    t.trail = 0;
    pugmarks.push({ x: t.x, y: t.y, a: t.heading, age: 0, side: pugmarks.length % 2 ? 1 : -1 });
    if (pugmarks.length > 400) pugmarks.shift();
  }
}

function updateVillagers(dt) {
  let anyScared = false;
  for (const v of villagers) {
    if (v.state === 'gone') continue;
    let tx, ty, sp;
    if (v.state === 'evac') {
      tx = BUS.x; ty = BUS.y; sp = 120;
      if (dist(v, BUS) < 30) { v.state = 'gone'; continue; }
    } else if (!tiger.asleep && dist(v, tiger) < 230) {
      anyScared = true; v.scared = true;
      tx = v.x + (v.x - tiger.x); ty = v.y + (v.y - tiger.y); sp = 115;
      v.curious = false;
      panic += L.panicRate * (1 + 0.5 * dawnLevel()) * dt;
    } else if (L.curious && !tiger.asleep && dist(v, tiger) < 560) {
      // curious crowd walks toward the tiger to film it
      v.scared = false; v.curious = true;
      tx = tiger.x; ty = tiger.y; sp = 45;
      once('crowd', 'Crowd gathers to film the tiger on phones!', 'புலியை செல்போனில் படம் பிடிக்க கூட்டம் கூடுகிறது!');
    } else {
      v.scared = false; v.curious = false;
      v.t -= dt;
      if (v.t <= 0) {
        v.t = 2 + Math.random() * 4;
        const roam = 1 + 0.6 * dawnLevel(); // daytime: people walk further out
        v.tx = VILLAGE.x + (Math.random() - 0.5) * VILLAGE_R * 1.8 * roam;
        v.ty = VILLAGE.y + (Math.random() - 0.5) * VILLAGE_R * 1.5 * roam;
      }
      tx = v.tx; ty = v.ty; sp = 35;
    }
    const dx = tx - v.x, dy = ty - v.y, l = Math.hypot(dx, dy);
    if (l > 2) { v.x += dx / l * sp * dt; v.y += dy / l * sp * dt; }
    resolve(v, 9);
  }
  if (anyScared) once('panic', 'Tiger spotted near village — residents panic!', 'கிராமத்தில் புலி — மக்கள் பதற்றம்!');
  else panic -= 3 * dt;
  panic = clamp(panic, 0, 100);
  panicPeak = Math.max(panicPeak, panic);
  if (villagers.every(v => v.state === 'gone'))
    once('allsafe', 'All villagers safely evacuated', 'அனைத்து மக்களும் பாதுகாப்பாக வெளியேற்றப்பட்டனர்');
}

function updateDarts(dt) {
  for (const d of darts) {
    d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
    if (trees.some(t => dist(d, t) < t.r) || BUILDINGS.some(b => inRect(d, b))) d.life = 0;
    if (d.life > 0 && !tiger.asleep && dist(d, tiger) < 24) {
      d.life = 0;
      tiger.sed += d.amt;
      tiger.state = 'flee'; tiger.stateT = 3; tiger.fleeFrom = null;
      sfx.hit();
      if (tiger.sed >= OVERDOSE_AT) {
        pushNews('Tiger overdosed — vets rush in', 'அதிக மயக்க மருந்து — மருத்துவர்கள் விரைவு');
        lose('Overdose! Too much sedative harmed the tiger.');
      } else if (tiger.sed >= SLEEP_AT) {
        tiger.asleep = true; tiger.sleepT = 25;
        sfx.sleep();
        pushNews('Tiger sedated! Officers move in for capture', 'புலி மயக்கமடைந்தது! அதிகாரிகள் நெருங்குகின்றனர்');
      } else {
        pushNews('Tranquilizer dart hits the tiger', 'புலிக்கு மயக்க ஊசி செலுத்தப்பட்டது');
      }
    }
  }
  darts = darts.filter(d => d.life > 0);
}

function inMarsh(e) { return MARSH.some(m => dist(e, m) < m.r); }

// ---------- traffic (level: Kelambakkam Road) ----------
const VEHICLE_KINDS = [
  { kind: 'car', len: 46, wid: 22, colors: ['#c62828', '#eeeeee', '#1565c0', '#9e9e9e', '#212121'], max: 230 },
  { kind: 'bus', len: 96, wid: 30, colors: ['#2e7d32', '#1565c0'], max: 180 },
  { kind: 'lorry', len: 84, wid: 30, colors: ['#ef6c00', '#f9a825'], max: 160 },
];
function placeVehicle(v) {
  v.x = v.horiz ? v.start + v.pos : v.lp;
  v.y = v.horiz ? v.lp : v.start + v.pos;
}
function makeVehicles() {
  const R = rng(55 + levelIdx), out = [];
  for (const r of ROADS) {
    const horiz = r.w > r.h, length = horiz ? r.w : r.h;
    // India drives on the left
    const lanes = horiz ? [[r.y + r.h * 0.28, 1], [r.y + r.h * 0.72, -1]] : [[r.x + r.w * 0.72, 1], [r.x + r.w * 0.28, -1]];
    for (const [lp, dir] of lanes) {
      const n = Math.max(2, Math.round(length / 650));
      for (let i = 0; i < n; i++) {
        const k = VEHICLE_KINDS[R() < 0.6 ? 0 : R() < 0.5 ? 1 : 2];
        const v = { horiz, lp, dir, start: horiz ? r.x : r.y, length, pos: (i + R() * 0.5) * length / n,
          max: k.max * (0.85 + R() * 0.3), speed: 0, len: k.len, wid: k.wid, kind: k.kind,
          color: k.colors[Math.floor(R() * k.colors.length)], honkT: 0 };
        v.speed = v.max; placeVehicle(v); out.push(v);
      }
    }
  }
  return out;
}
// is point p ahead of vehicle v, in its lane, within range?
function vehAhead(v, p, laneTol, range) {
  const along = (v.horiz ? p.x - v.x : p.y - v.y) * v.dir;
  const perp = Math.abs(v.horiz ? p.y - v.y : p.x - v.x);
  return along > 0 && along < range && perp < laneTol;
}
function updateTraffic(dt) {
  for (const v of vehicles) {
    v.honkT = Math.max(0, v.honkT - dt);
    const front = v.len / 2;
    const atBarricade = barricades.some(b => vehAhead(v, b, 60, front + 130));
    const tigerAhead = vehAhead(v, tiger, 70, front + 220);
    const playerAhead = vehAhead(v, player, 24, front + 90);
    if (atBarricade) once('traffic', `Police halt traffic on ${L.place}`, `${L.placeTa} போக்குவரத்து நிறுத்தம்`);
    if ((tigerAhead || playerAhead) && v.honkT <= 0 && v.speed > 40) {
      at(v, sfx.honk); v.honkT = 2;
      if (tigerAhead && !tiger.asleep) {
        tiger.state = 'flee'; tiger.stateT = 2; panic += 4;
        once('roadtiger', 'Tiger crosses the highway — vehicles brake hard!', 'நெடுஞ்சாலையை கடக்கும் புலி — வாகனங்கள் திடீர் நிறுத்தம்!');
      }
    }
    const target = atBarricade || tigerAhead || playerAhead ? 0 : v.max;
    v.speed += clamp(target - v.speed, -420 * dt, 150 * dt);
    v.pos += v.dir * v.speed * dt;
    if (v.pos > v.length + 150) v.pos = -150;
    if (v.pos < -150) v.pos = v.length + 150;
    placeVehicle(v);
    const hx = (v.horiz ? v.len : v.wid) / 2, hy = (v.horiz ? v.wid : v.len) / 2;
    const hits = (e, r) => Math.abs(e.x - v.x) < hx + r && Math.abs(e.y - v.y) < hy + r;
    if (v.speed > 120 && hits(tiger, 12)) {
      pushNews('Tiger hit by a vehicle on the highway', 'நெடுஞ்சாலையில் வாகனம் மோதி புலி காயம்');
      lose('A vehicle hit the tiger. Stop the traffic with barricades!');
    }
    if (v.speed > 60 && player.stun <= 0 && hits(player, 10)) { player.hp -= 20; player.stun = 1; sfx.hurt(); }
  }
}

// ---------- elephants (level: Mudumalai) ----------
function updateElephants(dt) {
  herd.t -= dt;
  if (herd.t <= 0 || dist(herd, { x: herd.tx, y: herd.ty }) < 40) {
    herd.t = 15 + Math.random() * 10;
    for (let i = 0; i < 20; i++) {
      const tx = 200 + Math.random() * (WORLD.w - 400), ty = 200 + Math.random() * (WORLD.h - 400);
      if (dist({ x: tx, y: ty }, VILLAGE) > VILLAGE_R + 250) { herd.tx = tx; herd.ty = ty; break; }
    }
  }
  const hl = Math.hypot(herd.tx - herd.x, herd.ty - herd.y) || 1;
  herd.x += (herd.tx - herd.x) / hl * 24 * dt; herd.y += (herd.ty - herd.y) / hl * 24 * dt;
  for (const e of elephants) {
    e.cool = Math.max(0, e.cool - dt);
    const dp = dist(e, player);
    // mock charge when the officer comes too close
    if (e.chargeT <= 0 && e.cool <= 0 && dp < 120) {
      e.chargeT = 1.3; at(e, sfx.trumpet);
      once('elephant', 'Wild elephant charges at the officer!', 'காட்டு யானை அதிகாரியை விரட்டியது!');
    }
    let tx = herd.x + e.ox, ty = herd.y + e.oy, sp = 30;
    if (e.chargeT > 0) { e.chargeT -= dt; tx = player.x; ty = player.y; sp = 135; if (e.chargeT <= 0) e.cool = 4; }
    const dx = tx - e.x, dy = ty - e.y, l = Math.hypot(dx, dy);
    if (l > 3) { e.x += dx / l * sp * dt; e.y += dy / l * sp * dt; e.heading = Math.atan2(dy, dx); }
    if (dp < 34 * e.size + 14 && player.stun <= 0) {
      player.hp -= 30; player.stun = 1.3; sfx.hurt();
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      player.x += Math.cos(a) * 70; player.y += Math.sin(a) * 70; resolve(player, 14);
      e.chargeT = 0; e.cool = 4;
    }
  }
}

// ---------- trains (level: GST Road railway) ----------
const TRAIN_LEN = 640;
function updateTrain(dt) {
  if (!train) {
    const before = trainT;
    trainT -= dt;
    if (before > 3 && trainT <= 3) sfx.horn();
    if (trainT <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      train = { dir, x: dir > 0 ? -TRAIN_LEN : WORLD.w, speed: 650 };
      sfx.horn();
      once('train', 'Train passes as tiger roams near the tracks!', 'புலி சுற்றும் தண்டவாளத்தில் ரயில்!');
    }
    return;
  }
  train.x += train.dir * train.speed * dt;
  const onTrain = e => inRail(e.y, 12) && e.x > train.x - 10 && e.x < train.x + TRAIN_LEN + 10;
  if (onTrain(tiger)) {
    pushNews('Tiger hit by a train near GST Road', 'ஜி.எஸ்.டி சாலை அருகே ரயில் மோதி புலி காயம்');
    lose('The train hit the tiger. Keep it off the tracks when you hear the horn!');
  }
  if (onTrain(player) && player.stun <= 0) {
    player.hp -= 40; player.stun = 1.2; sfx.hurt();
    player.y = player.y < RAIL.y + RAIL.h / 2 ? RAIL.y - 30 : RAIL.y + RAIL.h + 30;
  }
  if ((train.dir > 0 && train.x > WORLD.w) || (train.dir < 0 && train.x < -TRAIN_LEN)) { train = null; trainT = RAIL.every; }
}

// ---------- draw ----------
function draw(noHud = false) {
  ctx.fillStyle = '#2f4a22';
  ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  TEA.forEach((t, i) => ctx.drawImage(teaLayers[i], t.x, t.y));
  if (L.sand) drawSand();
  if (SEA) { // the sea carries on past the map edge
    ctx.fillStyle = '#071c33'; ctx.fillRect(WORLD.w, -OUT, OUT, WORLD.h + OUT * 2);
    ctx.fillStyle = '#0f3556'; ctx.fillRect(SEA.x, -OUT, WORLD.w - SEA.x, OUT); ctx.fillRect(SEA.x, WORLD.h, WORLD.w - SEA.x, OUT);
    drawSea();
  }
  // roads
  ctx.fillStyle = '#4a4a4a';
  for (const r of ROADS) { const e = roadExt(r); ctx.fillRect(e.x, e.y, e.w, e.h); }
  ctx.strokeStyle = '#d8c25a'; ctx.setLineDash([30, 25]); ctx.lineWidth = 3;
  ctx.beginPath();
  for (const r0 of ROADS) {
    const r = roadExt(r0);
    if (r.w > r.h) { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); }
    else { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); }
  }
  ctx.stroke(); ctx.setLineDash([]);

  if (RAIL) drawRail();
  for (const m of MARSH) drawMarsh(m);

  // lakes
  for (const l of LAKES) {
    ctx.fillStyle = '#3d5a2a'; ctx.beginPath(); ctx.arc(l.x, l.y, l.r + 8, 0, Math.PI * 2); ctx.fill();
    const lg = ctx.createRadialGradient(l.x, l.y, l.r * 0.2, l.x, l.y, l.r);
    lg.addColorStop(0, '#143a55'); lg.addColorStop(1, '#22597a');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
  }

  if (ZOO) drawZoo();
  for (const v of vehicles) drawVehicle(v);
  if (train) drawTrain();

  // bus
  ctx.fillStyle = '#c9a227'; ctx.fillRect(BUS.x - 40, BUS.y - 18, 80, 36);
  ctx.fillStyle = '#222'; ctx.font = `bold 11px ${FONT}`; ctx.fillText('EVAC BUS', BUS.x - 28, BUS.y + 4);

  // village ground (packed earth) + houses
  const VR = VILLAGE_R + 80;
  const vg = ctx.createRadialGradient(VILLAGE.x, VILLAGE.y, 50, VILLAGE.x, VILLAGE.y, VR);
  vg.addColorStop(0, 'rgba(150,115,70,0.55)'); vg.addColorStop(1, 'rgba(150,115,70,0)');
  ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(VILLAGE.x, VILLAGE.y, VR, 0, Math.PI * 2); ctx.fill();
  for (const h of huts) drawHouse(h);
  for (const b of BUILDINGS) drawBuilding(b);
  if (LIGHTHOUSE) drawLighthouse();

  // pugmarks
  for (const p of pugmarks) {
    const a = Math.max(0, 1 - p.age / 70);
    ctx.save();
    ctx.translate(p.x + Math.cos(p.a + Math.PI / 2) * 7 * p.side, p.y + Math.sin(p.a + Math.PI / 2) * 7 * p.side);
    ctx.rotate(p.a);
    ctx.fillStyle = `rgba(25,15,5,${0.75 * a})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 5, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = -1; i <= 2; i++) { ctx.beginPath(); ctx.arc(6, (i - 0.5) * 3.5, 1.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  // villagers
  for (const v of villagers) {
    if (v.state === 'gone') continue;
    ctx.fillStyle = v.state === 'evac' ? '#6ad3ff' : v.scared ? '#ff6a6a' : '#e0c090';
    ctx.beginPath(); ctx.arc(v.x, v.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(v.x, v.y - 2, 4, 0, Math.PI * 2); ctx.fill();
    if (v.curious) { // phone screen glow
      ctx.fillStyle = 'rgba(200,230,255,0.9)'; ctx.fillRect(v.x + 6, v.y - 10, 4, 6);
      ctx.fillStyle = 'rgba(200,230,255,0.15)'; ctx.beginPath(); ctx.arc(v.x + 8, v.y - 7, 14, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawFence();
  drawBarricades();
  drawGearWorld();
  drawTiger();
  if (tiger.netT > 0) drawNetOnTiger();
  for (const d of dogs) drawDog(d);
  for (const e of elephants) drawElephant(e);
  drawPlayer();

  // darts
  ctx.strokeStyle = '#ffeb7a'; ctx.lineWidth = 3;
  for (const d of darts) {
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.vx * 0.02, d.y - d.vy * 0.02); ctx.stroke();
  }

  for (const p of palms) drawPalm(p);
  // trees on top (canopy cover); scenery trees beyond the edge only when on screen
  const vis = t => t.x > cam.x - 60 && t.x < cam.x + VW + 60 && t.y > cam.y - 60 && t.y < cam.y + VH + 60;
  for (const t of [...trees, ...outerTrees.filter(vis)]) {
    ctx.fillStyle = '#1e3314'; ctx.beginPath(); ctx.arc(t.x + 3, t.y + 4, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d5a1e'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c7228'; ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const l of lamps) drawLamp(l);
  ctx.restore();

  drawFog();
  if (L.mist) drawMist();
  if (L.rain) drawRain();
  if (noHud) return;
  drawDroneMarker();
  drawHUD();
}

function drawGearWorld() {
  for (const b of baits) { // meat on a banana leaf
    ctx.fillStyle = '#2e7d32'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 16, 9, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8e2b1f'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 9, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eee'; ctx.fillRect(b.x + 5, b.y - 2, 9, 3);
  }
  for (const f of flares) {
    const fl = 0.75 + Math.random() * 0.25;
    ctx.fillStyle = `rgba(255,80,40,${0.35 * fl})`; ctx.beginPath(); ctx.arc(f.x, f.y, 26 * fl, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5722';
    for (let i = 0; i < 4; i++) ctx.fillRect(f.x + (Math.random() - 0.5) * 22, f.y - Math.random() * 24, 2, 2);
  }
  ctx.strokeStyle = '#d7ccc8'; ctx.lineWidth = 1.5;
  for (const n of nets) { // spinning net in flight
    ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(n.life * 12);
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2);
    for (let i = -12; i <= 12; i += 8) { ctx.moveTo(i, -16); ctx.lineTo(i, 16); ctx.moveTo(-16, i); ctx.lineTo(16, i); }
    ctx.stroke(); ctx.restore();
  }
}
function drawNetOnTiger() {
  ctx.save(); ctx.translate(tiger.x, tiger.y); ctx.rotate(tiger.heading);
  ctx.beginPath(); ctx.ellipse(0, 0, 48, 26, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(230,220,200,0.85)'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = -60; i <= 60; i += 9) { ctx.moveTo(i, -30); ctx.lineTo(i + 30, 30); ctx.moveTo(i, 30); ctx.lineTo(i + 30, -30); }
  ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(230,220,200,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(tiger.x, tiger.y, 48, 30, tiger.heading, 0, Math.PI * 2); ctx.stroke();
}
function drawDog(d) {
  ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.heading);
  const leg = Math.sin(d.gait) * 4;
  ctx.fillStyle = '#3e2723';
  ctx.fillRect(-9 + leg, -6, 3, 3); ctx.fillRect(-9 - leg, 3, 3, 3); ctx.fillRect(5 - leg, -6, 3, 3); ctx.fillRect(5 + leg, 3, 3, 3);
  ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 5, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.fillStyle = '#5d4037'; ctx.beginPath(); ctx.ellipse(12, 0, 5, 4, 0, 0, Math.PI * 2); ctx.fill(); // head
  ctx.fillStyle = '#1565c0'; ctx.fillRect(7, -4, 2, 8); // police collar
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(-16, Math.sin(time * 14) * 3); ctx.stroke();
  ctx.restore();
}
function drawRain() {
  if (rainDrops.length === 0) for (let i = 0; i < 260; i++) rainDrops.push({ x: Math.random(), y: Math.random(), sp: 0.9 + Math.random() * 0.6, l: 10 + Math.random() * 12 });
  ctx.strokeStyle = 'rgba(170,190,230,0.35)'; ctx.lineWidth = 1; ctx.beginPath();
  for (const d of rainDrops) {
    const y = ((d.y * (VH + 40) + time * 900 * d.sp) % (VH + 40)) - 20;
    const x = ((d.x * (VW + 100) - time * 200 * d.sp) % (VW + 100) + VW + 100) % (VW + 100) - 50;
    ctx.moveTo(x, y); ctx.lineTo(x - d.l * 0.22, y + d.l);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(170,190,230,0.25)';
  for (let i = 0; i < 18; i++) { // splashes
    const x = Math.random() * VW, y = Math.random() * VH;
    ctx.beginPath(); ctx.ellipse(x, y, 4, 1.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (bolt > 0) {
    const f = bolt > 0.75 ? 1 : bolt * (0.6 + 0.4 * Math.sin(time * 60));
    ctx.fillStyle = `rgba(220,230,255,${0.35 * f})`; ctx.fillRect(0, 0, VW, VH);
  }
}

// ---- realistic top-down tiger (procedural) ----
// body outline: [x, half-width], hips at the back (-x), shoulders at the front (+x)
const TIGER_BODY = [[-36, 7], [-30, 13], [-20, 14], [-8, 11], [4, 13], [16, 15], [24, 11]];
function tigerHalfWidth(x) {
  for (let i = 1; i < TIGER_BODY.length; i++) {
    const [x0, w0] = TIGER_BODY[i - 1], [x1, w1] = TIGER_BODY[i];
    if (x <= x1) return w0 + (w1 - w0) * (x - x0) / (x1 - x0);
  }
  return 10;
}
const TIGER_STRIPES = (() => {
  const R = rng(99), out = [];
  for (let x = -32; x < 22; x += 4.2 + R() * 1.6) {
    for (const s of [-1, 1]) {
      const hw = tigerHalfWidth(x);
      out.push({ x: x + (R() - 0.5) * 1.5, s, hw, depth: 0.25 + R() * 0.7, bend: 2 + R() * 4, w: 1.8 + R() * 1.6 });
    }
  }
  return out;
})();
function smoothClosed(c, pts) {
  c.beginPath();
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  c.moveTo(start[0], start[1]);
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    c.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
  }
  c.closePath();
}

// ---- realistic top-down village houses ----
// hip roof: four faces meeting at a ridge, lit from the top-left
function hipRoof(x, y, w, h, light, mid, dark, texture) {
  const r = h / 2, rx0 = x + r, rx1 = x + w - r, ry = y + h / 2;
  const faces = [
    [[x, y], [x + w, y], [rx1, ry], [rx0, ry], light],          // top face
    [[x, y + h], [x + w, y + h], [rx1, ry], [rx0, ry], dark],   // bottom face
    [[x, y], [rx0, ry], [x, y + h], null, mid],                 // left
    [[x + w, y], [rx1, ry], [x + w, y + h], null, mid],         // right
  ];
  for (const [a, b, c, d, col] of faces) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); if (d) ctx.lineTo(...d); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); texture(); ctx.restore();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry);
  ctx.moveTo(x, y); ctx.lineTo(rx0, ry); ctx.lineTo(x, y + h);
  ctx.moveTo(x + w, y); ctx.lineTo(rx1, ry); ctx.lineTo(x + w, y + h); ctx.stroke();
}

function drawKolam(cx, cy) {
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
    ctx.beginPath(); ctx.arc(cx + i * 5, cy + j * 5, 0.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.8;
  for (let i = -1; i <= 1; i += 2) {
    ctx.beginPath(); ctx.ellipse(cx + i * 5, cy, 6, 4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(cx, cy, 13, 8, 0, 0, Math.PI * 2); ctx.stroke();
}

function drawHouse(hs) {
  const { x, y, w, h, type, seed } = hs;
  const R = rng(seed + 11);
  if (type === 'stall') { // beach food stall: striped canopy + string lights
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 5, y + 5, w, h);
    const [c1, c2] = [['#e53935', '#fff'], ['#1e88e5', '#fdd835'], ['#43a047', '#fff']][seed % 3];
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.fillRect(x + i * w / 6, y, w / 6 + 0.5, h); }
    ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    for (let i = 0; i <= 6; i++) {
      ctx.fillStyle = ['#ffeb3b', '#ff5252', '#69f0ae'][(i + Math.floor(time * 3)) % 3];
      ctx.beginPath(); ctx.arc(x + i * w / 6, y + h + 3, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 6, y + 6, w, h);
  // front thinnai (raised verandah) and doorstep on the south side
  ctx.fillStyle = '#b8a48a'; ctx.fillRect(x + 8, y + h - 2, w - 16, 9);
  ctx.fillStyle = '#5d4030'; ctx.fillRect(x + w / 2 - 5, y + h + 3, 10, 4);
  drawKolam(x + w / 2, y + h + 18);

  if (type === 'tile') {
    // red Mangalore clay tiles
    hipRoof(x, y, w, h, '#c4553a', '#a8462f', '#8a3a27', () => {
      ctx.strokeStyle = 'rgba(60,20,10,0.45)'; ctx.lineWidth = 1;
      for (let yy = y + 4; yy < y + h; yy += 4) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(60,20,10,0.25)';
      for (let xx = x + 3; xx < x + w; xx += 6) { ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); ctx.stroke(); }
      ctx.fillStyle = 'rgba(40,40,30,0.18)'; // weathered patches
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + R() * w, y + R() * h, 4 + R() * 5, 0, Math.PI * 2); ctx.fill(); }
    });
  } else if (type === 'thatch') {
    // coconut-leaf thatch: straw strokes + ragged edge
    ctx.fillStyle = '#6e5a2e';
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 + 5, h / 2 + 5, 0, 0, Math.PI * 2); ctx.fill();
    hipRoof(x, y, w, h, '#c9a860', '#ab8c4a', '#8f7339', () => {
      ctx.lineWidth = 1;
      for (let i = 0; i < 160; i++) {
        const px = x + R() * w, py = y + R() * h, a = (py < y + h / 2 ? 1 : -1) * (Math.PI / 2 + (R() - 0.5) * 0.4);
        ctx.strokeStyle = R() < 0.5 ? 'rgba(90,70,30,0.5)' : 'rgba(235,210,140,0.45)';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 6, py + Math.sin(a) * 6); ctx.stroke();
      }
    });
    ctx.strokeStyle = '#5a4520'; ctx.lineWidth = 3; // ridge bundle
    ctx.beginPath(); ctx.moveTo(x + h / 2, y + h / 2); ctx.lineTo(x + w - h / 2, y + h / 2); ctx.stroke();
  } else {
    // flat concrete terrace house: parapet, stair room, black water tank
    const wall = ['#e9dcc3', '#cfe0e8', '#efd3d3'][seed % 3];
    ctx.fillStyle = wall; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#bdb3a1'; ctx.fillRect(x + 4, y + 4, w - 8, h - 8); // terrace floor
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 4 + R() * (w - 20), y + 4 + R() * (h - 16), 10 + R() * 8, 5); // damp stains
    ctx.strokeStyle = wall; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); // parapet
    ctx.fillStyle = '#d8cbb0'; ctx.fillRect(x + w - 26, y + 6, 20, 18); // stair headroom
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x + w - 26, y + 24, 20, 3);
    ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(x + 16, y + 16, 8, 0, Math.PI * 2); ctx.fill(); // tank
    ctx.strokeStyle = '#444'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + 16, y + 16, 4, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#777'; ctx.beginPath(); ctx.moveTo(x + 10, y + h - 14); ctx.lineTo(x + w - 10, y + h - 14); ctx.stroke(); // clothesline
    for (const [cx, c] of [[x + 18, '#e53935'], [x + 28, '#1e88e5'], [x + 40, '#fdd835']]) { ctx.fillStyle = c; ctx.fillRect(cx, y + h - 14, 6, 7); }
  }
}

function renderTea(t) {
  const c = document.createElement('canvas'); c.width = t.w; c.height = t.h;
  const g = c.getContext('2d'), R = rng(Math.floor(t.x * 3 + t.y));
  g.fillStyle = '#3a2d1c'; g.fillRect(0, 0, t.w, t.h); // soil paths
  const shades = ['#2f5a22', '#376626', '#40732c', '#2a5020'];
  for (let y = 12; y < t.h - 6; y += 26) {
    for (let x = 6; x < t.w - 4; x += 10) {
      const r = 8 + R() * 3, yy = y + Math.sin(x * 0.02 + y) * 2 + R() * 2;
      g.fillStyle = shades[Math.floor(R() * shades.length)];
      g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(140,200,90,0.18)';
      g.beginPath(); g.arc(x - 2, yy - 3, r * 0.45, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

function drawSand() {
  const s = L.sand;
  const g = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
  g.addColorStop(0, '#8f7f58'); g.addColorStop(1, '#b8a476');
  ctx.fillStyle = g; ctx.fillRect(s.x, s.y, s.w, s.h);
  const R = rng(77); ctx.fillStyle = 'rgba(70,60,40,0.25)'; // footprints / ripples
  for (let i = 0; i < 260; i++) { ctx.beginPath(); ctx.ellipse(s.x + R() * s.w, s.y + R() * s.h, 3, 1.5, R() * 3, 0, Math.PI * 2); ctx.fill(); }
}

function drawSea() {
  const g = ctx.createLinearGradient(SEA.x, 0, WORLD.w, 0);
  g.addColorStop(0, '#16507a'); g.addColorStop(1, '#071c33');
  ctx.fillStyle = g; ctx.fillRect(SEA.x, 0, WORLD.w - SEA.x, WORLD.h);
  // breaking waves along the shore
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = `rgba(230,245,255,${0.55 - k * 0.15})`; ctx.lineWidth = 3 - k;
    ctx.beginPath();
    for (let y = 0; y <= WORLD.h; y += 20) {
      const x = SEA.x + k * 28 + Math.sin(y * 0.018 + time * 1.6 + k) * 9 + Math.sin(time * 0.8 + k * 2) * 6;
      y === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawBuilding(b) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(b.x + 12, b.y + 12, b.w, b.h); // tall shadow
  const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
  g.addColorStop(0, '#6f7883'); g.addColorStop(1, '#4b535c');
  ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#8e98a3'; ctx.lineWidth = 6; ctx.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); // parapet
  // light spilling from windows on the edges
  ctx.strokeStyle = 'rgba(255,214,130,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); ctx.setLineDash([]);
  const R = rng(Math.floor(b.x + b.y));
  ctx.fillStyle = '#9aa3ad'; // AC units
  for (let i = 0; i < 6; i++) ctx.fillRect(b.x + 20 + R() * (b.w - 60), b.y + 20 + R() * (b.h - 60), 18, 12);
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(b.x + b.w - 30, b.y + 30, 12, 0, Math.PI * 2); ctx.fill(); // water tank
  if (b.w * b.h > 80000) { // helipad on big towers
    ctx.strokeStyle = '#fdd835'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fdd835'; ctx.font = `bold 30px ${FONT}`; ctx.fillText('H', b.x + b.w / 2 - 10, b.y + b.h / 2 + 11);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(b.name || '', b.x + 16, b.y + b.h - 16);
}

function drawLamp(l) {
  const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 70);
  g.addColorStop(0, 'rgba(255,224,150,0.35)'); g.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = g; ctx.fillRect(l.x - 70, l.y - 70, 140, 140);
  ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(l.x, l.y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(l.x, l.y, 2.5, 0, Math.PI * 2); ctx.fill();
}

function drawLighthouse() {
  const { x, y } = LIGHTHOUSE;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 30, y + 20, 46, 30, 0.5, 0, Math.PI * 2); ctx.fill();
  for (const [r, c] of [[38, '#eeeeee'], [31, '#c62828'], [24, '#eeeeee'], [17, '#c62828']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
}

function drawElephant(e) {
  const s = e.size, charging = e.chargeT > 0;
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.heading); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(-2, 6, 40, 27, 0, 0, Math.PI * 2); ctx.fill();
  const walk = Math.sin(time * 4 + e.phase);
  ctx.fillStyle = '#4e4e52'; // legs
  for (const [lx, ly] of [[18, -17], [18, 17], [-18, -17], [-18, 17]]) {
    ctx.beginPath(); ctx.ellipse(lx + walk * 3 * Math.sign(lx * ly), ly, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  const bg = ctx.createRadialGradient(-4, -6, 4, 0, 0, 36);
  bg.addColorStop(0, '#8a8a90'); bg.addColorStop(1, '#55555b');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 0, 34, 23, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.strokeStyle = 'rgba(40,40,45,0.35)'; ctx.lineWidth = 1; // skin wrinkles
  for (let i = -20; i <= 20; i += 8) { ctx.beginPath(); ctx.moveTo(i, -18); ctx.quadraticCurveTo(i + 3, 0, i, 18); ctx.stroke(); }
  ctx.strokeStyle = '#55555b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-44, Math.sin(time * 5 + e.phase) * 4); ctx.stroke(); // tail
  const flap = charging ? 1.35 : 1 + Math.sin(time * 2.5 + e.phase) * 0.08;
  ctx.fillStyle = '#6b6b71'; // ears
  for (const sy of [-1, 1]) { ctx.beginPath(); ctx.ellipse(26, sy * 17 * flap, 9, 15 * flap, sy * 0.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#77777d'; ctx.beginPath(); ctx.arc(34, 0, 13, 0, Math.PI * 2); ctx.fill(); // head
  ctx.strokeStyle = '#f5f0e1'; ctx.lineWidth = 3; ctx.lineCap = 'round'; // tusks
  ctx.beginPath(); ctx.moveTo(42, -5); ctx.lineTo(53, -8); ctx.moveTo(42, 5); ctx.lineTo(53, 8); ctx.stroke();
  ctx.strokeStyle = '#6b6b71'; ctx.lineWidth = 6; // trunk
  const sw = charging ? 0 : Math.sin(time * 1.8 + e.phase) * 10;
  ctx.beginPath(); ctx.moveTo(45, 0); ctx.quadraticCurveTo(60, sw, 64, sw * 1.6); ctx.stroke();
  ctx.restore();
}

function drawMist() {
  // slow-drifting mist banks over the fog (screen space, anchored to the world so they parallax)
  for (let i = 0; i < 7; i++) {
    const wx = ((i * 520 + time * (14 + i * 3)) % (WORLD.w + 600)) - 300, wy = (i * 337) % WORLD.h;
    const x = wx - cam.x, y = wy - cam.y, r = 280 + (i % 3) * 90;
    if (x < -r || x > VW + r || y < -r || y > VH + r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(210,220,230,0.28)'); g.addColorStop(1, 'rgba(210,220,230,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawPalm(p) {
  ctx.save(); ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(8, 8, 26, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(p.rot);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI * 2 / 8);
    ctx.fillStyle = i % 2 ? '#3f7a2a' : '#356a22';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -6, 30, 2); ctx.quadraticCurveTo(14, 3, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,10,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -2, 30, 2); ctx.stroke();
  }
  ctx.fillStyle = '#6b4f2a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6a2e'; // coconuts
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.1) * 5, Math.sin(i * 2.1) * 5, 2.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function drawTiger() {
  const t = tiger;
  if (t.swimming) {
    ctx.strokeStyle = 'rgba(200,230,255,0.5)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const r = 30 + ((time * 30 + i * 15) % 45);
      ctx.beginPath(); ctx.ellipse(t.x, t.y, r * 1.3, r, t.heading, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const moving = t.asleep ? 0 : clamp((t.spd || 0) / 80, 0, 1);
  const g = t.gait || 0;
  const breathe = t.asleep ? 1 + Math.sin(time * 2) * 0.05 : 1;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.heading);
  ctx.scale(1.1, 1.1);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(-2, 4, 42, 18, 0, 0, Math.PI * 2); ctx.fill();

  // tail: chain of segments with rings and a black tip
  let tx = -35, ty = 0, ta = Math.PI;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    ta += t.asleep ? 0.2 : Math.sin(time * 3 - i * 0.5) * (0.1 + moving * 0.08);
    const nx = tx + Math.cos(ta) * 5, ny = ty + Math.sin(ta) * 5;
    ctx.strokeStyle = i >= 8 ? '#120a04' : (i % 2 === 1 && i > 1) ? '#24140a' : '#d9792a';
    ctx.lineWidth = 5.5 - i * 0.3;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(nx, ny); ctx.stroke();
    tx = nx; ty = ny;
  }

  // legs (diagonal gait: front-left with back-right)
  const legs = t.asleep
    ? [[14, -9, 26, -8, 0], [14, 9, 26, 8, 0], [-22, -9, -16, -15, 0], [-22, 9, -16, 15, 0]]
    : [[14, -10, 14, -18, 0], [14, 10, 14, 18, Math.PI], [-22, -9, -22, -17, Math.PI], [-22, 9, -22, 17, 0]];
  for (const [bx, by, px, py, ph] of legs) {
    const sw = Math.sin(g + ph) * 7 * moving;
    ctx.strokeStyle = '#c56a1e'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(px + sw, py); ctx.stroke();
    ctx.fillStyle = '#ecc590';
    ctx.beginPath(); ctx.ellipse(px + sw + 1.5, py, 4.5, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  }

  // body
  ctx.save();
  ctx.scale(1, breathe);
  const top = TIGER_BODY.map(([x, w]) => [x, -w]);
  const bottom = TIGER_BODY.slice().reverse().map(([x, w]) => [x, w]);
  const outline = [[-38, 0], ...top, [28, 0], ...bottom];
  smoothClosed(ctx, outline);
  const grad = ctx.createLinearGradient(0, -16, 0, 16);
  grad.addColorStop(0, '#f3e4c8'); grad.addColorStop(0.15, '#ea9440');
  grad.addColorStop(0.5, '#c9631a'); grad.addColorStop(0.85, '#ea9440'); grad.addColorStop(1, '#f3e4c8');
  ctx.fillStyle = grad; ctx.fill();
  ctx.save();
  ctx.clip();
  // stripes: curved, tapered strokes from the flank toward the spine
  ctx.strokeStyle = '#1b0f06';
  for (const s of TIGER_STRIPES) {
    const ex = s.x + s.bend, ey = s.s * s.hw * (1 - s.depth);
    ctx.lineWidth = s.w;
    ctx.beginPath();
    ctx.moveTo(s.x - 1, s.s * (s.hw + 3));
    ctx.quadraticCurveTo(s.x + s.bend * 0.2, s.s * s.hw * 0.75, ex, ey);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // head
  ctx.save();
  ctx.translate(2.5, 0);
  ctx.rotate(Math.sin(g) * 0.04 * moving);
  // ears: black backs with white spot
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1b0f06'; ctx.beginPath(); ctx.arc(25, s * 9.5, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5eee2'; ctx.beginPath(); ctx.arc(24.5, s * 9.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // cheek ruffs
  ctx.fillStyle = '#f5eee2';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(30, s * 9.5, 5.5, 4, s * 0.3, 0, Math.PI * 2); ctx.fill(); }
  // skull
  const hg = ctx.createRadialGradient(31, 0, 2, 31, 0, 12);
  hg.addColorStop(0, '#d26e1f'); hg.addColorStop(1, '#ec9a46');
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(31, 0, 10.5, 10, 0, 0, Math.PI * 2); ctx.fill();
  // forehead and cheek stripes
  ctx.strokeStyle = '#1b0f06'; ctx.lineWidth = 1.4;
  for (const [x0, y0, x1, y1] of [[25, -2.5, 30, -1], [25, 2.5, 30, 1], [24, 0, 29, 0], [27, -6, 31, -4], [27, 6, 31, 4]]) {
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(28, s * 13); ctx.quadraticCurveTo(31, s * 10, 33, s * 11); ctx.stroke();
  }
  // white brows + eyes
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#f5eee2'; ctx.beginPath(); ctx.arc(32.5, s * 5.2, 2.3, 0, Math.PI * 2); ctx.fill();
    if (t.asleep) {
      ctx.strokeStyle = '#1b0f06'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(34, s * 3.5); ctx.lineTo(35, s * 6); ctx.stroke();
    } else {
      ctx.fillStyle = '#e8b830'; ctx.beginPath(); ctx.arc(34.5, s * 4.6, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(34.9, s * 4.6, 0.7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // muzzle + nose
  ctx.fillStyle = '#f5eee2';
  ctx.beginPath(); ctx.ellipse(38.5, 0, 5, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b86a68';
  ctx.beginPath(); ctx.moveTo(40.5, -2.2); ctx.lineTo(40.5, 2.2); ctx.lineTo(43.5, 0); ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.restore();
  if (t.asleep) {
    ctx.fillStyle = '#fff'; ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('Z z z', t.x - 14, t.y - 28 - Math.sin(time * 3) * 4);
  }
}

function drawZoo() {
  ctx.fillStyle = '#3d5a2a'; ctx.fillRect(ZOO.x, ZOO.y, ZOO.w, ZOO.h);
  ctx.strokeStyle = '#9a8a6a'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ZOO.x + ZOO.w, ZOO.y + 120); ctx.lineTo(ZOO.x + ZOO.w, ZOO.y);
  ctx.lineTo(ZOO.x, ZOO.y); ctx.lineTo(ZOO.x, ZOO.y + ZOO.h);
  ctx.lineTo(ZOO.x + ZOO.w, ZOO.y + ZOO.h); ctx.lineTo(ZOO.x + ZOO.w, ZOO.y + 190);
  ctx.stroke();
  ctx.fillStyle = '#e8dcb0'; ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('VANDALUR ZOO', ZOO.x + 20, ZOO.y + 30);
}

function drawMarsh(m) {
  ctx.fillStyle = 'rgba(78,88,42,0.9)';
  ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
  const R = rng(Math.floor(m.x * 7 + m.y));
  ctx.fillStyle = 'rgba(40,70,80,0.55)'; // shallow water pools
  for (let i = 0; i < 7; i++) {
    const a = R() * 6.28, d = R() * m.r * 0.7;
    ctx.beginPath(); ctx.ellipse(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 14 + R() * 26, 8 + R() * 14, R() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#66722f'; ctx.lineWidth = 1.5; // reeds
  for (let i = 0; i < 90; i++) {
    const a = R() * 6.28, d = R() * m.r * 0.95;
    const x = m.x + Math.cos(a) * d, y = m.y + Math.sin(a) * d;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3 + R() * 6, y - 7 - R() * 5);
    ctx.moveTo(x, y); ctx.lineTo(x + 3 + R() * 3, y - 5 - R() * 4); ctx.stroke();
  }
}

function drawRail() {
  const { y, h } = RAIL;
  ctx.fillStyle = '#5a5047'; ctx.fillRect(-OUT, y, WORLD.w + OUT * 2, h); // ballast
  ctx.fillStyle = '#3b2a1e';
  for (let x = -OUT; x < WORLD.w + OUT; x += 14) ctx.fillRect(x, y + h * 0.15, 6, h * 0.7); // sleepers
  ctx.strokeStyle = '#b8bcc0'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-OUT, y + h * 0.3); ctx.lineTo(WORLD.w + OUT, y + h * 0.3);
  ctx.moveTo(-OUT, y + h * 0.7); ctx.lineTo(WORLD.w + OUT, y + h * 0.7);
  ctx.stroke();
  // level-crossing signal posts with red lights when a train is near
  const warn = (train || trainT < 4) && Math.floor(time * 4) % 2;
  for (const sx of [600, 1600]) {
    ctx.fillStyle = '#333'; ctx.fillRect(sx, y - 18, 6, 14);
    ctx.fillStyle = warn ? '#ff1744' : '#4a0000';
    ctx.beginPath(); ctx.arc(sx + 3, y - 20, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrain() {
  const cy = RAIL.y + RAIL.h / 2;
  const n = 9, unit = TRAIN_LEN / n;
  for (let i = 0; i < n; i++) {
    const x0 = train.x + i * unit;
    const loco = train.dir > 0 ? i === n - 1 : i === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x0 + 5, cy - 14, unit - 4, 34);
    ctx.fillStyle = loco ? '#b71c1c' : '#1e4f8a';
    ctx.beginPath(); ctx.roundRect(x0 + 2, cy - 17, unit - 4, 34, 4); ctx.fill();
    ctx.fillStyle = loco ? '#e0e0e0' : '#8d99a6'; // roof
    ctx.fillRect(x0 + 8, cy - 11, unit - 16, 22);
    if (loco) { ctx.fillStyle = '#ffeb3b'; ctx.fillRect(x0 + 8, cy - 2, unit - 16, 4); }
    else { ctx.fillStyle = '#6b7680'; for (let k = 0; k < 3; k++) ctx.fillRect(x0 + 14 + k * 18, cy - 6, 8, 12); }
  }
  // headlight beam
  const fx = train.dir > 0 ? train.x + TRAIN_LEN : train.x;
  const g = ctx.createLinearGradient(fx, cy, fx + train.dir * 220, cy);
  g.addColorStop(0, 'rgba(255,245,200,0.45)'); g.addColorStop(1, 'rgba(255,245,200,0)');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(fx, cy - 8); ctx.lineTo(fx + train.dir * 220, cy - 50); ctx.lineTo(fx + train.dir * 220, cy + 50); ctx.lineTo(fx, cy + 8); ctx.fill();
}

function drawVehicle(v) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.horiz ? (v.dir > 0 ? 0 : Math.PI) : (v.dir > 0 ? Math.PI / 2 : -Math.PI / 2));
  const L2 = v.len / 2, W2 = v.wid / 2;
  // headlight beams
  const g = ctx.createLinearGradient(L2, 0, L2 + 120, 0);
  g.addColorStop(0, 'rgba(255,240,180,0.35)'); g.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(L2, -W2 + 3); ctx.lineTo(L2 + 120, -W2 - 25); ctx.lineTo(L2 + 120, W2 + 25); ctx.lineTo(L2, W2 - 3); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-L2 + 4, -W2 + 4, v.len, v.wid);
  if (v.kind === 'lorry') {
    ctx.fillStyle = '#1565c0'; ctx.fillRect(-L2, -W2, v.len - 24, v.wid); // tarp-covered load
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
    for (let x = -L2 + 8; x < L2 - 26; x += 10) { ctx.beginPath(); ctx.moveTo(x, -W2); ctx.lineTo(x, W2); ctx.stroke(); }
    ctx.fillStyle = v.color; ctx.beginPath(); ctx.roundRect(L2 - 22, -W2, 22, v.wid, 4); ctx.fill();
    ctx.fillStyle = '#1a2a3a'; ctx.fillRect(L2 - 9, -W2 + 3, 6, v.wid - 6);
  } else {
    ctx.fillStyle = v.color; ctx.beginPath(); ctx.roundRect(-L2, -W2, v.len, v.wid, v.kind === 'bus' ? 4 : 8); ctx.fill();
    ctx.fillStyle = '#1a2a3a';
    ctx.fillRect(L2 - (v.kind === 'bus' ? 8 : 16), -W2 + 3, v.kind === 'bus' ? 5 : 9, v.wid - 6); // windshield
    if (v.kind === 'bus') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-L2 + 6, -W2 + 6, v.len - 20, v.wid - 12); // roof
    } else {
      ctx.fillRect(-L2 + 5, -W2 + 4, 6, v.wid - 8); // rear window
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-L2 + 13, -W2 + 4, v.len - 31, v.wid - 8); // roof shine
    }
  }
  // brake/tail lights
  ctx.fillStyle = v.speed < v.max * 0.5 ? '#ff1744' : '#8b0000';
  ctx.fillRect(-L2, -W2 + 1, 3, 5); ctx.fillRect(-L2, W2 - 6, 3, 5);
  ctx.fillStyle = '#fffde7';
  ctx.fillRect(L2 - 3, -W2 + 1, 3, 5); ctx.fillRect(L2 - 3, W2 - 6, 3, 5);
  ctx.restore();
}

// A road that touches the map edge is drawn on into the scenery beyond it.
function roadExt(r) {
  const x0 = r.x <= 0 ? -OUT : r.x, y0 = r.y <= 0 ? -OUT : r.y;
  const x1 = r.x + r.w >= WORLD.w ? WORLD.w + OUT : r.x + r.w, y1 = r.y + r.h >= WORLD.h ? WORLD.h + OUT : r.y + r.h;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// Boundary fence along the map edge: wooden posts and two wire strands (stops at the sea).
function drawFence() {
  const xe = SEA ? SEA.x : WORLD.w, vx0 = cam.x - 40, vx1 = cam.x + VW + 40, vy0 = cam.y - 40, vy1 = cam.y + VH + 40;
  const sides = [[0, 0, xe, 0], [0, WORLD.h, xe, WORLD.h], [0, 0, 0, WORLD.h]];
  if (!SEA) sides.push([WORLD.w, 0, WORLD.w, WORLD.h]);
  for (const [x0, y0, x1, y1] of sides) {
    if (Math.max(x0, x1) < vx0 || Math.min(x0, x1) > vx1 || Math.max(y0, y1) < vy0 || Math.min(y0, y1) > vy1) continue;
    // split the side into pieces, leaving a gap wherever a road or the railway crosses it
    const len = Math.hypot(x1 - x0, y1 - y0), gap = (x, y) => ROADS.some(r => inRect({ x, y }, r, 8)) || (RAIL && y > RAIL.y - 8 && y < RAIL.y + RAIL.h + 8);
    const pieces = []; let start = null;
    for (let d = 0; d <= len; d += 5) {
      const x = x0 + (x1 - x0) * d / len, y = y0 + (y1 - y0) * d / len, g = gap(x, y);
      if (!g && !start) start = [x, y];
      if ((g || d + 5 > len) && start) { pieces.push([...start, x, y]); start = null; }
    }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); // shadow
    for (const [a, b, c, d] of pieces) { ctx.moveTo(a + 3, b + 4); ctx.lineTo(c + 3, d + 4); }
    ctx.stroke();
    ctx.strokeStyle = '#a9a9a0'; ctx.lineWidth = 1.5; ctx.beginPath(); // two wire strands
    for (const [a, b, c, d] of pieces) for (const o of [-3, 3]) { const ox = x0 === x1 ? o : 0, oy = y0 === y1 ? o : 0; ctx.moveTo(a + ox, b + oy); ctx.lineTo(c + ox, d + oy); }
    ctx.stroke();
    const n = Math.floor(len / 70);
    for (let i = 0; i <= n; i++) {
      const px = x0 + (x1 - x0) * i / n, py = y0 + (y1 - y0) * i / n;
      if (px < vx0 || px > vx1 || py < vy0 || py > vy1 || gap(px, py)) continue;
      ctx.fillStyle = '#4a3218'; ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = '#7a5530'; ctx.fillRect(px - 3, py - 3, 5, 5);
    }
  }
}
function drawBarricades() {
  const flash = Math.floor(time * 4) % 2;
  for (const b of barricades) {
    ctx.save();
    ctx.translate(b.x, b.y); ctx.rotate(b.a);
    const L = BARRICADE_LEN;
    // red/white striped bar
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#fff' : '#d32f2f';
      ctx.fillRect(-L / 2 + i * L / 8, -5, L / 8, 10);
    }
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.strokeRect(-L / 2, -5, L, 10);
    // flashing beacons at both ends
    ctx.fillStyle = flash ? '#ff1744' : '#2979ff';
    ctx.beginPath(); ctx.arc(-L / 2, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#2979ff' : '#ff1744';
    ctx.beginPath(); ctx.arc(L / 2, 0, 6, 0, Math.PI * 2); ctx.fill();
    // police constable standing behind it
    ctx.fillStyle = '#c8a96e'; // khaki uniform
    ctx.beginPath(); ctx.arc(0, 16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a237e'; // cap
    ctx.beginPath(); ctx.arc(0, 16, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawPlayer() {
  const p = player;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.stun > 0 && Math.floor(time * 10) % 2) ctx.globalAlpha = 0.4;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(3, 4, 17, 14, 0, 0, Math.PI * 2); ctx.fill(); // shadow
  ctx.rotate(p.face); // the officer faces +x
  const step = p.moveSp ? Math.sin(time * (p.running ? 16 : 11)) * 7 : 0;
  // legs: khaki trousers and black boots, swinging while walking
  for (const [ly, d] of [[-6, step], [6, -step]]) {
    ctx.fillStyle = '#7d6b45'; ctx.beginPath(); ctx.ellipse(d * 0.5, ly, 8, 4.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1a17'; ctx.beginPath(); ctx.ellipse(d + 5, ly, 4.5, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // backpack
  ctx.fillStyle = '#3d4a26'; ctx.beginPath(); ctx.roundRect(-15, -8, 9, 16, 3); ctx.fill();
  ctx.fillStyle = '#2b3519'; ctx.fillRect(-14, -8, 2, 16);
  // torso: olive-khaki forest uniform with shoulder straps and a light gradient
  const tg = ctx.createLinearGradient(0, -13, 0, 13);
  tg.addColorStop(0, '#8d8a55'); tg.addColorStop(0.5, '#6f6d3e'); tg.addColorStop(1, '#55532d');
  ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(-1, 0, 8.5, 14.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3e4a22'; ctx.fillRect(-4, -13.5, 6, 3); ctx.fillRect(-4, 10.5, 6, 3); // epaulettes
  ctx.fillStyle = '#c62828'; ctx.fillRect(1, -11, 2.5, 3); // badge
  // arms holding the tranquilizer rifle out in front
  ctx.strokeStyle = '#6f6d3e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(10, 5); ctx.moveTo(0, -10); ctx.lineTo(15, -1); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#4a2f17'; ctx.beginPath(); ctx.roundRect(4, 1, 12, 5, 2); ctx.fill(); // stock
  ctx.fillStyle = '#26262a'; ctx.fillRect(14, 1.5, 22, 3); // barrel
  ctx.fillStyle = '#3a3a40'; ctx.fillRect(14, -1.5, 8, 2.5); // scope
  ctx.fillStyle = '#a0662f'; ctx.beginPath(); ctx.arc(10, 5, 2.6, 0, Math.PI * 2); ctx.arc(15, -1, 2.6, 0, Math.PI * 2); ctx.fill(); // hands
  // head under a wide-brim khaki field hat
  ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.arc(3.5, 0, 4.5, 0, Math.PI * 2); ctx.fill(); // face, under the hat's front
  ctx.fillStyle = '#b89a5c'; ctx.beginPath(); ctx.ellipse(0, 0, 7.6, 7.2, 0, 0, Math.PI * 2); ctx.fill(); // brim
  ctx.strokeStyle = '#8c7240'; ctx.lineWidth = 1; ctx.stroke();
  const hg = ctx.createRadialGradient(-1, -1.5, 0.5, 0, 0, 4.8);
  hg.addColorStop(0, '#d8bd80'); hg.addColorStop(1, '#a2834a');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(-0.5, 0, 4.6, 0, Math.PI * 2); ctx.fill(); // crown
  ctx.strokeStyle = '#3e4a22'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(-0.5, 0, 4.7, 0, Math.PI * 2); ctx.stroke(); // band
  ctx.restore();
  if (officerName) { // name tag under the officer
    ctx.font = `bold 11px ${FONT}`; const w = ctx.measureText(officerName).width;
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(p.x - w / 2 - 4, p.y + 21, w + 8, 15);
    ctx.fillStyle = '#ffe082'; ctx.fillText(officerName, p.x - w / 2, p.y + 32);
  }
}

function drawFog() {
  fctx.globalCompositeOperation = 'source-over';
  fctx.clearRect(0, 0, VW, VH);
  const dn = dawnLevel();
  const fa = (L.fogAlpha || 0.93) * (1 - 0.55 * dn) * (1 - 0.85 * Math.min(1, bolt * 1.4));
  fctx.fillStyle = `rgba(${4 + 50 * dn | 0},${6 + 30 * dn | 0},${18 + 40 * dn | 0},${fa})`;
  fctx.fillRect(0, 0, VW, VH);
  fctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const g = fctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    fctx.fillStyle = g; fctx.beginPath(); fctx.arc(x, y, r, 0, Math.PI * 2); fctx.fill();
  };
  hole(player.x - cam.x, player.y - cam.y, TORCH_R);
  for (const h of huts) hole(h.x + h.w / 2 - cam.x, h.y + h.h / 2 - cam.y, 120);
  hole(BUS.x - cam.x, BUS.y - cam.y, 110);
  if (ZOO) hole(ZOO.x + ZOO.w / 2 - cam.x, ZOO.y + ZOO.h / 2 - cam.y, 200);
  for (const v of vehicles) {
    const [dx, dy] = v.horiz ? [v.dir, 0] : [0, v.dir];
    hole(v.x + dx * (v.len / 2 + 55) - cam.x, v.y + dy * (v.len / 2 + 55) - cam.y, 90);
  }
  if (train) {
    const fx = train.dir > 0 ? train.x + TRAIN_LEN + 80 : train.x - 80;
    hole(fx - cam.x, RAIL.y + RAIL.h / 2 - cam.y, 160);
    hole(train.x + TRAIN_LEN / 2 - cam.x, RAIL.y + RAIL.h / 2 - cam.y, 200);
  }
  for (const b of barricades) hole(b.x - cam.x, b.y - cam.y, 95);
  for (const f of flares) hole(f.x - cam.x, f.y - cam.y, 230 * (0.92 + Math.random() * 0.08) * Math.min(1, f.life / 2));
  for (const d of dogs) hole(d.x - cam.x, d.y - cam.y, 60);
  for (const l of lamps) {
    const sx = l.x - cam.x, sy = l.y - cam.y;
    if (sx > -150 && sx < VW + 150 && sy > -150 && sy < VH + 150) hole(sx, sy, 125);
  }
  for (const b of BUILDINGS) hole(b.x + b.w / 2 - cam.x, b.y + b.h / 2 - cam.y, Math.max(b.w, b.h) * 0.62);
  if (LIGHTHOUSE) { // rotating beam reveals the area it sweeps
    const a = time * 0.55;
    for (let d = 90; d < 1100; d += 80) hole(LIGHTHOUSE.x + Math.cos(a) * d - cam.x, LIGHTHOUSE.y + Math.sin(a) * d - cam.y, 50 + d * 0.11);
    hole(LIGHTHOUSE.x - cam.x, LIGHTHOUSE.y - cam.y, 110);
  }
  ctx.drawImage(fog, 0, 0);
  if (dn > 0) { ctx.fillStyle = `rgba(255,160,90,${0.09 * dn})`; ctx.fillRect(0, 0, VW, VH); } // sunrise glow
  for (const f of flares) {
    const fx = f.x - cam.x, fy = f.y - cam.y, g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 230);
    g.addColorStop(0, `rgba(255,70,30,${0.22 * Math.min(1, f.life / 2)})`); g.addColorStop(1, 'rgba(255,70,30,0)');
    ctx.fillStyle = g; ctx.fillRect(fx - 230, fy - 230, 460, 460);
  }
  if (LIGHTHOUSE) {
    const a = time * 0.55, lx = LIGHTHOUSE.x - cam.x, ly = LIGHTHOUSE.y - cam.y;
    const g = ctx.createRadialGradient(lx, ly, 10, lx, ly, 1100);
    g.addColorStop(0, 'rgba(255,248,200,0.35)'); g.addColorStop(1, 'rgba(255,248,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, 1100, a - 0.09, a + 0.09); ctx.closePath(); ctx.fill();
  }
  // red/blue police glow over the fog
  const flash = Math.floor(time * 4) % 2;
  for (const b of barricades) {
    const g = ctx.createRadialGradient(b.x - cam.x, b.y - cam.y, 0, b.x - cam.x, b.y - cam.y, 110);
    g.addColorStop(0, flash ? 'rgba(255,23,68,0.18)' : 'rgba(41,121,255,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(b.x - cam.x - 110, b.y - cam.y - 110, 220, 220);
  }
}

function drawDroneMarker() {
  if (droneT <= 0) return;
  const sx = tiger.x - cam.x, sy = tiger.y - cam.y;
  const on = sx > 20 && sx < VW - 20 && sy > 20 && sy < VH - 20;
  ctx.strokeStyle = '#ff3b3b'; ctx.fillStyle = '#ff3b3b'; ctx.lineWidth = 3;
  if (on) {
    const r = 34 + Math.sin(time * 8) * 4;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
  } else {
    const a = Math.atan2(sy - VH / 2, sx - VW / 2);
    const ex = clamp(VW / 2 + Math.cos(a) * VW, 40, VW - 40);
    const ey = clamp(VH / 2 + Math.sin(a) * VH, 40, VH - 80);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -12); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function bar(x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#fff'; ctx.font = `bold 12px ${FONT}`; ctx.fillText(label, x + 6, y + h - 5);
}

function drawHUD() {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(10, 10, 250, 178);
  ctx.fillStyle = '#fff'; ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`Darts: ${'▮'.repeat(dartsLeft)}${'▯'.repeat(MAX_DARTS - dartsLeft)}`, 20, 32);
  ctx.fillText(`Dose [1/2/3]: ${DOSES[dose].name} (${DOSES[dose].amt})`, 20, 54);
  ctx.fillText(`Drone [Q]: ${droneCd > 0 ? Math.ceil(droneCd) + 's' : 'READY'}`, 20, 76);
  ctx.fillText(`Police barricades [B]: ${barricades.length}/${MAX_BARRICADES}`, 20, 98);
  ctx.fillText(`Sound [M]: ${muted ? 'OFF' : 'ON'}    Music [N]: ${musicOn ? 'ON' : 'OFF'}`, 20, 120);
  const gs = GEAR[gearSel];
  ctx.fillStyle = gear[gs.id] > 0 ? '#ffe082' : '#999';
  ctx.fillText(`Gear [C/F]: ${gs.name} x${gear[gs.id]}  ${GEAR.filter(g => g !== gs).map(g => g.name[0] + gear[g.id]).join(' ')}`, 20, 142);
  bar(20, 154, 230, 20, player.hp / 100, '#3cb371', `Health ${Math.max(0, player.hp)}`);

  const rx = VW - 270;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(rx - 10, 10, 270, 92);
  bar(rx, 20, 250, 20, panic / 100, panic > 60 ? '#e53935' : '#ff9800', `${L.crowd || 'Village'} panic ${Math.round(panic)}%`);
  const sedColor = tiger.asleep ? '#42a5f5' : tiger.sed >= SLEEP_AT * 0.7 ? '#7e57c2' : '#5c6bc0';
  bar(rx, 46, 250, 20, tiger.sed / OVERDOSE_AT, sedColor, tiger.asleep ? `ASLEEP ${Math.ceil(tiger.sleepT)}s — press E near tiger` : `Sedation ${Math.round(tiger.sed)} (sleep ${SLEEP_AT}, max ${OVERDOSE_AT})`);
  ctx.strokeStyle = '#fff'; ctx.beginPath();
  const sx = rx + 250 * SLEEP_AT / OVERDOSE_AT; ctx.moveTo(sx, 44); ctx.lineTo(sx, 68); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `bold 14px ${FONT}`;
  const m = Math.floor(time / 60), s = Math.floor(time % 60);
  ctx.fillText(`${dawnLevel() > 0 ? '☀ Dawn' : '☾ Night'}  ${m}:${String(s).padStart(2, '0')}  Evacuated ${villagers.filter(v => v.state === 'gone').length}/${villagers.length}`, rx, 90);

  // level name
  ctx.font = `bold 16px ${FONT}`;
  const lvl = endless ? `ENDLESS · ROUND ${endless.round}: ${L.name}` : `LEVEL ${levelIdx + 1}: ${L.name}`;
  const lw = Math.max(ctx.measureText(lvl).width, 200);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(VW / 2 - lw / 2 - 14, 10, lw + 28, 50);
  centerText(lvl, 32, 16, '#ffcc80');
  centerText(endless ? `Score ${endless.score}   ·   Best ${endlessBest}` : L.ta, 52, 13, '#ffe0b2');
  if (endless && time < 2.5) {
    ctx.globalAlpha = Math.min(1, (2.5 - time) * 2);
    centerText(`ROUND ${endless.round}`, VH / 2 - 60, 56, '#ffcc80');
    centerText(L.rain ? 'Monsoon rain tonight' : L.name, VH / 2 - 20, 20, '#fff');
    ctx.globalAlpha = 1;
  }
  if (RAIL && (train || trainT < 4) && Math.floor(time * 4) % 2) {
    ctx.fillStyle = 'rgba(183,28,28,0.9)'; ctx.fillRect(VW / 2 - 260, 70, 520, 34);
    centerText('TRAIN APPROACHING — keep the tiger off the tracks!', 93, 17, '#fff');
  }

  // context hint
  let hint = '';
  if (time < 8) hint = touchMode ? 'Tap ? anytime for controls & how to play' : 'Press H anytime for controls & how to play';
  if (tiger.asleep && dist(player, tiger) < 70) hint = 'Press E to capture the tiger';
  else if (villagers.some(v => v.state !== 'evac' && v.state !== 'gone' && dist(player, v) < 50)) hint = 'Press E to evacuate villager';
  if (hint) {
    ctx.font = `bold 18px ${FONT}`;
    const w = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(VW / 2 - w / 2 - 12, VH - 110, w + 24, 32);
    ctx.fillStyle = '#ffe082'; ctx.fillText(hint, VW / 2 - w / 2, VH - 88);
  }

  drawMinimap();
  if (touchMode) drawTouchControls();

  // news ticker
  ctx.fillStyle = '#b71c1c'; ctx.fillRect(0, VH - 56, VW, 56);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, VH - 56, 150, 56);
  ctx.fillStyle = '#b71c1c'; ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('BREAKING NEWS', 16, VH - 34); ctx.font = `bold 13px ${FONT}`; ctx.fillText('முக்கியச் செய்தி', 16, VH - 14);
  const n = news[news.length - 1];
  if (n) {
    ctx.save(); ctx.beginPath(); ctx.rect(150, VH - 56, VW - 150, 56); ctx.clip();
    ctx.fillStyle = '#fff'; ctx.font = `bold 16px ${FONT}`;
    const x = 170 + Math.max(0, (1 - n.t * 2)) * 400;
    ctx.fillText(n.en, x, VH - 34);
    ctx.fillStyle = '#ffd5d5'; ctx.font = `15px ${FONT}`;
    ctx.fillText(n.ta, x, VH - 12);
    ctx.restore();
  }
}

function drawMinimap() {
  const { mx, my, mw, mh, sc } = mapRect();
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(mx - 6, my - 22, mw + 12, mh + 28);
  if (mapDrag) { ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 2; ctx.strokeRect(mx - 6, my - 22, mw + 12, mh + 28); }
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 11px ${FONT}`; ctx.fillText('MAP  (? = tiger last seen)', mx, my - 8);
  ctx.fillStyle = 'rgba(255,204,128,0.7)'; // drag grip
  for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 2; gy++) ctx.fillRect(mx + mw - 14 + gx * 5, my - 15 + gy * 5, 3, 3);
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  ctx.translate(mx, my); ctx.scale(sc, sc);
  ctx.fillStyle = '#26401b'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = '#4e5a3a'; for (const m of MARSH) { ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#2b6a95'; for (const l of LAKES) { ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#3f6b2a'; for (const t of TEA) ctx.fillRect(t.x, t.y, t.w, t.h);
  if (L.sand) { ctx.fillStyle = '#b8a476'; ctx.fillRect(L.sand.x, L.sand.y, L.sand.w, L.sand.h); }
  if (SEA) { ctx.fillStyle = '#1d4f7a'; ctx.fillRect(SEA.x, 0, WORLD.w - SEA.x, WORLD.h); }
  ctx.fillStyle = '#777'; for (const r of ROADS) ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = '#9aa3ad'; for (const b of BUILDINGS) ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#bdbdbd'; for (const e of elephants) { ctx.beginPath(); ctx.arc(e.x, e.y, 40, 0, Math.PI * 2); ctx.fill(); }
  if (RAIL) { ctx.fillStyle = (train || trainT < 4) && Math.floor(time * 4) % 2 ? '#e53935' : '#8d6e63'; ctx.fillRect(0, RAIL.y, WORLD.w, RAIL.h); }
  if (ZOO) { ctx.strokeStyle = '#c8b88a'; ctx.lineWidth = 12; ctx.strokeRect(ZOO.x, ZOO.y, ZOO.w, ZOO.h); }
  ctx.fillStyle = 'rgba(170,130,80,0.55)'; ctx.beginPath(); ctx.arc(VILLAGE.x, VILLAGE.y, VILLAGE_R + 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c4553a'; for (const h of huts) ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.fillStyle = '#ffd600'; ctx.fillRect(BUS.x - 50, BUS.y - 30, 100, 60);
  ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 16;
  for (const b of barricades) { const [ax, ay, bx, by] = barricadeEnds(b); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 8; ctx.strokeRect(cam.x, cam.y, VW, VH); // your view
  ctx.restore();
  const P = (e) => [mx + e.x * sc, my + e.y * sc];
  ctx.fillStyle = '#ff5722'; for (const f of flares) { const [x, y] = P(f); ctx.fillRect(x - 2, y - 2, 4, 4); }
  ctx.fillStyle = '#d7ccc8'; for (const d of dogs) { const [x, y] = P(d); ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  const seen = dist(player, tiger) < TORCH_R || droneT > 0 || dogs.length > 0;
  if (seen) {
    const [tx, ty] = P(tiger);
    ctx.fillStyle = '#ff9800'; ctx.beginPath(); ctx.arc(tx, ty, 4 + Math.sin(time * 8) * 1.5, 0, Math.PI * 2); ctx.fill();
  } else if (tiger.lastSeen) {
    const [tx, ty] = P(tiger.lastSeen);
    ctx.globalAlpha = clamp(1 - (time - tiger.lastSeen.t) / 60, 0.3, 1);
    ctx.fillStyle = '#ff9800'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('?', tx - 3, ty + 5);
    ctx.globalAlpha = 1;
  }
  const [px, py] = P(player);
  ctx.fillStyle = '#69f0ae'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function wrapText(text, x, y, maxW, lineH) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lineH; line = w; }
    else line = t;
  }
  if (line) { ctx.fillText(line, x, y); y += lineH; }
  return y;
}

const HELP_STEPS = [
  ['1. TRACK', 'Follow the pugmarks (paw prints). Your heartbeat gets faster when the tiger is near. Press Q for a drone scan.'],
  ['2. PROTECT', 'Walk up to villagers and press E to send them to the yellow EVAC BUS. If panic reaches 100%, the mission fails.'],
  ['3. CONTAIN', 'Press B to put a police barricade where your mouse points. Barricades block the tiger and stop traffic.'],
  ['4. SEDATE', `Pick a dose with 1 / 2 / 3, aim with the mouse and click to fire. Sedation ${SLEEP_AT} = asleep. Over ${OVERDOSE_AT} = overdose!`],
  ['5. CAPTURE', 'Walk to the sleeping tiger and press E before it wakes up (25 seconds).'],
  ['GEAR', 'NET holds the tiger 5 s. BAIT lures it. FLARE lights an area and keeps it away. DOGS track it 16 s.'],
  ['WARNING', 'A cornered tiger charges! Do not trap it against water, walls or barricades while you stand close.'],
];
const HELP_KEYS = [
  ['W A S D / Arrows', 'Move'], ['Shift', 'Run (scares the tiger)'], ['Mouse', 'Aim'],
  ['Left click', 'Fire tranquilizer dart'], ['1 / 2 / 3', 'Dose: Low 25 / Med 45 / High 70'],
  ['E', 'Evacuate villager / capture tiger'], ['B', `Police barricade (max ${MAX_BARRICADES})`],
  ['Q', 'Drone scan (shows tiger 3.5 s)'], ['H', 'This help (pauses the game)'],
  ['C', 'Change gear: net / bait / flare / dogs'], ['F', 'Use gear (toward the mouse)'],
  ['M', 'All sound on / off'], ['N', 'Music on / off'], ['P / ESC', 'Pause menu (ESC also skips briefing)'],
  ['Drag map', 'Move the minimap anywhere'],
];
const HELP_TOUCH = [
  ['Left side', 'Drag your thumb to move'], ['Push stick far', 'Run (scares the tiger)'],
  ['Touch right side', 'Aim / look there (hold and drag)'], ['FIRE', 'Fire a dart toward your aim'],
  ['DOSE', 'Switch Low / Med / High'], ['ACT', 'Evacuate villager / capture tiger'],
  ['BAR', `Police barricade in front (max ${MAX_BARRICADES})`], ['DRONE', 'Drone scan (shows tiger 3.5 s)'],
  ['GEAR', 'Use net / bait / flare / dogs'], ['⇄', 'Change gear'], ['II', 'Pause menu'],
  ['?', 'This help (pauses the game)'], ['SND', 'Tap: music off > all off > on'], ['MENU', 'Level menu (end screens)'],
  ['Drag map', 'Move the minimap anywhere'],
];
const HELP_MAP = [
  ['#69f0ae', 'You'], ['#ff9800', 'Tiger (when seen) — ? = last seen'], ['#ff1744', 'Barricades'],
  ['#ffd600', 'Evac bus'], ['#2b6a95', 'Lake / sea'], ['#8d6e63', 'Railway (flashes red: train)'],
  ['#bdbdbd', 'Elephants (Mudumalai)'],
];
function drawHelp() {
  // lay out on a 1200x760 virtual page, scaled to fit the window
  const k = clamp(Math.min(VW / 1200, VH / 760), 0.55, 1.2);
  ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(0, 0, VW, VH);
  ctx.save();
  ctx.translate(VW / 2 - 600 * k, VH / 2 - 380 * k); ctx.scale(k, k);
  ctx.fillStyle = '#10200c'; ctx.fillRect(0, 0, 1200, 760);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, 1200, 760);
  ctx.fillStyle = '#ff9800'; ctx.font = `bold 34px ${FONT}`; ctx.fillText('HOW TO PLAY', 40, 56);
  ctx.fillStyle = '#ffd5d5'; ctx.font = `20px ${FONT}`; ctx.fillText('எப்படி விளையாடுவது', 300, 56);
  ctx.fillStyle = '#ddd'; ctx.font = `16px ${FONT}`;
  ctx.fillText('Goal: capture the escaped tiger ALIVE and keep everyone safe.', 40, 88);
  // steps (left column)
  let y = 130;
  for (const [h, t] of HELP_STEPS) {
    ctx.fillStyle = h === 'WARNING' ? '#ef5350' : '#ffcc80'; ctx.font = `bold 16px ${FONT}`; ctx.fillText(h, 40, y);
    ctx.fillStyle = '#eee'; ctx.font = `15px ${FONT}`;
    y = wrapText(t, 150, y, 470, 21) + 12;
  }
  // level twist
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 16px ${FONT}`; ctx.fillText(`THIS LEVEL: ${L.name}`, 40, y + 10);
  ctx.fillStyle = '#eee'; ctx.font = `15px ${FONT}`;
  const ly = wrapText(named(L.brief.slice(1).map(b => b[0]).join(' ') || L.brief[0][0]), 40, y + 34, 580, 21);
  // "Meet T37" card with a real photo, in the space under the level text
  const hp = photo('water'), cy = Math.max(ly + 8, 566);
  if (hp && cy + 104 <= 712) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(40, cy, 580, 104);
    ctx.save(); ctx.beginPath(); ctx.rect(40, cy, 166, 104); ctx.clip(); drawCover(hp, 40 - 40, cy - 14, 246, 150); ctx.restore();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.strokeRect(40, cy, 580, 104); ctx.strokeRect(40, cy, 166, 104);
    ctx.fillStyle = '#ff9800'; ctx.font = `bold 17px ${FONT}`; ctx.fillText('MEET T37 "VEERAN"  ·  வீரன்', 222, cy + 26);
    ctx.fillStyle = '#ddd'; ctx.font = `14px ${FONT}`;
    wrapText('Male Bengal tiger, 7 years, 210 kg. He is not a man-eater: he is scared and lost. Loud noise and running make him panic. Dart him, never hurt him.', 222, cy + 50, 385, 19);
  }
  // controls (right column)
  const cx = 670;
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 18px ${FONT}`; ctx.fillText('CONTROLS', cx, 130);
  (touchMode ? HELP_TOUCH : HELP_KEYS).forEach(([key, what], i) => {
    const ry = 160 + i * 22;
    ctx.font = `bold 13px ${FONT}`;
    const kw = ctx.measureText(key).width + 14;
    ctx.fillStyle = '#2c3e22'; ctx.fillRect(cx, ry - 15, kw, 20);
    ctx.strokeStyle = '#8a9a6a'; ctx.lineWidth = 1; ctx.strokeRect(cx, ry - 15, kw, 20);
    ctx.fillStyle = '#fff'; ctx.fillText(key, cx + 7, ry);
    ctx.fillStyle = '#ddd'; ctx.font = `14px ${FONT}`; ctx.fillText(what, cx + 160, ry);
  });
  // map legend
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 18px ${FONT}`; ctx.fillText('MAP (drag it to move)', cx, 520);
  HELP_MAP.forEach(([c, what], i) => {
    const ry = 550 + i * 26;
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + 8, ry - 5, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ddd'; ctx.font = `15px ${FONT}`; ctx.fillText(what, cx + 26, ry);
  });
  ctx.fillStyle = '#ffe082'; ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('Press H, ESC or ENTER to go back', 440, 735);
  ctx.restore();
}

function centerText(txt, y, size, color) {
  ctx.font = `bold ${size}px ${FONT}`; ctx.fillStyle = color;
  ctx.fillText(txt, VW / 2 - ctx.measureText(txt).width / 2, y);
}

function drawTitle() {
  ctx.fillStyle = '#0d1a0a'; ctx.fillRect(0, 0, VW, VH);
  const bgp = photo('water');
  if (bgp) { drawCover(bgp, 0, 0, VW, VH); ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, VW, VH); }
  const y = VH / 2 - 190;
  centerText('OPERATION VANDALUR', y, 46, '#ff9800');
  centerText('TIGER ESCAPE', y + 50, 34, '#fff');
  centerText('ஆபரேஷன் வண்டலூர் — புலி தப்பியது!', y + 90, 22, '#ffd5d5');
  const lines = [
    'A tiger has escaped from Vandalur Zoo. You are the Forest Department officer.',
    'Track it at night, keep villagers safe, and bring it back ALIVE.',
    '',
    'WASD / Arrows — move      Shift — run (scares the tiger more)',
    'Mouse click — fire tranquilizer dart      1 / 2 / 3 — dose LOW / MED / HIGH',
    'E — evacuate villager / capture sleeping tiger      Q — drone scan',
    `B — police barricade at mouse (max ${MAX_BARRICADES}, blocks the tiger)      M — sound on/off`,
    'H — HOW TO PLAY (full guide, controls and map)      N — music on/off',
    'C — change gear (net / bait / flare / dogs)      F — use gear      P — pause',
    `Sedation ${SLEEP_AT} = asleep.  Over ${OVERDOSE_AT} = overdose (mission failed).`,
    'Follow the pugmarks. Do not corner the tiger — it will charge!',
  ];
  lines.forEach((l, i) => centerText(l, y + 145 + i * 26, 16, '#ddd'));
  if (Math.floor(performance.now() / 500) % 2) centerText(`${touchMode ? 'Tap' : 'Press ENTER or click'} to start ${endlessSel ? 'ENDLESS MODE' : `Level ${levelIdx + 1}`}`, y + 446, 22, '#ffe082');
  if (touchMode) rectButton(MENU_BTNS.howto(), 'HOW TO PLAY');
  // level select
  const px = 30, py = y + 120;
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(px, py, 300, 52 + LEVELS.length * 30 + 38);
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`SELECT LEVEL [0-${LEVELS.length}]`, px + 14, py + 28);
  const total = bestStars.reduce((a, b) => a + (b || 0), 0);
  ctx.fillStyle = '#ffd54f'; ctx.fillText(`★ ${total}/${LEVELS.length * 3}`, px + 222, py + 28);
  LEVELS.forEach((lv, i) => {
    const locked = i >= unlocked, sel = i === levelIdx && !endlessSel;
    ctx.fillStyle = locked ? '#555' : sel ? '#ffe082' : '#ddd';
    ctx.font = `${sel ? 'bold ' : ''}14px ${FONT}`;
    ctx.fillText(`${sel ? '▶ ' : '   '}${i + 1}. ${lv.name}${locked ? '  (locked)' : ''}`, px + 14, py + 58 + i * 30);
    if (!locked) {
      const st = bestStars[i] || 0;
      ctx.font = `14px ${FONT}`; ctx.fillStyle = st ? '#ffd54f' : '#666';
      ctx.fillText('★'.repeat(st) + '☆'.repeat(3 - st), px + 236, py + 58 + i * 30);
    }
  });
  const ey = py + 58 + LEVELS.length * 30 + 8;
  ctx.strokeStyle = 'rgba(255,204,128,0.3)'; ctx.beginPath(); ctx.moveTo(px + 14, ey - 26); ctx.lineTo(px + 286, ey - 26); ctx.stroke();
  ctx.fillStyle = endlessSel ? '#ffe082' : '#80deea'; ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`${endlessSel ? '▶ ' : '   '}0. ENDLESS MODE`, px + 14, ey);
  ctx.font = `13px ${FONT}`; ctx.fillStyle = '#ffd54f'; ctx.fillText(`Best ${endlessBest}`, px + 212, ey);
  const ob = OFFICER_BTN(); // officer name, tap or press O to change
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.5; ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 15px ${FONT}`;
  const on = `Officer: ${officerName || '(tap to set name)'}  ✎`;
  ctx.fillText(on.length > 34 ? on.slice(0, 33) + '…' : on, ob.x + 12, ob.y + 25);
  if (!touchMode) { ctx.fillStyle = '#999'; ctx.font = `11px ${FONT}`; ctx.fillText('press O to change', ob.x + ob.w - 102, ob.y + ob.h + 14); }
  if (needsHomeScreen) {
    const msg = 'For fullscreen on iPhone: tap Share  ⬆  then "Add to Home Screen", and open the game from that icon';
    ctx.font = `bold 15px ${FONT}`; const w = ctx.measureText(msg).width + 30;
    ctx.fillStyle = 'rgba(255,152,0,0.92)'; ctx.fillRect(VW / 2 - w / 2, VH - 78, w, 30);
    ctx.fillStyle = '#000'; ctx.fillText(msg, VW / 2 - w / 2 + 15, VH - 58);
  }
  centerText('Fan-made game. Not affiliated with or endorsed by the Government of Tamil Nadu or any person named in it.', VH - 30, 12, '#777');
}

function drawEnd() {
  const bgp = photo(state === 'win' ? 'sleeping' : 'snarl');
  if (bgp) drawCover(bgp, 0, 0, VW, VH);
  ctx.fillStyle = bgp ? 'rgba(0,0,0,0.66)' : 'rgba(0,0,0,0.75)'; ctx.fillRect(0, 0, VW, VH);
  if (endless) { drawEndlessEnd(); return; }
  const y = VH / 2 - 100;
  if (state === 'win') {
    const stars = winStars;
    drawMedalCeremony(stars);
    drawPhotoMedal(VW / 2 + 420, VH / 2 - 150, 58, stars);
    centerText('MISSION SUCCESS!', y, 48, '#66bb6a');
    centerText('புலி பத்திரமாக பிடிபட்டது!', y + 44, 24, '#c8e6c9');
    centerText('★'.repeat(stars) + '☆'.repeat(3 - stars), y + 100, 52, '#ffd54f');
    centerText(starChecks().map(([ok, t]) => `${ok ? '★' : '✗'} ${t}`).join('     '), y + 145, 17, '#fff');
    if (newBest) centerText('NEW BEST!', y + 64, 18, '#ffd54f');
    centerText('Tiger fact: An adult Bengal tiger can eat up to 30 kg of meat in one meal.', y + 180, 15, '#bbb');
  } else {
    drawLoseCard(Math.min(VW / 2 + 480, VW - 130), VH / 2 - 40);
    centerText('MISSION FAILED', y, 48, '#ef5350');
    centerText('பணி தோல்வி', y + 44, 24, '#ffcdd2');
    centerText(endReason, y + 100, 20, '#fff');
  }
  if (state === 'win' && levelIdx + 1 < LEVELS.length) {
    centerText(`Press ENTER for Level ${levelIdx + 2}: ${LEVELS[levelIdx + 1].name}`, y + 220, 20, '#ffe082');
    centerText('R — replay this level     ESC — level menu', y + 248, 15, '#ccc');
  } else if (state === 'win') {
    centerText(`ALL ${LEVELS.length} MISSIONS COMPLETE! — எல்லா பணிகளும் வெற்றி!`, y + 220, 22, '#ffd54f');
    centerText('Press ENTER for the final news bulletin', y + 248, 15, '#ccc');
  } else {
    centerText('Press ENTER or R to retry     ESC — level menu', y + 230, 20, '#ffe082');
  }
  if (touchMode) {
    centerText(state === 'win' ? 'Tap anywhere to continue' : 'Tap anywhere to retry', y + 280, 18, '#fff');
    rectButton(MENU_BTNS.menu(), 'MENU');
  }
}

// ---------- TV news bulletin between levels ----------
const shotCv = document.createElement('canvas'); shotCv.width = 560; shotCv.height = 340;
let bulStories = [], bulIdx = 0, bulT = 0;
function captureShot() { // "field footage" of the capture: a clean frame centred on the sleeping tiger
  draw(true);
  const sx = clamp(tiger.x - cam.x - 280, 0, Math.max(0, VW - 560)), sy = clamp(tiger.y - cam.y - 170, 0, Math.max(0, VH - 340));
  const c = shotCv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 560, 340);
  c.drawImage(cvs, sx, sy, 560, 340, 0, 0, 560, 340);
}
const MEDALS = [null, ['bronze', 'வெண்கல'], ['silver', 'வெள்ளி'], ['gold', 'தங்க']];
function startBulletin() {
  const used = MAX_DARTS - dartsLeft, saved = villagers.filter(v => v.state === 'gone').length;
  const mm = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
  const [md, mdTa] = MEDALS[winStars];
  bulStories = [{
    inset: 'capture', tag: 'TIGER CAPTURED',
    head: [`Tiger T37 captured alive near ${L.place}`, `${L.placeTa} T37 புலி உயிருடன் பிடிபட்டது`],
    sub: [`CM ${CM_NAME} presents ${md} medal to forest officer${officerName ? ' ' + officerName : ''}`, `வன அதிகாரிக்கு முதல்வர் ${CM_NAME_TA} ${mdTa}ப் பதக்கம் வழங்கினார்`],
    facts: [['TIME', mm], ['DARTS', `${used}`], ['EVACUATED', `${saved}/${villagers.length}`], ['RATING', '★'.repeat(winStars) + '☆'.repeat(3 - winStars)]],
  }];
  const next = LEVELS[levelIdx + 1];
  if (next) {
    bulStories.push({
      inset: 'cctv', tag: 'FRESH ALERT', cam: next.name,
      head: [`Fresh T37 sighting reported: ${next.name}`, `புதிய எச்சரிக்கை: ${next.ta} பகுதியில் T37 புலி`],
      sub: next.news[0],
    });
    if (next.rain) bulStories.push({
      inset: 'weather', tag: 'WEATHER',
      head: [`Heavy monsoon rain expected over ${next.place} tonight`, `${next.placeTa} இன்றிரவு கனமழை எதிர்பார்ப்பு`],
      sub: ['Pugmarks will wash away fast. Lightning may reveal the tiger.', 'கால்தடங்கள் விரைவில் அழியும். மின்னல் புலியைக் காட்டலாம்.'],
    });
  } else {
    const total = bestStars.reduce((a, b) => a + (b || 0), 0);
    bulStories.push({
      inset: 'capture', tag: 'MISSION COMPLETE',
      head: [`All ${LEVELS.length} missions complete — Tamil Nadu is safe`, 'அனைத்து பணிகளும் வெற்றி — தமிழ்நாடு பாதுகாப்பாக உள்ளது'],
      sub: [`Total rating ★ ${total}/${LEVELS.length * 3}. Thank you for playing!`, `மொத்த மதிப்பீடு ★ ${total}/${LEVELS.length * 3}. நன்றி!`],
    });
  }
  bulIdx = 0; bulT = 0; state = 'bulletin';
  sfx.jingle();
}
function advanceBulletin() {
  if (bulT < 0.6) return; // ignore the click that opened the bulletin
  bulIdx++; bulT = 0;
  if (bulIdx >= bulStories.length) endBulletin(); else sfx.whoosh();
}
function endBulletin() {
  if (levelIdx + 1 < LEVELS.length) { loadLevel(levelIdx + 1); startBriefing(); }
  else startEnding();
}

// ---------- ending cutscene (after the final mission) ----------
const END_SCENES = [0, 9, 19, 29]; // convoy, zoo release, ceremony, credits
let endT = 0, endStars = 3, confetti = [];
function startEnding() {
  const total = bestStars.reduce((a, b) => a + (b || 0), 0);
  endStars = total >= 24 ? 3 : total >= 15 ? 2 : 1;
  endT = 0; state = 'ending'; confetti = [];
  sfx.win();
}
function advanceEnding() {
  const next = END_SCENES.find(t => t > endT + 0.01);
  if (next !== undefined) { endT = next; if (next === END_SCENES[2]) sfx.win(); }
  else if (endT < END_SCENES[3] + creditsLen()) endT = END_SCENES[3] + creditsLen();
  else state = 'title';
}
function drawTigerAt(x, y, heading, s, asleep, spd = 0) {
  const saved = tiger;
  tiger = { x: 0, y: 0, heading, asleep, spd, gait: endT * spd * 0.16, swimming: false };
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); drawTiger(); ctx.restore();
  tiger = saved;
}
function caption(en, ta, t) {
  ctx.globalAlpha = clamp(t * 2, 0, 1);
  const band = ctx.createLinearGradient(0, VH - 150, 0, VH);
  band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(0.4, 'rgba(0,0,0,0.7)'); band.addColorStop(1, 'rgba(0,0,0,0.8)');
  ctx.fillStyle = band; ctx.fillRect(0, VH - 150, VW, 150);
  let fs = fitFont(en, 28, VW - 80, true); ctx.font = `bold ${fs}px ${FONT}`;
  outlinedText(en, VW / 2 - ctx.measureText(en).width / 2, VH - 70, fs, '#fff');
  fs = fitFont(ta, 21, VW - 80, false); ctx.font = `${fs}px ${FONT}`;
  outlinedText(ta, VW / 2 - ctx.measureText(ta).width / 2, VH - 36, fs, '#ffe082', false);
  ctx.globalAlpha = 1;
}
// ---------- prologue: who the tiger is (shown before level 1) ----------
const TIGER_FILE = [
  ['ID', 'T37'], ['NAME', 'Veeran  (வீரன்)'], ['SPECIES', 'Bengal tiger, male'], ['AGE', '7 years'],
  ['WEIGHT', '210 kg'], ['RESCUED', 'Sathyamangalam, 2019'], ['HOME', 'Vandalur Zoo, Enclosure 4'],
];
const PROLOGUE = [
  { img: 'cub', tag: '2019  ·  SATHYAMANGALAM TIGER RESERVE', tagTa: 'சத்தியமங்கலம் புலிகள் காப்பகம்',
    en: 'Forest guards find a three-month-old cub alone in the forest. His mother is never seen again.',
    ta: 'காட்டில் தனியாக இருந்த மூன்று மாதப் புலிக்குட்டியை வனக் காவலர்கள் கண்டெடுத்தனர். அதன் தாய் மீண்டும் காணப்படவில்லை.' },
  { img: 'zoo', tag: '2020  ·  VANDALUR ZOO', tagTa: 'வண்டலூர் உயிரியல் பூங்கா',
    en: 'He grows up at Vandalur Zoo, tagged T37. The keepers call him Veeran, "the brave one".',
    ta: 'வண்டலூர் பூங்காவில் வளர்ந்தான்; குறியீடு T37. காப்பாளர்கள் அவனை "வீரன்" என்று அழைக்கின்றனர்.' },
  { img: 'water', card: true, tag: 'FOREST DEPARTMENT FILE', tagTa: 'வனத்துறை கோப்பு',
    en: 'Calm with his keepers. Afraid of crowds, horns and loud noise.',
    ta: 'காப்பாளர்களிடம் அமைதியானவன். கூட்டம், ஹாரன், பெரும் சத்தம் கண்டால் பயப்படுவான்.' },
  { img: 'snarl', night: true, tag: 'TONIGHT  ·  11:40 PM', tagTa: 'இன்றிரவு  ·  இரவு 11:40',
    en: 'A monsoon storm brings a tree down on his enclosure fence. The alarm rings. T37 is gone.',
    ta: 'புயலில் ஒரு மரம் கூண்டின் வேலியில் விழுந்தது. எச்சரிக்கை மணி ஒலித்தது. T37 காணவில்லை.' },
  { img: 'water', tag: 'YOUR MISSION', tagTa: 'உங்கள் பணி',
    en: 'He is not a man-eater. He is scared and lost. Bring Veeran home ALIVE.',
    ta: 'அவன் ஆட்கொல்லி அல்ல; பயந்து வழிதவறியவன். வீரனை உயிருடன் வீட்டுக்குக் கொண்டு வாருங்கள்.' },
];
let prologIdx = 0, prologT = 0;
function startPrologue() { reset(); state = 'prologue'; prologIdx = 0; prologT = 0; }
function advancePrologue() {
  if (prologT < 0.6) return; // ignore the click that opened this slide
  prologIdx++; prologT = 0;
  if (prologIdx >= PROLOGUE.length) startBriefing();
  else if (PROLOGUE[prologIdx].night) sfx.thunder(0.6);
}
function drawPrologue(now) {
  const st = PROLOGUE[prologIdx], t = prologT, k = VH / 720, p = photo(st.img);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = clamp(t * 1.5, 0, 1);
  if (st.card) { // dossier on top of a dark, blurred photo
    if (p) { ctx.save(); ctx.filter = 'blur(14px) brightness(0.35)'; drawCover(p, -40, -40, VW + 80, VH + 80); ctx.restore(); }
    const cw = Math.min(VW - 60, 820 * k), ch = 360 * k, cx = VW / 2 - cw / 2, cy = VH / 2 - ch / 2 - 50 * k;
    ctx.fillStyle = '#f3ead2'; ctx.fillRect(cx, cy, cw, ch);
    ctx.fillStyle = '#2e5d32'; ctx.fillRect(cx, cy, cw, 44 * k);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(20 * k)}px ${FONT}`;
    ctx.fillText('TAMIL NADU FOREST DEPARTMENT  ·  ANIMAL FILE', cx + 18 * k, cy + 29 * k);
    const ps = ch - 74 * k;
    if (p) { ctx.save(); ctx.beginPath(); ctx.rect(cx + 18 * k, cy + 58 * k, ps, ps); ctx.clip(); drawCover(p, cx + 18 * k - ps * 0.35, cy + 58 * k - ps * 0.1, ps * 1.7, ps * 1.2); ctx.restore(); }
    ctx.strokeStyle = '#5d4a2a'; ctx.lineWidth = 2; ctx.strokeRect(cx + 18 * k, cy + 58 * k, ps, ps);
    const fx = cx + 40 * k + ps;
    TIGER_FILE.forEach(([key, val], i) => {
      const fy = cy + 86 * k + i * 37 * k;
      ctx.fillStyle = '#7a6440'; ctx.font = `bold ${Math.round(14 * k)}px ${FONT}`; ctx.fillText(key, fx, fy);
      ctx.fillStyle = '#1b1b1b'; ctx.font = `bold ${Math.round((i === 0 ? 26 : 19) * k)}px ${FONT}`; ctx.fillText(val, fx + 110 * k, fy + (i === 0 ? 4 * k : 0));
    });
    ctx.save(); ctx.translate(cx + cw - 100 * k, cy + 100 * k); ctx.rotate(-0.18); // rubber stamp
    ctx.strokeStyle = 'rgba(198,40,40,0.85)'; ctx.lineWidth = 4; ctx.strokeRect(-80 * k, -26 * k, 160 * k, 52 * k);
    ctx.fillStyle = 'rgba(198,40,40,0.85)'; ctx.font = `900 ${Math.round(24 * k)}px ${FONT}`;
    ctx.fillText('ESCAPED', -ctx.measureText('ESCAPED').width / 2, 9 * k); ctx.restore();
  } else if (p) {
    drawCover(p, 0, 0, VW, VH, 1.04 + t * 0.012); // slow push-in
    if (st.night) { // storm: dark blue grade, rain and a lightning flash
      ctx.fillStyle = 'rgba(0,12,40,0.62)'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(190,210,255,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i < 160; i++) {
        const rx = (i * 97.3 + now * 90) % (VW + 100) - 50, ry = (i * 53.7 + now * 900) % VH;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 8, ry + 26);
      }
      ctx.stroke();
      const fl = t > 0.6 && t < 0.9 ? 0.55 : t > 1.0 && t < 1.1 ? 0.35 : 0;
      if (fl) { ctx.fillStyle = `rgba(230,240,255,${fl})`; ctx.fillRect(0, 0, VW, VH); }
    }
  }
  ctx.globalAlpha = 1;
  // chapter tag above the caption
  ctx.globalAlpha = clamp(t * 2 - 0.4, 0, 1);
  ctx.font = `bold ${Math.round(18 * k)}px ${FONT}`;
  const tw = ctx.measureText(st.tag).width;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(VW / 2 - tw / 2 - 16, VH - 210 * k, tw + 32, 60 * k);
  ctx.fillStyle = '#ff9800'; ctx.fillText(st.tag, VW / 2 - tw / 2, VH - 188 * k);
  ctx.font = `${Math.round(15 * k)}px ${FONT}`; ctx.fillStyle = '#ffe0b2';
  ctx.fillText(st.tagTa, VW / 2 - ctx.measureText(st.tagTa).width / 2, VH - 160 * k);
  ctx.globalAlpha = 1;
  caption(st.en, st.ta, t - 0.3);
  // header: chapter name and progress dots
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(20, 20, 250, 34);
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('PROLOGUE  ·  முன்கதை', 32, 43);
  PROLOGUE.forEach((_, i) => { ctx.fillStyle = i === prologIdx ? '#ff9800' : 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(32 + i * 16, 70, 5, 0, Math.PI * 2); ctx.fill(); });
  if (!touchMode) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(VW - 300, 20, 280, 30); ctx.fillStyle = '#ccc'; ctx.font = `13px ${FONT}`; ctx.fillText('ENTER / click — next    ESC — skip', VW - 288, 40); }
  else rectButton(MENU_BTNS.skip(), 'SKIP');
}
// Photo card of the escaped tiger shown during the press meet, like a TV news inset.
function drawTigerCard() {
  const p = photo('water'); if (!p) return;
  const k = VH / 720, w = 230 * k, ph = 140 * k, x = VW - w - 30, y = 104 * k;
  if (x < VW * 0.62) return; // not enough room on very narrow screens
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 5, y + 5, w, ph + 58 * k);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, ph); ctx.clip(); drawCover(p, x - w * 0.25, y - ph * 0.08, w * 1.5, ph * 1.4); ctx.restore();
  ctx.fillStyle = '#d50000'; ctx.fillRect(x, y + ph, w, 30 * k);
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(15 * k)}px ${FONT}`; ctx.fillText('ESCAPED: TIGER T37', x + 10 * k, y + ph + 21 * k);
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(x, y + ph + 30 * k, w, 28 * k);
  ctx.fillStyle = '#ffe082'; ctx.font = `bold ${Math.round(13 * k)}px ${FONT}`; ctx.fillText('"Veeran"  ·  வீரன்  ·  7 yrs  ·  210 kg', x + 10 * k, y + ph + 49 * k);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, ph + 58 * k);
}
function drawCageTruck(x, y, s, withTiger = true) { // top-down forest department truck with the sleeping tiger in a cage
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-86, -30, 180, 66);
  ctx.fillStyle = '#2e5d32'; ctx.beginPath(); ctx.roundRect(56, -30, 38, 60, 6); ctx.fill(); // cab
  ctx.fillStyle = '#1a2a3a'; ctx.fillRect(80, -24, 9, 48);
  ctx.fillStyle = '#fffde7'; ctx.fillRect(91, -27, 3, 7); ctx.fillRect(91, 20, 3, 7);
  ctx.fillStyle = '#4e4636'; ctx.fillRect(-90, -32, 142, 64); // bed
  if (withTiger) drawTigerAt(-20, 0, 0, 0.95, true);
  ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3; // cage bars
  for (let bx = -86; bx <= 48; bx += 12) { ctx.beginPath(); ctx.moveTo(bx, -32); ctx.lineTo(bx, 32); ctx.stroke(); }
  ctx.strokeRect(-90, -32, 142, 64);
  ctx.fillStyle = '#fff'; ctx.font = `bold 9px ${FONT}`; ctx.fillText('FOREST DEPT', 58, 4);
  ctx.restore();
}
function drawJeep(x, y, s, flashOn) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-26, -12, 56, 30);
  ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.roundRect(-28, -15, 56, 30, 6); ctx.fill();
  ctx.fillStyle = '#1a2a3a'; ctx.fillRect(10, -11, 8, 22);
  ctx.fillStyle = flashOn ? '#ff1744' : '#2979ff'; ctx.fillRect(-6, -13, 6, 12);
  ctx.fillStyle = flashOn ? '#2979ff' : '#ff1744'; ctx.fillRect(-6, 1, 6, 12);
  ctx.fillStyle = '#1565c0'; ctx.font = `bold 7px ${FONT}`; ctx.fillText('POLICE', -26, 13);
  ctx.restore();
}
function creditsLen() { return 26; }
const CREDITS = [
  ['OPERATION VANDALUR', 40, '#ff9800'], ['TIGER ESCAPE', 30, '#fff'], ['ஆபரேஷன் வண்டலூர் — புலி தப்பியது!', 22, '#ffd5d5'], ['', 30],
  ['T37 "Veeran" is home. Nobody was hurt.', 22, '#c8e6c9'], ['வீரன் வீடு திரும்பினான். யாருக்கும் தீங்கு இல்லை.', 18, '#c8e6c9'], ['', 30],
  ['MISSIONS', 18, '#ffcc80'],
  ...LEVELS.map((lv, i) => [`${i + 1}. ${lv.name}`, 17, '#ddd', i]),
  ['', 30],
  ['FOREST DEPARTMENT  ·  POLICE  ·  VETERINARY TEAM', 16, '#ffcc80'], ['and every villager who stayed calm', 16, '#bbb'], ['', 30],
  ['Tiger photos: Wikimedia Commons (CC0 / public domain)', 14, '#bbb'], ['', 30],
  ['ENDLESS MODE is waiting on the level menu', 20, '#80deea'], ['Can you beat your best score?', 16, '#bbb'], ['', 30],
  ['Fan-made game. Not affiliated with or endorsed by the Government of Tamil Nadu or any person named in it.', 13, '#ccc'],
  ['', 20], ['THANK YOU FOR PLAYING!', 30, '#ffd54f'], ['நன்றி!', 24, '#ffd54f'],
];
function drawEnding(now) {
  time = endT; // drives the animations reused from gameplay
  const sc = END_SCENES.filter(t => endT >= t).length - 1, t = endT - END_SCENES[sc];
  const k = VH / 720;
  if (sc === 0) { // dawn convoy: camera follows the trucks along the highway
    ctx.fillStyle = '#3d5a2a'; ctx.fillRect(0, 0, VW, VH);
    const off = (t * 160) % 400;
    for (let i = -1; i < VW / 200 + 2; i++) for (const yy of [VH * 0.18, VH * 0.82]) {
      const tx = i * 200 - off * 0.5 + (yy > VH / 2 ? 100 : 0);
      ctx.fillStyle = '#2d5a1e'; ctx.beginPath(); ctx.arc(tx, yy, 38 * k, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3c7228'; ctx.beginPath(); ctx.arc(tx - 10, yy - 10, 18 * k, 0, Math.PI * 2); ctx.fill();
    }
    const ry = VH * 0.5 - 90 * k;
    ctx.fillStyle = '#4a4a4a'; ctx.fillRect(0, ry, VW, 180 * k);
    ctx.strokeStyle = '#d8c25a'; ctx.lineWidth = 4; ctx.setLineDash([40, 30]); ctx.lineDashOffset = off;
    ctx.beginPath(); ctx.moveTo(0, VH * 0.5); ctx.lineTo(VW, VH * 0.5); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    const cx = VW * 0.25 + Math.min(t, 6) * VW * 0.05, cy = VH * 0.5 - 45 * k, fl = Math.floor(now * 5) % 2;
    drawJeep(cx + 330 * k, cy, 1.9 * k, fl);
    drawCageTruck(cx, cy, 1.7 * k);
    drawJeep(cx - 260 * k, cy, 1.9 * k, !fl);
    ctx.fillStyle = `rgba(255,170,90,${0.12 + 0.12 * Math.min(1, t / 8)})`; ctx.fillRect(0, 0, VW, VH); // sunrise
    if (t < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - t})`; ctx.fillRect(0, 0, VW, VH); }
    caption('Dawn. The tiger is driven home to Vandalur Zoo.', 'விடியல். புலி வண்டலூர் பூங்காவிற்கு அழைத்துச் செல்லப்படுகிறது.', t - 0.5);
  } else if (sc === 1) { // release into the enclosure
    ctx.fillStyle = '#4b7a32'; ctx.fillRect(0, 0, VW, VH);
    const ex = VW * 0.38, ey = VH * 0.1, ew = VW * 0.56, eh = VH * 0.62;
    ctx.fillStyle = '#5e9440'; ctx.fillRect(ex, ey, ew, eh);
    ctx.fillStyle = '#22597a'; ctx.beginPath(); ctx.ellipse(ex + ew * 0.72, ey + eh * 0.62, ew * 0.16, eh * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d8d7a'; for (const [rx, ry, rr] of [[0.25, 0.3, 30], [0.32, 0.36, 22], [0.55, 0.22, 26]]) { ctx.beginPath(); ctx.arc(ex + ew * rx, ey + eh * ry, rr * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#2d5a1e'; for (const [tx, ty] of [[0.1, 0.8], [0.88, 0.15], [0.45, 0.85]]) { ctx.beginPath(); ctx.arc(ex + ew * tx, ey + eh * ty, 46 * k, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#c8b88a'; ctx.lineWidth = 10; ctx.strokeRect(ex, ey, ew, eh); // fence
    const gy = ey + eh * 0.5, open = clamp((t - 1) / 1.2, 0, 1);
    ctx.fillStyle = '#5e9440'; ctx.fillRect(ex - 8, gy - 50 * k * open, 16, 100 * k * open); // gate opening
    ctx.fillStyle = '#c8b88a'; ctx.fillRect(ex - 200 * k, gy - 110 * k, 170 * k, 34 * k);
    ctx.fillStyle = '#3e2a14'; ctx.font = `bold ${Math.round(17 * k)}px ${FONT}`; ctx.fillText('VANDALUR ZOO', ex - 192 * k, gy - 87 * k);
    drawCageTruck(ex - 170 * k, gy, 1.6 * k, t <= 2.2);
    // tiger wakes, walks out, then rests by the pond
    const walk = clamp((t - 2.2) / 5, 0, 1), px = ex - 60 * k + walk * (ew * 0.6), py = gy + Math.sin(walk * Math.PI) * -40 * k + walk * eh * 0.05;
    if (t > 2.2) drawTigerAt(px, py, walk < 1 ? -0.2 + walk * 0.4 : 0.4, 1.6 * k, false, walk < 1 ? 90 : 0);
    // keepers and the officer watching
    [[ex - 260, gy + 90], [ex - 200, gy + 120], [ex - 130, gy + 100]].forEach(([vx, vy], i) => {
      ctx.fillStyle = i === 1 ? '#556b2f' : '#a1887f'; ctx.beginPath(); ctx.arc(vx * 1, vy * 1, 13 * k, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c2a56b'; ctx.beginPath(); ctx.arc(vx, vy, 7 * k, 0, Math.PI * 2); ctx.fill();
      if (t > 7.5) { ctx.strokeStyle = '#a0662f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(vx + 8, vy - 8); ctx.lineTo(vx + 16, vy - 22 - Math.sin(now * 10 + i) * 5); ctx.stroke(); } // waving
    });
    const zp = photo('zoo'), fade = clamp((t - 7.6) / 1.2, 0, 1);
    if (zp && fade > 0) {
      ctx.globalAlpha = fade; drawCover(zp, 0, 0, VW, VH, 1 + (t - 7.6) * 0.015); ctx.globalAlpha = 1;
    }
    caption('Back home, safe and unharmed.', 'வீடு திரும்பியது — பத்திரமாக, காயமின்றி.', t - 0.5);
  } else if (sc === 2) { // state ceremony with confetti
    const bg = ctx.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, '#4a0d12'); bg.addColorStop(1, '#14060a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.03)'; ctx.fillRect(i * VW / 10, 0, VW / 20, VH * 0.75); } // curtain folds
    ctx.fillStyle = '#5d3a1a'; ctx.fillRect(0, VH * 0.75, VW, VH * 0.25);
    centerText('STATE HONOURS THE FOREST OFFICER', 70, 30, '#ffd54f');
    centerText('வன அதிகாரிக்கு அரசு கௌரவம்', 104, 20, '#ffe0b2');
    const sp = photo('water');
    if (sp) { // stage screen behind the podium showing Veeran
      const sw = Math.min(440 * k, VW * 0.36, 450), sh = sw * 0.58, sx = VW / 2 - sw / 2, sy = 130; // clear of the title and the CM's speech bubble
      ctx.fillStyle = '#111'; ctx.fillRect(sx - 10, sy - 10, sw + 20, sh + 20);
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
      drawCover(sp, sx, sy, sw, sh, 1.05 + t * 0.008); ctx.restore();
      ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.strokeRect(sx - 10, sy - 10, sw + 20, sh + 20);
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(sx, sy + sh - 38 * k, sw, 38 * k);
      const l1 = 'T37 "VEERAN"  ·  SAFE AT HOME';
      ctx.fillStyle = '#ffd54f'; ctx.font = `bold ${Math.round(17 * k)}px ${FONT}`;
      ctx.fillText(l1, sx + sw / 2 - ctx.measureText(l1).width / 2, sy + sh - 13 * k);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx - 10, sy + sh + 10, sw + 20, 8); // screen shadow
    }
    drawMedalCeremony(endStars);
    if (confetti.length < 160) for (let i = 0; i < 4; i++) confetti.push({ x: Math.random() * VW, y: -10, vy: 60 + Math.random() * 80, c: ['#ffd54f', '#e53935', '#43a047', '#1e88e5', '#fff'][i % 5], r: Math.random() * 6, born: endT });
    for (const c of confetti) {
      const yy = c.y + (endT - c.born) * c.vy;
      if (yy > VH) { c.born = endT; c.x = Math.random() * VW; continue; }
      ctx.save(); ctx.translate(c.x + Math.sin(endT * 3 + c.r) * 12, yy); ctx.rotate(endT * 4 + c.r);
      ctx.fillStyle = c.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore();
    }
    caption(`The ${['', 'bronze', 'silver', 'gold'][endStars]} medal for ${OFFICER()}, who brought the tiger home.`, `புலியைப் பத்திரமாக மீட்ட அதிகாரிக்கு ${['', 'வெண்கல', 'வெள்ளி', 'தங்க'][endStars]}ப் பதக்கம்.`, t - 0.5);
  } else { // scrolling credits
    ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, VW, VH);
    // Veeran's story in real photos, crossfading slowly behind the text
    const shots = ['cub', 'water', 'zoo', 'sleeping'].map(photo).filter(Boolean);
    if (shots.length) {
      const per = creditsLen() / shots.length, i = Math.min(Math.floor(t / per), shots.length - 1), lt = t - i * per;
      drawCover(shots[i], 0, 0, VW, VH, 1.03 + lt * 0.006);
      if (i + 1 < shots.length && lt > per - 1.5) {
        ctx.globalAlpha = (lt - (per - 1.5)) / 1.5; drawCover(shots[i + 1], 0, 0, VW, VH, 1.03); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.fillRect(0, 0, VW, VH);
    } else drawTigerAt(VW * 0.82, VH * 0.55, 0.5, 2.2 * k, true);
    const credits = officerName ? [...CREDITS.slice(0, 7), ['STARRING', 16, '#ffcc80'], [`Forest Officer ${officerName}`, 24, '#fff'], ['', 30], ...CREDITS.slice(7)] : CREDITS;
    let y = VH + 40 - Math.min(t, creditsLen()) * ((credits.length * 40 + VH * 0.3) / creditsLen());
    for (const [txt, size, color, li] of credits) {
      if (txt && y > -40 && y < VH + 40) {
        if (li !== undefined) {
          const st = bestStars[li] || 0;
          centerText(`${txt}   ${'★'.repeat(st)}${'☆'.repeat(3 - st)}`, y, size, color);
        } else centerText(txt, y, size, color);
      }
      y += txt ? size + 18 : size;
    }
    if (t >= creditsLen()) centerText(touchMode ? 'Tap to return to the menu' : 'Press ENTER to return to the menu', VH - 40, 18, '#ffe082');
  }
  if (!touchMode && sc < 3) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(VW - 300, 20, 280, 30); ctx.fillStyle = '#ccc'; ctx.font = `13px ${FONT}`; ctx.fillText('ENTER — next scene    ESC — skip', VW - 288, 40); }
  if (touchMode) rectButton(MENU_BTNS.skip(), 'SKIP');
}

// fictional news anchor behind the desk; (x, y) = desk top centre. Lit from the upper left.
function drawAnchor(x, y, s, talk, now) {
  const SKIN = '#a8714a', SKIN_L = '#c48a5e', SKIN_D = '#7d4f31', HAIR = '#1b0f08';
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // chair back (leather)
  const ch = ctx.createLinearGradient(-95, 0, 95, 0);
  ch.addColorStop(0, '#0c0c0c'); ch.addColorStop(0.3, '#2a2a2a'); ch.addColorStop(1, '#0a0a0a');
  ctx.fillStyle = ch; ctx.beginPath(); ctx.roundRect(-96, -250, 192, 260, 40); ctx.fill();
  ctx.translate(Math.sin(now * 0.7) * 1.5, 0);
  // long hair falling behind the shoulders
  const hb = ctx.createLinearGradient(0, -260, 0, -90);
  hb.addColorStop(0, '#2a170c'); hb.addColorStop(1, '#0d0704');
  ctx.fillStyle = hb; ctx.beginPath();
  ctx.moveTo(-40, -240); ctx.bezierCurveTo(-75, -200, -70, -140, -62, -96); ctx.lineTo(62, -96);
  ctx.bezierCurveTo(70, -140, 75, -200, 40, -240); ctx.closePath(); ctx.fill();
  // arms: short blouse sleeves, forearms resting on the desk
  const arm = (side) => {
    ctx.fillStyle = SKIN_D; ctx.beginPath();
    ctx.moveTo(side * 74, -96); ctx.quadraticCurveTo(side * 96, -50, side * 84, -14);
    ctx.quadraticCurveTo(side * 60, -2, side * 26, -6); ctx.lineTo(side * 26, -22);
    ctx.quadraticCurveTo(side * 58, -22, side * 66, -40); ctx.quadraticCurveTo(side * 70, -70, side * 58, -96); ctx.closePath(); ctx.fill();
    ctx.fillStyle = side < 0 ? '#13704a' : '#0c5a3a'; ctx.beginPath(); // sleeve
    ctx.moveTo(side * 58, -132); ctx.quadraticCurveTo(side * 92, -120, side * 92, -86); ctx.lineTo(side * 64, -80); ctx.quadraticCurveTo(side * 60, -110, side * 50, -128); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(side * 92, -86); ctx.lineTo(side * 64, -80); ctx.stroke();
  };
  arm(-1); arm(1);
  // torso: blouse, then the saree pallu over her left shoulder
  const torso = () => {
    ctx.beginPath(); ctx.moveTo(-66, -4); ctx.quadraticCurveTo(-72, -60, -70, -104); ctx.quadraticCurveTo(-64, -138, -24, -146);
    ctx.lineTo(24, -146); ctx.quadraticCurveTo(64, -138, 70, -104); ctx.quadraticCurveTo(72, -60, 66, -4); ctx.closePath();
  };
  const bl = ctx.createLinearGradient(-70, -140, 70, 0);
  bl.addColorStop(0, '#1a8a5c'); bl.addColorStop(0.5, '#10663f'); bl.addColorStop(1, '#073d25');
  ctx.fillStyle = bl; torso(); ctx.fill();
  // neckline + collarbones
  const nk = ctx.createLinearGradient(0, -160, 0, -128);
  nk.addColorStop(0, SKIN_D); nk.addColorStop(1, SKIN);
  ctx.fillStyle = nk; ctx.beginPath(); ctx.moveTo(-26, -146); ctx.quadraticCurveTo(0, -120, 26, -146); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,25,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-20, -142); ctx.quadraticCurveTo(-10, -139, -4, -140); ctx.moveTo(20, -142); ctx.quadraticCurveTo(10, -139, 4, -140); ctx.stroke();
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-26, -146); ctx.quadraticCurveTo(0, -120, 26, -146); ctx.stroke();
  ctx.save(); torso(); ctx.clip();
  const sr = ctx.createLinearGradient(-70, -150, 70, 10);
  sr.addColorStop(0, '#e3528a'); sr.addColorStop(0.45, '#c2185b'); sr.addColorStop(1, '#7a0d3c');
  ctx.fillStyle = sr; ctx.beginPath();
  ctx.moveTo(14, -152); ctx.lineTo(80, -152); ctx.lineTo(80, 10); ctx.lineTo(-80, 10); ctx.lineTo(-80, -26); ctx.closePath(); ctx.fill();
  for (let i = 1; i <= 5; i++) { // soft pleat folds: shadow + highlight pairs
    const ax = 14 + i * 13, bx = -80 + i * 30;
    ctx.strokeStyle = 'rgba(70,0,30,0.32)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, -152); ctx.quadraticCurveTo(ax - 20, -70, bx, 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,200,0.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax + 4, -152); ctx.quadraticCurveTo(ax - 16, -70, bx + 5, 10); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,215,110,0.85)'; // woven buttas
  for (let i = 0; i < 12; i++) {
    const bx = -48 + (i % 4) * 30 + Math.floor(i / 4) * 12, by = -90 + Math.floor(i / 4) * 28;
    ctx.beginPath(); ctx.ellipse(bx, by, 1.6, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
  }
  const zb = ctx.createLinearGradient(14, -152, -80, -26); // gold zari border
  zb.addColorStop(0, '#f6dd7a'); zb.addColorStop(0.5, '#c9a227'); zb.addColorStop(1, '#8a6d1a');
  ctx.strokeStyle = zb; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(14, -152); ctx.lineTo(-80, -26); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,20,40,0.8)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(10, -152); ctx.lineTo(-84, -26); ctx.stroke(); ctx.setLineDash([]);
  const sh = ctx.createLinearGradient(-70, 0, 70, 0); // body shading
  sh.addColorStop(0, 'rgba(0,0,0,0.25)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = sh; ctx.fillRect(-80, -160, 160, 170);
  ctx.restore();
  ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.roundRect(-46, -118, 6, 9, 2); ctx.fill(); // clip mic
  // necklace with a small pendant
  ctx.strokeStyle = '#e2c25a'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-22, -152); ctx.quadraticCurveTo(0, -128, 22, -152); ctx.stroke();
  ctx.fillStyle = '#e2c25a'; ctx.beginPath(); ctx.arc(0, -136, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.arc(0, -136, 1.4, 0, Math.PI * 2); ctx.fill();
  // neck
  const ng = ctx.createLinearGradient(-14, 0, 14, 0);
  ng.addColorStop(0, SKIN); ng.addColorStop(0.6, SKIN); ng.addColorStop(1, SKIN_D);
  ctx.fillStyle = ng; ctx.beginPath(); ctx.moveTo(-13, -178); ctx.lineTo(-15, -148); ctx.quadraticCurveTo(0, -140, 15, -148); ctx.lineTo(13, -178); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(60,30,15,0.35)'; ctx.beginPath(); ctx.ellipse(0, -174, 16, 7, 0, 0, Math.PI); ctx.fill(); // chin shadow
  // head (nods a little while talking)
  ctx.save(); ctx.translate(0, -205); ctx.rotate(talk ? Math.sin(now * 2.3) * 0.025 : 0);
  // jhumka earrings + ears
  for (const sd of [-1, 1]) {
    ctx.fillStyle = SKIN_D; ctx.beginPath(); ctx.ellipse(sd * 30, 2, 5, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(sd * 31, 13, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sd * 31 - 6, 24); ctx.quadraticCurveTo(sd * 31, 12, sd * 31 + 6, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6dd7a'; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(sd * 31 + i * 4, 26, 1.3, 0, Math.PI * 2); ctx.fill(); }
  }
  // face: oval with a gentle jaw
  const fg = ctx.createRadialGradient(-10, -10, 4, 0, 0, 44);
  fg.addColorStop(0, SKIN_L); fg.addColorStop(0.65, SKIN); fg.addColorStop(1, SKIN_D);
  ctx.fillStyle = fg; ctx.beginPath();
  ctx.moveTo(0, -42); ctx.bezierCurveTo(24, -42, 31, -20, 30, 0); ctx.bezierCurveTo(29, 22, 16, 38, 0, 41);
  ctx.bezierCurveTo(-16, 38, -29, 22, -30, 0); ctx.bezierCurveTo(-31, -20, -24, -42, 0, -42); ctx.fill();
  ctx.fillStyle = 'rgba(200,90,90,0.16)'; // cheeks
  ctx.beginPath(); ctx.ellipse(-17, 12, 8, 5, 0, 0, Math.PI * 2); ctx.ellipse(17, 12, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  // eyes: almond shape, iris, kajal, lashes, catch-light
  const blink = (now % 4.2) < 0.13;
  for (const sd of [-1, 1]) {
    const ex = sd * 12, ey = -4;
    if (blink) {
      ctx.strokeStyle = '#1a0d05'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex - 8, ey); ctx.quadraticCurveTo(ex, ey + 3, ex + 8, ey); ctx.stroke();
    } else {
      ctx.save(); ctx.beginPath(); ctx.moveTo(ex - 9, ey); ctx.quadraticCurveTo(ex, ey - 7, ex + 9, ey); ctx.quadraticCurveTo(ex, ey + 5, ex - 9, ey); ctx.closePath();
      ctx.fillStyle = '#f4ece4'; ctx.fill(); ctx.clip();
      ctx.fillStyle = '#3b2314'; ctx.beginPath(); ctx.arc(ex + 0.5, ey - 0.5, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a0503'; ctx.beginPath(); ctx.arc(ex + 0.5, ey - 0.5, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(ex - 1, ey - 2, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#120804'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(ex - 9.5, ey + 0.5); ctx.quadraticCurveTo(ex, ey - 7.5, ex + 9.5 + sd, ey - 1 - (sd > 0 ? 1 : 0)); ctx.stroke(); // kajal
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex - 8, ey + 1); ctx.quadraticCurveTo(ex, ey + 5, ex + 8, ey + 1); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex + sd * 8, ey - 2.5); ctx.lineTo(ex + sd * 11, ey - 4); ctx.stroke(); // winged liner
    }
    ctx.strokeStyle = 'rgba(90,50,30,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ex - 8, ey - 8); ctx.quadraticCurveTo(ex, ey - 11, ex + 8, ey - 8); ctx.stroke(); // lid crease
    ctx.fillStyle = '#1e1008'; ctx.beginPath(); // tapered brow
    ctx.moveTo(ex - sd * 10, ey - 13); ctx.quadraticCurveTo(ex - sd * 2, ey - 19, ex + sd * 11, ey - 14);
    ctx.quadraticCurveTo(ex - sd * 2, ey - 16.5, ex - sd * 10, ey - 11.5); ctx.closePath(); ctx.fill();
  }
  // nose: shaded side, tip highlight, nostrils
  ctx.strokeStyle = 'rgba(110,60,30,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(3, -2); ctx.quadraticCurveTo(5, 8, 5, 13); ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,180,0.25)'; ctx.beginPath(); ctx.ellipse(-1, 12, 3, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(70,35,15,0.6)'; ctx.beginPath(); ctx.ellipse(-4, 15.5, 2, 1.2, 0.3, 0, Math.PI * 2); ctx.ellipse(4, 15.5, 2, 1.2, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(-6, 14, 1.3, 0, Math.PI * 2); ctx.fill(); // nose stud
  // lips (mouth opens while talking)
  const mo = talk ? Math.max(0, Math.sin(now * 11) * Math.sin(now * 3.7)) * 4 : 0;
  const ly = 25;
  if (mo > 0.4) { ctx.fillStyle = '#3a1210'; ctx.beginPath(); ctx.ellipse(0, ly + 0.5, 7, mo * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#9e3a48'; ctx.beginPath(); // upper lip with cupid's bow
  ctx.moveTo(-9, ly); ctx.quadraticCurveTo(-4, ly - 4.5, 0, ly - 2.5); ctx.quadraticCurveTo(4, ly - 4.5, 9, ly); ctx.quadraticCurveTo(0, ly - 0.5 - mo * 0.2, -9, ly); ctx.fill();
  ctx.fillStyle = '#b44a58'; ctx.beginPath(); // lower lip
  ctx.moveTo(-8, ly + mo * 0.6); ctx.quadraticCurveTo(0, ly + 6 + mo, 8, ly + mo * 0.6); ctx.quadraticCurveTo(0, ly + 1.5 + mo * 0.6, -8, ly + mo * 0.6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(1, ly + 3 + mo, 2.5, 0.9, 0, 0, Math.PI * 2); ctx.fill();
  // hair: centre parting, swept to both sides over the top of the ears
  const hg = ctx.createLinearGradient(-30, -50, 30, 0);
  hg.addColorStop(0, '#3a2213'); hg.addColorStop(0.5, HAIR); hg.addColorStop(1, '#0a0503');
  ctx.fillStyle = hg;
  ctx.beginPath(); // crown: hair over the top of the head with a soft hairline
  ctx.moveTo(-34, -6); ctx.bezierCurveTo(-38, -46, -20, -62, 0, -62); ctx.bezierCurveTo(20, -62, 38, -46, 34, -6);
  ctx.bezierCurveTo(30, -26, 18, -38, 0, -36); ctx.bezierCurveTo(-18, -38, -30, -26, -34, -6); ctx.closePath(); ctx.fill();
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * 1, -45);
    ctx.bezierCurveTo(sd * 22, -50, sd * 40, -36, sd * 36, -4); ctx.bezierCurveTo(sd * 35, 10, sd * 33, 20, sd * 30, 30);
    ctx.lineTo(sd * 27, 2); ctx.bezierCurveTo(sd * 27, -18, sd * 20, -30, sd * 1, -33); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(160,110,70,0.35)'; ctx.lineWidth = 1.2; // sheen strands
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * (4 + i * 3), -43 + i); ctx.bezierCurveTo(sd * (20 + i * 3), -44 + i * 2, sd * (32 + i), -28 + i * 3, sd * (31 + i), -2 + i * 4); ctx.stroke(); }
  ctx.strokeStyle = SKIN_D; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -61); ctx.lineTo(0, -36); ctx.stroke(); // centre parting
  ctx.strokeStyle = '#c62828'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(0, -37); ctx.stroke(); // sindoor
  ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.arc(0, -18, 2.2, 0, Math.PI * 2); ctx.fill(); // pottu
  ctx.fillStyle = '#fffdf0'; // jasmine string behind her left ear
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(37 + Math.sin(i * 0.9) * 2.5, -26 + i * 7, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(120,160,90,0.8)'; ctx.beginPath(); ctx.arc(36, -29, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // hands resting on the news script
  ctx.save(); ctx.rotate(-0.05); ctx.fillStyle = '#fbfbf8'; ctx.fillRect(-58, -16, 92, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 4; i++) ctx.fillRect(-50, -12 + i * 3, 70 - i * 8, 1);
  ctx.restore();
  for (const sd of [-1, 1]) {
    const hx = sd * 30;
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.ellipse(hx, -10, 15, 8, sd * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,25,0.5)'; ctx.lineWidth = 1;
    for (let f = 0; f < 3; f++) { ctx.beginPath(); ctx.moveTo(hx - sd * (4 - f * 4), -15); ctx.lineTo(hx - sd * (6 - f * 4), -5); ctx.stroke(); }
    ctx.fillStyle = '#e2c25a'; ctx.fillRect(hx + sd * 10 - 3, -16, 6, 12); // bangles
  }
  ctx.restore();
}
function drawInset(st, x, y, w, h, now) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (st.inset === 'capture') {
    const z = 1 + bulT * 0.02; // slow push-in
    const p = photo(st.tag === 'MISSION COMPLETE' ? 'zoo' : 'sleeping');
    if (p) drawCover(p, x + w / 2 - w * z / 2, y + h / 2 - h * z / 2, w * z, h * z);
    else ctx.drawImage(shotCv, x + w / 2 - w * z / 2, y + h / 2 - h * z / 2, w * z, h * z);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 10, y + 10, 150, 24);
    ctx.fillStyle = '#fff'; ctx.font = `bold 13px ${FONT}`; ctx.fillText('FIELD FOOTAGE', x + 18, y + 27);
  } else if (st.inset === 'cctv') {
    ctx.fillStyle = '#0e1a10'; ctx.fillRect(x, y, w, h);
    const p = photo('snarl');
    if (p) { // real tiger photo turned into green night-vision footage, slowly panning
      drawCover(p, x - bulT * 4, y, w * 1.12, h * 1.12);
      ctx.globalCompositeOperation = 'color'; ctx.fillStyle = '#3cff5a'; ctx.fillRect(x, y, w, h);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(0,25,0,0.3)'; ctx.fillRect(x, y, w, h);
    } else {
    // grainy night-vision scene with a tiger silhouette crossing
    ctx.fillStyle = '#1d3320'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + w * (i * 0.17 + 0.05), y + h * (0.25 + (i % 3) * 0.25), 40 + (i % 2) * 22, 0, Math.PI * 2); ctx.fill(); }
    const tx = x + ((now * 60) % (w + 200)) - 100, ty = y + h * 0.62;
    ctx.fillStyle = 'rgba(8,14,8,0.92)';
    ctx.beginPath(); ctx.ellipse(tx, ty, 58, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(tx + 60, ty - 8, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(8,14,8,0.92)'; ctx.beginPath(); ctx.moveTo(tx - 55, ty); ctx.quadraticCurveTo(tx - 95, ty - 5, tx - 100, ty - 30); ctx.stroke();
    const g = Math.sin(now * 8) * 9;
    ctx.lineWidth = 7; ctx.beginPath();
    for (const [lx, d] of [[-38, g], [-26, -g], [30, -g], [42, g]]) { ctx.moveTo(tx + lx, ty + 8); ctx.lineTo(tx + lx + d, ty + 34); }
    ctx.stroke();
    }
    for (let i = 0; i < 500; i++) { ctx.fillStyle = `rgba(160,255,160,${Math.random() * 0.12})`; ctx.fillRect(x + Math.random() * w, y + Math.random() * h, 2, 2); }
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let sy = y; sy < y + h; sy += 4) ctx.fillRect(x, sy, w, 2);
    ctx.fillStyle = 'rgba(120,255,120,0.12)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d0ffd0'; ctx.font = `bold 14px monospace`;
    const d = new Date();
    ctx.fillText(`CAM 03  ${st.cam.toUpperCase()}`, x + 14, y + 26);
    ctx.fillText(`${d.toISOString().slice(0, 10)}  ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`, x + 14, y + h - 14);
    if (Math.floor(now * 2) % 2) { ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(x + w - 56, y + 21, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#d0ffd0'; ctx.fillText('REC', x + w - 44, y + 26); }
  } else { // weather map
    const sky = ctx.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, '#1c2533'); sky.addColorStop(1, '#3a4a5e');
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#4a5d3a'; ctx.beginPath(); // Tamil Nadu-ish coastline silhouette
    ctx.moveTo(x + w * 0.25, y + h * 0.1); ctx.lineTo(x + w * 0.62, y + h * 0.12); ctx.lineTo(x + w * 0.7, y + h * 0.4);
    ctx.lineTo(x + w * 0.6, y + h * 0.7); ctx.lineTo(x + w * 0.48, y + h * 0.95); ctx.lineTo(x + w * 0.3, y + h * 0.75); ctx.lineTo(x + w * 0.2, y + h * 0.4); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) { // drifting rain clouds
      const cx = x + ((i * 150 + now * 25) % (w + 160)) - 80, cy = y + h * (0.2 + (i % 3) * 0.2);
      ctx.fillStyle = 'rgba(40,90,200,0.45)'; ctx.beginPath(); ctx.ellipse(cx, cy, 80, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(30,160,90,0.4)'; ctx.beginPath(); ctx.ellipse(cx, cy, 46, 20, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(190,210,255,0.5)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 90; i++) { const rx = x + (i * 53 % w), ry = y + ((i * 37 + now * 300) % h); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 12); }
    ctx.stroke();
    if ((now % 5) < 0.12) { ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = '#fff'; ctx.font = `bold 14px ${FONT}`; ctx.fillText('IMD RAINFALL WARNING', x + 14, y + 26);
  }
  ctx.restore();
  ctx.strokeStyle = '#c9d6ea'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
}
function drawBulletin(now) {
  const st = bulStories[bulIdx], k = VH / 720;
  // studio
  const bg = ctx.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, '#0b2350'); bg.addColorStop(1, '#030a1c');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(120,170,255,0.12)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(VW * 0.27, VH * 0.42, 140 + i * 70 + Math.sin(now + i) * 6, 60 + i * 30, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(90,140,230,0.08)';
  for (let i = 0; i < 14; i++) { const bh = 40 + (i * 37 % 90); ctx.fillRect(i * VW / 14, VH * 0.62 - bh, VW / 14 - 6, bh); } // skyline
  // anchor + desk
  const deskY = VH - 290 * k - 40, ax = VW * 0.25;
  drawAnchor(ax, deskY, 1.2 * k, bulT < 4.5, now);
  const dg = ctx.createLinearGradient(0, deskY, 0, deskY + 90 * k);
  dg.addColorStop(0, '#dfe6f2'); dg.addColorStop(0.15, '#8a9ab6'); dg.addColorStop(1, '#2b3550');
  ctx.fillStyle = dg; ctx.beginPath();
  ctx.moveTo(ax - 260 * k, deskY); ctx.lineTo(ax + 260 * k, deskY); ctx.lineTo(ax + 300 * k, deskY + 90 * k); ctx.lineTo(ax - 300 * k, deskY + 90 * k); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d50000'; ctx.fillRect(ax - 90 * k, deskY + 18 * k, 180 * k, 58 * k);
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(21 * k)}px ${FONT}`;
  ctx.fillText('VETRI NEWS', ax - ctx.measureText('VETRI NEWS').width / 2, deskY + 42 * k);
  ctx.fillStyle = '#ffd600'; ctx.font = `bold ${Math.round(14 * k)}px ${FONT}`;
  ctx.fillText('வெற்றி நியூஸ்', ax - ctx.measureText('வெற்றி நியூஸ்').width / 2, deskY + 66 * k);
  // story monitor
  const ih = Math.min(VW * 0.44 * 0.6, VH - 190 - 80 - 120), iw = ih / 0.6, ix = VW * 0.52, iy = 92;
  const slide = Math.max(0, 1 - bulT / 0.35);
  drawInset(st, ix + slide * (VW - ix), iy, iw, ih, now);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#d50000'; ctx.fillRect(ix + slide * (VW - ix), iy - 30, ctx.measureText(st.tag).width + 24, 30);
  ctx.fillStyle = '#fff'; ctx.fillText(st.tag, ix + slide * (VW - ix) + 12, iy - 9);
  // stat cards under the monitor
  if (st.facts) st.facts.forEach(([lbl, val], i) => {
    const cw = (iw - 30) / 4, cx = ix + i * (cw + 10), cy = iy + ih + 10;
    ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(cx, cy, cw, 50);
    ctx.fillStyle = '#9fb7de'; ctx.font = `bold 11px ${FONT}`; ctx.fillText(lbl, cx + 10, cy + 18);
    ctx.fillStyle = lbl === 'RATING' ? '#ffd54f' : '#fff'; ctx.font = `bold 20px ${FONT}`; ctx.fillText(val, cx + 10, cy + 42);
  });
  // top graphics: LIVE, clock, channel bug
  ctx.fillStyle = '#d50000'; ctx.fillRect(24, 24, 92, 34);
  ctx.fillStyle = Math.floor(now * 1.5) % 2 ? '#fff' : '#ffcdd2'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('● LIVE', 34, 40);
  ctx.font = `bold 12px ${FONT}`; ctx.fillText('நேரலை', 48, 54);
  const d = new Date(), clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(116, 24, 290, 34);
  ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`; ctx.fillText(`CHENNAI  |  NEWS BULLETIN  ${clock}`, 126, 47);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('VETRI NEWS', VW - 40 - ctx.measureText('VETRI NEWS').width, 50);
  ctx.font = `bold 15px ${FONT}`; ctx.fillText('வெற்றி நியூஸ்', VW - 40 - ctx.measureText('வெற்றி நியூஸ்').width, 72);
  // headline strap (slides in), sub line typed out
  const sy = VH - 190, sx = 24 - slide * VW;
  ctx.fillStyle = '#b71c1c'; ctx.fillRect(sx, sy, VW - 48, 50);
  ctx.fillStyle = '#fff'; ctx.font = `bold ${fitFont(st.head[0], 26, VW - 90, true)}px ${FONT}`; ctx.fillText(st.head[0], sx + 20, sy + 34);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(sx, sy + 50, VW - 48, 34);
  ctx.fillStyle = '#7f0000'; ctx.font = `${fitFont(st.head[1], 19, VW - 90, false)}px ${FONT}`; ctx.fillText(st.head[1], sx + 20, sy + 74);
  const typed = st.sub[0].slice(0, Math.floor(Math.max(0, bulT - 0.5) * 45));
  ctx.font = `bold ${fitFont(st.sub[0], 20, VW - 90, true)}px ${FONT}`;
  outlinedText(typed, 44, sy + 114, fitFont(st.sub[0], 20, VW - 90, true), '#fff');
  if (bulT - 0.5 > st.sub[0].length / 45) {
    const fs = fitFont(st.sub[1], 16, VW - 90, false);
    ctx.font = `${fs}px ${FONT}`; outlinedText(st.sub[1], 44, sy + 138, fs, '#ffe082', false);
  }
  // scrolling ticker
  const by = VH - 40;
  ctx.fillStyle = '#ffd600'; ctx.fillRect(0, by, VW, 40);
  ctx.fillStyle = '#d50000'; ctx.fillRect(0, by, 140, 40);
  ctx.fillStyle = '#fff'; ctx.font = `bold 14px ${FONT}`; ctx.fillText('VETRI NEWS', 18, by + 18);
  ctx.fillStyle = '#ffd600'; ctx.font = `bold 12px ${FONT}`; ctx.fillText('வெற்றி நியூஸ்', 18, by + 34);
  const tick = bulStories.map(b => b.head[0]).concat(news.map(n => n.en)).join('   •   ');
  ctx.save(); ctx.beginPath(); ctx.rect(140, by, VW - 140, 40); ctx.clip();
  ctx.fillStyle = '#111'; ctx.font = `bold 16px ${FONT}`;
  const tw = ctx.measureText(tick).width + 200, tx = VW - ((now * 110) % (tw + VW - 140));
  ctx.fillText(tick, tx, by + 26);
  ctx.restore();
  // progress + controls
  if (!touchMode) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(416, 24, 320, 34);
    ctx.fillStyle = '#ffe082'; ctx.font = `13px ${FONT}`;
    ctx.fillText(`${bulIdx + 1}/${bulStories.length}   ENTER / click — next   ESC — skip`, 426, 46);
  }
  if (touchMode) rectButton(MENU_BTNS.skip(), 'SKIP');
}

// ---------- pause menu ----------
function pauseBtns() {
  const w = 320, h = 54, x = VW / 2 - w / 2, y = VH / 2 - 40;
  return { resume: { x, y, w, h }, restart: { x, y: y + 70, w, h }, menu: { x, y: y + 140, w, h } };
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 0, VW, VH);
  centerText('PAUSED', VH / 2 - 110, 44, '#ffcc80');
  centerText('இடைநிறுத்தம்', VH / 2 - 72, 20, '#ffd5d5');
  const B = pauseBtns();
  rectButton(B.resume, touchMode ? 'RESUME' : 'RESUME  (P / ESC)');
  rectButton(B.restart, touchMode ? 'RESTART LEVEL' : 'RESTART LEVEL  (R)');
  rectButton(B.menu, touchMode ? 'LEVEL MENU' : 'LEVEL MENU  (L)');
  if (!touchMode) centerText('H — how to play      M — sound      N — music', VH / 2 + 200, 15, '#ccc');
}

// ---------- fictional Chief Minister ----------
const CM_NAME = 'C. Joseph Vijay';
const CM_NAME_TA = 'சி. ஜோசப் விஜய்';
let briefIdx = 0, briefT = 0, helpFrom = 'title';
// Optional CM photo: assets/cm.png or assets/cm.jpg. Without it the drawn CM is used.
const cmPhoto = new Image();
let cmPhotoOk = false;
cmPhoto.onload = () => { cmPhotoOk = true; };
cmPhoto.onerror = () => { if (!cmPhoto.src.endsWith('.jpg')) cmPhoto.src = 'assets/cm.jpg'; };
cmPhoto.src = 'assets/cm.png';
// draw an image cropped to fill the box (like CSS object-fit: cover)
function drawCover(img, x, y, w, h, zoom = 1) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.3, sw, sh, x, y, w, h);
}

function startBriefing() { if (endless) loadLevel(levelIdx); reset(); state = 'briefing'; briefIdx = 0; briefT = 0; }
function advanceBriefing() {
  const full = named(L.brief[briefIdx][0]).length / 40 + 0.3;
  if (briefT < full) { briefT = full; return; } // finish typing first
  briefIdx++; briefT = 0;
  if (briefIdx >= L.brief.length) state = 'play';
}

// Front-view CM figure, drawn with shading. (x, y) = feet. talking animates mouth/arm; wave waves the hand.
function drawHand(x, y, ang, skin) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = skin; ctx.lineCap = 'round';
  ctx.lineWidth = 2.8;
  for (let i = -1.5; i <= 1.5; i++) { ctx.beginPath(); ctx.moveTo(i * 2.6, -4); ctx.lineTo(i * 2.9, -12.5 + Math.abs(i) * 1.6); ctx.stroke(); }
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, 1); ctx.lineTo(-9, -5); ctx.stroke(); // thumb
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, 0, 5.8, 6.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,15,0.35)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, 1, 3.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); // palm crease
  ctx.restore();
}
function drawSleeve(pts) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, c] of [[17, '#b9c2ca'], [14, '#f6f8fa']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(...pts[0]); for (const q of pts.slice(1)) ctx.lineTo(...q); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(150,160,170,0.5)'; ctx.lineWidth = 1; // crease at the elbow
  ctx.beginPath(); ctx.arc(pts[1][0], pts[1][1], 4, 0, Math.PI); ctx.stroke();
}
function drawCM(x, y, s, talking, wave) {
  const now = performance.now() / 1000;
  const SKIN = '#8a5a3b', SKIN_D = '#6b4128', SKIN_L = '#a8714b';
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 1, 44, 7, 0, 0, Math.PI * 2); ctx.fill();
  // feet in leather sandals
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#3e2723'; ctx.beginPath(); ctx.ellipse(sx * 13, -2, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = SKIN; ctx.beginPath(); ctx.ellipse(sx * 13, -5, 8.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx * 13 - 6, -4); ctx.lineTo(sx * 13 + 6, -6.5); ctx.stroke();
  }

  // veshti with folds and gold jari border
  const vg = ctx.createLinearGradient(-31, 0, 31, 0);
  vg.addColorStop(0, '#d5d2c7'); vg.addColorStop(0.25, '#fbfaf5'); vg.addColorStop(0.7, '#f3f1e8'); vg.addColorStop(1, '#cbc8bd');
  ctx.fillStyle = vg;
  ctx.beginPath(); ctx.moveTo(-25, -104); ctx.lineTo(25, -104); ctx.quadraticCurveTo(29, -50, 31, -8);
  ctx.lineTo(-31, -8); ctx.quadraticCurveTo(-29, -50, -25, -104); ctx.fill();
  ctx.strokeStyle = 'rgba(120,115,100,0.3)'; ctx.lineWidth = 1.2;
  for (const fx of [-15, -6, 11, 19]) { ctx.beginPath(); ctx.moveTo(fx * 0.8, -98); ctx.quadraticCurveTo(fx + 3, -55, fx * 1.1, -10); ctx.stroke(); }
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(6, -100); ctx.quadraticCurveTo(10, -55, 4, -9); ctx.stroke();
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-31, -15, 62, 3);
  ctx.fillStyle = '#e3c75e'; ctx.fillRect(-31, -11, 62, 2);

  // shirt (untucked, full sleeves)
  const sg = ctx.createLinearGradient(-36, 0, 36, 0);
  sg.addColorStop(0, '#c9d1d8'); sg.addColorStop(0.3, '#ffffff'); sg.addColorStop(0.75, '#f6f8f9'); sg.addColorStop(1, '#bfc7cf');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-10, -187); ctx.quadraticCurveTo(-30, -185, -36, -172);
  ctx.lineTo(-33, -130); ctx.quadraticCurveTo(-31, -105, -31, -90);
  ctx.quadraticCurveTo(0, -85, 31, -90);
  ctx.quadraticCurveTo(31, -105, 33, -130); ctx.lineTo(36, -172);
  ctx.quadraticCurveTo(30, -185, 10, -187); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(150,160,170,0.6)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(2, -176); ctx.lineTo(2, -88); ctx.stroke();
  ctx.fillStyle = '#aab3ba';
  for (let by = -168; by < -92; by += 14) { ctx.beginPath(); ctx.arc(4.5, by, 1.3, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(150,160,170,0.7)'; ctx.strokeRect(-24, -160, 13, 15); // pocket
  ctx.fillStyle = '#0d47a1'; ctx.fillRect(-20, -164, 2.5, 10); // pen

  // angavastram (shawl) draped over both shoulders
  const shg = ctx.createLinearGradient(0, -186, 0, -90);
  shg.addColorStop(0, '#f4e9cd'); shg.addColorStop(1, '#ded0aa');
  for (const sx of [-1, 1]) {
    ctx.fillStyle = shg;
    ctx.beginPath();
    ctx.moveTo(sx * 12, -187); ctx.quadraticCurveTo(sx * 30, -187, sx * 37.5, -172);
    ctx.lineTo(sx * 35, -150); ctx.quadraticCurveTo(sx * 31, -120, sx * 28, -96);
    ctx.lineTo(sx * 15, -98); ctx.quadraticCurveTo(sx * 16, -140, sx * 12, -187); ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(sx * 13, -181); ctx.quadraticCurveTo(sx * 17, -140, sx * 16.5, -99); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,130,90,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx * 25, -176); ctx.quadraticCurveTo(sx * 25, -130, sx * 22, -98); ctx.stroke();
    ctx.strokeStyle = '#d6c595';
    for (let fx = 16; fx < 28; fx += 2.4) { ctx.beginPath(); ctx.moveTo(sx * fx, -97); ctx.lineTo(sx * fx, -92); ctx.stroke(); }
  }

  // left arm resting down, with gold watch
  drawSleeve([[-35, -168], [-42, -132], [-38, -100]]);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-43, -99, 10, 4);
  drawHand(-38, -88, Math.PI, SKIN);
  // right arm raised: gesturing while talking, waving when asked
  const sw = wave ? Math.sin(now * 5) * 0.35 : talking ? Math.sin(now * 2.5) * 0.15 : 0;
  const ex = 56, ey = -160;
  const wx = ex + Math.sin(0.25 + sw) * 38, wy = ey - Math.cos(0.25 + sw) * 38;
  drawSleeve([[35, -170], [ex, ey], [wx, wy]]);
  drawHand(wx + Math.sin(0.25 + sw) * 8, wy - Math.cos(0.25 + sw) * 8, 0.25 + sw, SKIN);

  // neck and collar
  ctx.fillStyle = SKIN_D;
  ctx.beginPath(); ctx.moveTo(-9, -202); ctx.lineTo(9, -202); ctx.lineTo(10, -184); ctx.quadraticCurveTo(0, -177, -10, -184); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(140,150,160,0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-11, -189); ctx.lineTo(1, -175); ctx.lineTo(-4, -169); ctx.lineTo(-17, -182); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -189); ctx.lineTo(3, -175); ctx.lineTo(7, -169); ctx.lineTo(17, -182); ctx.closePath(); ctx.fill(); ctx.stroke();

  // head
  ctx.fillStyle = SKIN_D;
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 19, -221, 4.5, 8, 0, 0, Math.PI * 2); ctx.fill(); }
  const fg = ctx.createRadialGradient(-5, -228, 3, 0, -220, 27);
  fg.addColorStop(0, SKIN_L); fg.addColorStop(0.65, SKIN); fg.addColorStop(1, SKIN_D);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-18, -238); ctx.quadraticCurveTo(-19.5, -212, -14, -204); ctx.quadraticCurveTo(-8, -196, 0, -195);
  ctx.quadraticCurveTo(8, -196, 14, -204); ctx.quadraticCurveTo(19.5, -212, 18, -238); ctx.quadraticCurveTo(0, -252, -18, -238);
  ctx.fill();
  // jaw shadow
  ctx.fillStyle = 'rgba(70,40,20,0.18)';
  ctx.beginPath(); ctx.moveTo(-14, -206); ctx.quadraticCurveTo(0, -192, 14, -206); ctx.quadraticCurveTo(0, -199, -14, -206); ctx.fill();
  // salt-and-pepper hair with side parting and sideburns
  ctx.fillStyle = '#2a2826';
  ctx.beginPath();
  ctx.moveTo(-19.5, -224); ctx.quadraticCurveTo(-23, -251, -4, -255); ctx.quadraticCurveTo(17, -257, 21, -240);
  ctx.lineTo(19.5, -225); ctx.quadraticCurveTo(18, -238, 10, -243); ctx.quadraticCurveTo(-5, -247, -12, -239);
  ctx.quadraticCurveTo(-17, -234, -19.5, -224); ctx.fill();
  ctx.strokeStyle = 'rgba(205,205,205,0.55)'; ctx.lineWidth = 1;
  for (let i = 0; i < 9; i++) { const hx = -16 + i * 4; ctx.beginPath(); ctx.moveTo(hx, -250 + Math.abs(hx) * 0.15); ctx.quadraticCurveTo(hx + 3, -246, hx + 5, -242); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(15,15,15,0.8)'; ctx.beginPath(); ctx.moveTo(-8, -254); ctx.quadraticCurveTo(-9, -248, -11, -243); ctx.stroke(); // parting
  ctx.fillStyle = '#4a4744'; ctx.fillRect(-20, -228, 3, 9); ctx.fillRect(17, -228, 3, 9);
  // eyebrows
  ctx.strokeStyle = '#1f1a17'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-14, -227); ctx.quadraticCurveTo(-8.5, -230.5, -3, -227.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -227); ctx.quadraticCurveTo(8.5, -230.5, 3, -227.5); ctx.stroke();
  // eyes (blink every few seconds)
  const blink = (now % 4) < 0.12;
  for (const sx of [-1, 1]) {
    const ex2 = sx * 8;
    if (blink) {
      ctx.strokeStyle = '#2b1a10'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex2 - 4, -221); ctx.lineTo(ex2 + 4, -221); ctx.stroke();
    } else {
      ctx.fillStyle = '#efe8df'; ctx.beginPath(); ctx.ellipse(ex2, -221, 4.2, 2.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.arc(ex2 + 0.3, -221, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ex2 + 0.3, -221, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex2 + 1, -221.8, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b1a10'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(ex2, -221, 4.3, 2.4, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70,40,20,0.35)'; ctx.lineWidth = 0.8; // under-eye
    ctx.beginPath(); ctx.arc(ex2, -219, 4, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  }
  // nose
  ctx.strokeStyle = SKIN_D; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-1.5, -224); ctx.quadraticCurveTo(-3.5, -214, -4.5, -211.5); ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,190,0.25)'; ctx.beginPath(); ctx.ellipse(0.5, -213, 2, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a2a18';
  ctx.beginPath(); ctx.ellipse(-3, -210, 1.6, 0.9, 0.3, 0, Math.PI * 2); ctx.ellipse(3, -210, 1.6, 0.9, -0.3, 0, Math.PI * 2); ctx.fill();
  // smile lines
  ctx.strokeStyle = 'rgba(70,40,20,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-6, -211); ctx.quadraticCurveTo(-10, -205, -8, -199); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -211); ctx.quadraticCurveTo(10, -205, 8, -199); ctx.stroke();
  // moustache (dark with grey)
  ctx.fillStyle = '#2a2523';
  ctx.beginPath(); ctx.moveTo(-11, -205); ctx.quadraticCurveTo(-6, -209.5, 0, -207.5); ctx.quadraticCurveTo(6, -209.5, 11, -205);
  ctx.quadraticCurveTo(6, -203, 0, -204.5); ctx.quadraticCurveTo(-6, -203, -11, -205); ctx.fill();
  ctx.strokeStyle = 'rgba(190,190,190,0.45)'; ctx.lineWidth = 0.7;
  for (const mx of [-7, -3, 3, 7]) { ctx.beginPath(); ctx.moveTo(mx, -207.5); ctx.lineTo(mx + Math.sign(mx) * 1.5, -204.5); ctx.stroke(); }
  // mouth
  const open = talking ? Math.abs(Math.sin(now * 11)) * 2.6 : 0;
  ctx.fillStyle = '#5a2e22';
  ctx.beginPath(); ctx.ellipse(0, -200.5, 5.2, 1 + open, 0, 0, Math.PI * 2); ctx.fill();
  if (open > 1) { ctx.fillStyle = '#f2ece4'; ctx.fillRect(-3, -201.5 - open * 0.6, 6, 1.4); }
  ctx.restore();
}

function drawBriefing() {
  const now = performance.now() / 1000;
  if (cmPhotoOk) { drawPressMeetPhoto(now); return; }
  // press-room curtain backdrop
  ctx.fillStyle = '#122b4a'; ctx.fillRect(0, 0, VW, VH);
  for (let x = 0; x < VW; x += 46) {
    const g = ctx.createLinearGradient(x, 0, x + 46, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, 46, VH);
  }
  ctx.fillStyle = '#0b1d33'; ctx.fillRect(0, 0, VW, 26);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(0, 26, VW, 3);
  // stage spotlight
  const baseY = VH * 0.74;
  const sp = ctx.createRadialGradient(VW / 2, baseY - 140, 20, VW / 2, baseY - 140, Math.min(VW, VH) * 0.55);
  sp.addColorStop(0, 'rgba(255,240,210,0.28)'); sp.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.fillStyle = sp; ctx.fillRect(0, 0, VW, VH);
  // stage floor
  ctx.fillStyle = '#2a1d15'; ctx.fillRect(0, baseY, VW, VH - baseY);
  // banner
  const bw = Math.min(660, VW - 40);
  ctx.fillStyle = '#1b3a5c'; ctx.fillRect(VW / 2 - bw / 2, 40, bw, 70);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.strokeRect(VW / 2 - bw / 2, 40, bw, 70);
  centerText('CHIEF MINISTER\'S PRESS MEET', 72, VW < 700 ? 19 : 24, '#f5e6a8');
  centerText('முதல்வர் செய்தியாளர் சந்திப்பு', 100, 18, '#f5e6a8');
  centerText(`LEVEL ${levelIdx + 1}: ${L.name}  —  ${L.ta}`, 140, 17, '#ffcc80');

  const typing = briefT < named(L.brief[briefIdx][0]).length / 40;
  const s = clamp((baseY - 165) / 258, 0.7, 1.5);
  if (cmPhotoOk) drawCMPhotoFrame(baseY, now);
  else drawCM(VW / 2, baseY, s, typing, false);

  // wooden podium (photo mode shows the live frame instead)
  const pw = 150 * s, ph = 118 * s, px = VW / 2 - pw / 2, py = baseY - ph;
  const wg = ctx.createLinearGradient(px, 0, px + pw, 0);
  wg.addColorStop(0, '#3e2418'); wg.addColorStop(0.5, '#6b4430'); wg.addColorStop(1, '#3a2116');
  if (!cmPhotoOk) {
  ctx.fillStyle = wg; ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = '#7a5038'; ctx.fillRect(px - 8 * s, py - 10 * s, pw + 16 * s, 12 * s);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(px + 10 * s, py + 14 * s, pw - 20 * s, ph - 26 * s);
  ctx.fillStyle = '#d4af37'; ctx.font = `bold ${Math.round(12 * s)}px ${FONT}`;
  const tf = 'TIGER TASK FORCE';
  ctx.fillText(tf, VW / 2 - ctx.measureText(tf).width / 2, py + ph * 0.55);
  // microphone cluster on goosenecks
  const mics = [['#c62828', 'TV'], ['#1565c0', 'NEWS'], ['#2e7d32', 'LIVE'], ['#f9a825', '24x7'], ['#6a1b9a', 'FM']];
  mics.forEach(([c, label], i) => {
    const bx = VW / 2 + (i - 2) * 16 * s, by = py - 10 * s;
    const hx = VW / 2 + (i - 2) * 11 * s, hy = py - (34 + Math.abs(i - 2) * 3) * s;
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 2.5 * s;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx, hy + 20 * s, hx, hy + 8 * s); ctx.stroke();
    ctx.fillStyle = c; ctx.fillRect(hx - 9 * s, hy + 6 * s, 18 * s, 11 * s); // channel flag
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(6, Math.round(6.5 * s))}px ${FONT}`;
    ctx.fillText(label, hx - ctx.measureText(label).width / 2, hy + 14 * s);
    const mg = ctx.createRadialGradient(hx - 2 * s, hy - 2 * s, 1, hx, hy, 7 * s);
    mg.addColorStop(0, '#555'); mg.addColorStop(1, '#0d0d0d');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(hx, hy, 5.5 * s, 7.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  });
  }
  // press photographers in silhouette, with camera flashes
  const boxY = VH - 150;
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, k = i % 3;
    const cx = VW / 2 + side * (pw / 2 + 60 + k * Math.max(70, VW * 0.09)), cy = boxY + 10 - (k % 2) * 14;
    ctx.fillStyle = '#05080f';
    ctx.beginPath(); ctx.ellipse(cx, cy, 34, 26, 0, Math.PI, Math.PI * 2); ctx.fill(); // shoulders
    ctx.beginPath(); ctx.arc(cx, cy - 34, 15, 0, Math.PI * 2); ctx.fill(); // head
    ctx.fillRect(cx - 13 * side - 10, cy - 50, 22, 15); // camera body
    ctx.fillRect(cx - 13 * side - 4, cy - 56, 8, 6);
    const ph2 = (now * 1.1 + i * 0.29) % 1.7;
    if (ph2 < 0.07) {
      const g = ctx.createRadialGradient(cx - 13 * side, cy - 52, 0, cx - 13 * side, cy - 52, 140);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - 160, cy - 200, 320, 320);
    }
  }
  // subtitle box (fits the window)
  const boxW = Math.min(960, VW - 30), boxX = VW / 2 - boxW / 2;
  // name caption (lower third) above the subtitle box
  ctx.fillStyle = 'rgba(183,28,28,0.95)'; ctx.fillRect(boxX, boxY - 62, Math.min(380, boxW), 54);
  ctx.fillStyle = '#fff'; ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`Hon. Chief Minister ${CM_NAME}`, boxX + 12, boxY - 39);
  ctx.font = `14px ${FONT}`; ctx.fillText(`மாண்புமிகு முதல்வர் ${CM_NAME_TA}`, boxX + 12, boxY - 18);
  const en = named(L.brief[briefIdx][0]), ta = L.brief[briefIdx][1];
  const n = Math.floor(briefT * 40);
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(boxX, boxY, boxW, 120);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2; ctx.strokeRect(boxX, boxY, boxW, 120);
  const fit = (text, size, bold) => {
    for (; size > 10; size--) { ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; if (ctx.measureText(text).width < boxW - 36) break; }
  };
  ctx.fillStyle = '#fff'; fit(en, 20, true);
  ctx.fillText(en.slice(0, n), boxX + 18, boxY + 36);
  if (!typing) { ctx.fillStyle = '#ffe0b2'; fit(ta, 17, false); ctx.fillText(ta, boxX + 18, boxY + 70); }
  ctx.fillStyle = '#ffe082'; ctx.font = `13px ${FONT}`;
  ctx.fillText(`${briefIdx + 1}/${L.brief.length}   ${touchMode ? 'Tap — next' : 'ENTER / click — next     ESC — skip'}`, boxX + 18, boxY + 104);
  if (touchMode) rectButton(MENU_BTNS.skip(), 'SKIP');
}

// Live TV-news style press meet built around the CM photo.
const PRESS_MICS = [['#c62828', 'VETRI', 'வெற்றி'], ['#1565c0', 'TN LIVE'], ['#f9a825', '24x7'], ['#2e7d32', 'TV ONE'], ['#6a1b9a', 'FM'], ['#00838f', 'NEWS 7']];
let pmFlashPrev = [];
function outlinedText(text, x, y, size, color, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function fitFont(text, size, maxW, bold) {
  for (; size > 10; size--) { ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`; if (ctx.measureText(text).width <= maxW) break; }
  return size;
}
function drawPressMeetPhoto(now) {
  const img = cmPhoto, k = VH / 720;
  // blurred, darkened fill behind the main shot
  ctx.save(); ctx.filter = 'blur(20px) brightness(0.45)'; drawCover(img, -60, -60, VW + 120, VH + 120); ctx.restore();
  // main shot: full height, slow camera push-in
  const zoom = 1.05 + Math.sin(now * 0.2) * 0.04;
  const h = VH * zoom, w = h * img.width / img.height;
  const x = VW / 2 - w / 2, y = (VH - h) * 0.35;
  ctx.drawImage(img, x, y, w, h);
  // soften the photo's side edges into the blurred fill
  for (const [ex, dir] of [[x, 1], [x + w, -1]]) {
    const g = ctx.createLinearGradient(ex, 0, ex + dir * 90, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(ex, ex + dir * 90), 0, 90, VH);
  }
  // vignette
  const vg = ctx.createRadialGradient(VW / 2, VH * 0.45, VH * 0.35, VW / 2, VH * 0.45, Math.max(VW, VH) * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);

  // microphone cluster on the desk in front of the CM
  PRESS_MICS.forEach(([c, label, ta], i) => {
    const off = (i - (PRESS_MICS.length - 1) / 2);
    const hx = VW / 2 + off * 64 * k, hy = VH * 0.56 + Math.abs(off) * 12 * k;
    const bx = VW / 2 + off * 90 * k, by = VH + 10;
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5 * k;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx, hy + 80 * k, hx, hy + 28 * k); ctx.stroke();
    // channel flag (cube)
    const fw = 58 * k, fh = 30 * k;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(hx - fw / 2 + 4, hy + 18 * k + 4, fw, fh);
    ctx.fillStyle = c; ctx.fillRect(hx - fw / 2, hy + 18 * k, fw, fh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(hx - fw / 2, hy + 18 * k, fw, fh * 0.4);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(11 * k)}px ${FONT}`;
    if (ta) {
      ctx.fillText(label, hx - ctx.measureText(label).width / 2, hy + 18 * k + fh * 0.42);
      ctx.fillStyle = '#ffd600'; ctx.font = `bold ${Math.round(9 * k)}px ${FONT}`;
      ctx.fillText(ta, hx - ctx.measureText(ta).width / 2, hy + 18 * k + fh * 0.85);
    } else ctx.fillText(label, hx - ctx.measureText(label).width / 2, hy + 18 * k + fh * 0.65);
    // mic head with grille
    const mg = ctx.createRadialGradient(hx - 5 * k, hy - 6 * k, 1, hx, hy, 20 * k);
    mg.addColorStop(0, '#6a6a6a'); mg.addColorStop(0.5, '#222'); mg.addColorStop(1, '#050505');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(hx, hy, 13 * k, 18 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
    for (let gy = -12; gy <= 12; gy += 5) { ctx.beginPath(); ctx.moveTo(hx - 11 * k, hy + gy * k); ctx.lineTo(hx + 11 * k, hy + gy * k); ctx.stroke(); }
  });

  // photographers in the foreground, with camera flashes
  const spots = [0.06, 0.2, 0.8, 0.94];
  let flash = 0;
  spots.forEach((fx, i) => {
    const cx = VW * fx, cy = VH - 40 * k, side = fx < 0.5 ? 1 : -1;
    ctx.save(); ctx.filter = 'blur(2px)'; ctx.fillStyle = '#04060a';
    ctx.beginPath(); ctx.ellipse(cx, cy + 40 * k, 95 * k, 75 * k, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - 60 * k, 38 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx + side * 20 * k - 32 * k, cy - 105 * k, 64 * k, 40 * k); // camera
    ctx.beginPath(); ctx.arc(cx + side * 30 * k, cy - 85 * k, 16 * k, 0, Math.PI * 2); ctx.fill(); // lens
    ctx.restore();
    const ph = (now * 0.9 + i * 0.37) % 1.9;
    if (pmFlashPrev[i] !== undefined && ph < pmFlashPrev[i]) sfx.shutter();
    pmFlashPrev[i] = ph;
    if (ph < 0.08) {
      flash = Math.max(flash, 1 - ph / 0.08);
      const g = ctx.createRadialGradient(cx + side * 20 * k, cy - 105 * k, 0, cx + side * 20 * k, cy - 105 * k, 260 * k);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - 300 * k, cy - 400 * k, 600 * k, 600 * k);
    }
  });
  if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.18})`; ctx.fillRect(0, 0, VW, VH); }

  // broadcast graphics: LIVE badge, location, clock, channel logo, level
  ctx.fillStyle = '#d50000'; ctx.fillRect(24, 24, 92, 34);
  ctx.fillStyle = Math.floor(now * 1.5) % 2 ? '#fff' : '#ffcdd2'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('● LIVE', 34, 40);
  ctx.font = `bold 12px ${FONT}`; ctx.fillText('நேரலை', 48, 54);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(116, 24, 230, 34);
  const d = new Date(), clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`; ctx.fillText(`CHENNAI  |  PRESS MEET  ${clock}`, 126, 47);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(24, 64, 322, 28);
  ctx.fillStyle = '#ffcc80'; ctx.font = `bold 14px ${FONT}`; ctx.fillText(`LEVEL ${levelIdx + 1}: ${L.name}`, 34, 83);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `bold 22px ${FONT}`;
  const bug = 'VETRI NEWS'; ctx.fillText(bug, VW - 40 - ctx.measureText(bug).width, 50);
  ctx.fillStyle = '#d50000'; ctx.fillRect(VW - 40 - ctx.measureText(bug).width, 56, ctx.measureText(bug).width, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('வெற்றி நியூஸ்', VW - 40 - ctx.measureText('வெற்றி நியூஸ்').width, 80);

  // subtitles (typed out), then Tamil, on a soft dark band
  const band = ctx.createLinearGradient(0, VH - 215, 0, VH - 118);
  band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(0.35, 'rgba(0,0,0,0.6)'); band.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = band; ctx.fillRect(0, VH - 215, VW, 97);
  const en = named(L.brief[briefIdx][0]), ta = L.brief[briefIdx][1];
  const typing = briefT < en.length / 40;
  const shown = en.slice(0, Math.floor(briefT * 40));
  const fsEn = fitFont(en, 26, VW - 80, true);
  ctx.font = `bold ${fsEn}px ${FONT}`;
  outlinedText(shown, VW / 2 - ctx.measureText(en).width / 2, VH - 168, fsEn, '#fff');
  if (!typing) {
    const fsTa = fitFont(ta, 21, VW - 80, false);
    ctx.font = `${fsTa}px ${FONT}`;
    outlinedText(ta, VW / 2 - ctx.measureText(ta).width / 2, VH - 134, fsTa, '#ffe082', false);
  }
  // name strap
  const sw = Math.min(700, VW - 48), sy = VH - 116;
  ctx.fillStyle = '#7f0000'; ctx.fillRect(24, sy, 10, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fillRect(34, sy, sw - 10, 46);
  ctx.fillStyle = '#1a1a1a'; ctx.font = `bold ${fitFont(`Hon. Chief Minister ${CM_NAME}`, 19, sw * 0.55, true)}px ${FONT}`;
  ctx.fillText(`Hon. Chief Minister ${CM_NAME}`, 46, sy + 29);
  ctx.fillStyle = '#7f0000'; ctx.font = `${fitFont(`மாண்புமிகு முதல்வர் ${CM_NAME_TA}`, 15, sw * 0.4, false)}px ${FONT}`;
  ctx.fillText(`மாண்புமிகு முதல்வர் ${CM_NAME_TA}`, 34 + sw * 0.58, sy + 29);
  // breaking news bar
  const by2 = VH - 64;
  ctx.fillStyle = '#d50000'; ctx.fillRect(0, by2, 190, 54);
  ctx.fillStyle = '#fff'; ctx.font = `bold 16px ${FONT}`; ctx.fillText('BREAKING NEWS', 22, by2 + 23);
  ctx.fillStyle = '#ffd600'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('முக்கியச் செய்தி', 22, by2 + 45);
  ctx.fillStyle = '#ffd600'; ctx.fillRect(190, by2, VW - 190, 54);
  const [nEn, nTa] = L.news[0];
  ctx.fillStyle = '#111'; ctx.font = `bold ${fitFont(nEn, 18, VW - 230, true)}px ${FONT}`; ctx.fillText(nEn, 206, by2 + 23);
  ctx.font = `${fitFont(nTa, 15, VW - 230, false)}px ${FONT}`; ctx.fillText(nTa, 206, by2 + 45);
  // progress + controls
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(VW - 330, sy + 8, 306, 30);
  ctx.fillStyle = '#ffe082'; ctx.font = `13px ${FONT}`;
  ctx.fillText(`${briefIdx + 1}/${L.brief.length}   ${touchMode ? 'Tap — next' : 'ENTER / click — next   ESC — skip'}`, VW - 320, sy + 28);
  if (touchMode) rectButton(MENU_BTNS.skip(), 'SKIP');
}

function drawCMPhotoFrame(baseY, now) {
  const top = 160, bottom = VH - 220;
  const h = Math.max(120, bottom - top), w = Math.min(h * 1.15, VW - 60);
  const x = VW / 2 - w / 2, y = top;
  ctx.fillStyle = '#000'; ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  drawCover(cmPhoto, x, y, w, h, 1 + Math.sin(now * 0.3) * 0.02); // slow broadcast-style zoom
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.strokeRect(x - 8, y - 8, w + 16, h + 16);
  // LIVE badge
  ctx.fillStyle = '#d50000'; ctx.fillRect(x + 12, y + 12, 130, 26);
  ctx.fillStyle = '#fff'; ctx.font = `bold 15px ${FONT}`; ctx.fillText('● LIVE  நேரலை', x + 18, y + 31);
}

// Lose screen: tilted case photo of T37 with a red stamp that depends on what went wrong.
function drawLoseCard(x, y) {
  const harmed = /Overdose|vehicle|train/.test(endReason);
  const p = photo(harmed ? 'sleeping' : 'snarl'); if (!p) return;
  const w = 210, ph = 170, h = ph + 62;
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.06);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-w / 2 + 6, -h / 2 + 8, w, h); // shadow
  ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-w / 2, -h / 2, w, h); // polaroid frame
  ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 + 10, -h / 2 + 10, w - 20, ph - 10); ctx.clip();
  drawCover(p, -w / 2 + 10, -h / 2 + 10, w - 20, ph - 10, 1.15);
  ctx.fillStyle = 'rgba(80,0,0,0.18)'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.restore();
  ctx.fillStyle = '#222'; ctx.font = `bold 16px ${FONT}`;
  const l1 = 'T37 "VEERAN"'; ctx.fillText(l1, -ctx.measureText(l1).width / 2, h / 2 - 30);
  ctx.fillStyle = '#666'; ctx.font = `12px ${FONT}`;
  const l2 = harmed ? 'Rushed to the vet hospital' : 'Last seen: ' + L.name; ctx.fillText(l2, -ctx.measureText(l2).width / 2, h / 2 - 12);
  ctx.rotate(-0.28); // rubber stamp across the photo
  const st = harmed ? 'CRITICAL' : 'STILL ON THE LOOSE';
  ctx.font = `900 ${harmed ? 30 : 20}px ${FONT}`; const sw = ctx.measureText(st).width + 24;
  ctx.fillStyle = 'rgba(255,248,240,0.82)'; ctx.fillRect(-sw / 2, -40, sw, 44);
  ctx.strokeStyle = '#c62828'; ctx.lineWidth = 4; ctx.strokeRect(-sw / 2, -40, sw, 44);
  ctx.fillStyle = '#c62828'; ctx.fillText(st, -sw / 2 + 12, harmed ? -7 : -11);
  ctx.restore();
}
// Big medal with Veeran's real face inside a gold / silver / bronze rim, hanging from a ribbon.
function drawPhotoMedal(x, y, r, stars) {
  const p = photo('water'); if (!p) return;
  const col = stars === 3 ? ['#fff3b0', '#ffd54f', '#a87b05'] : stars === 2 ? ['#ffffff', '#d6d6d6', '#808080'] : ['#f3c39a', '#d7894a', '#7a4419'];
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(performance.now() / 700) * 0.04); // gentle swing
  ctx.fillStyle = '#c62828'; // ribbon straps
  ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 2.1); ctx.lineTo(-r * 0.35, -r * 2.1); ctx.lineTo(r * 0.15, -r * 0.8); ctx.lineTo(-r * 0.35, -r * 0.8); ctx.fill();
  ctx.fillStyle = '#1565c0';
  ctx.beginPath(); ctx.moveTo(r * 0.95, -r * 2.1); ctx.lineTo(r * 0.35, -r * 2.1); ctx.lineTo(-r * 0.15, -r * 0.8); ctx.lineTo(r * 0.35, -r * 0.8); ctx.fill();
  ctx.fillStyle = col[1]; ctx.fillRect(-r * 0.22, -r * 1.06, r * 0.44, r * 0.2); // clasp
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.arc(4, 6, r, 0, Math.PI * 2); ctx.fill(); // shadow
  const rim = ctx.createLinearGradient(-r, -r, r, r);
  rim.addColorStop(0, col[0]); rim.addColorStop(0.5, col[1]); rim.addColorStop(1, col[2]);
  ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 24; i++) { // milled edge
    const a = i / 24 * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r - 1), Math.sin(a) * (r - 1)); ctx.lineTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6)); ctx.stroke();
  }
  const ir = r - 11; // photo of Veeran's face, cropped from the water photo
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.clip();
  const rs = p.height * 0.23, fx = p.width * 0.575, fy = p.height * 0.52;
  ctx.drawImage(p, fx - rs, fy - rs, rs * 2, rs * 2, -ir, -ir, ir * 2, ir * 2);
  const shine = ctx.createLinearGradient(-ir, -ir, ir, ir);
  shine.addColorStop(0, 'rgba(255,255,255,0.35)'); shine.addColorStop(0.45, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = shine; ctx.fillRect(-ir, -ir, ir * 2, ir * 2);
  ctx.restore();
  ctx.strokeStyle = col[2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, ir, 0, Math.PI * 2); ctx.stroke();
  // name banner across the bottom of the medal
  ctx.fillStyle = col[1]; ctx.fillRect(-r * 0.78, r * 0.62, r * 1.56, r * 0.34);
  ctx.strokeStyle = col[2]; ctx.lineWidth = 1.5; ctx.strokeRect(-r * 0.78, r * 0.62, r * 1.56, r * 0.34);
  ctx.fillStyle = '#2b1a00'; ctx.font = `bold ${Math.round(r * 0.22)}px ${FONT}`;
  const nm = 'T37 VEERAN'; ctx.fillText(nm, -ctx.measureText(nm).width / 2, r * 0.86);
  ctx.restore();
}
// Front view of the forest officer in dress uniform, saluting, with the medal. (x, y) = feet.
function drawOfficerFront(x, y, s, medal) {
  const skin = '#9a6438', skinD = '#7a4a26', khaki = '#7d7a45', khakiD = '#5c5a30', khakiL = '#9c9862';
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 2, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
  // boots
  ctx.fillStyle = '#141210';
  ctx.beginPath(); ctx.roundRect(-24, -14, 20, 14, [4, 4, 2, 2]); ctx.roundRect(4, -14, 20, 14, [4, 4, 2, 2]); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-20, -12, 8, 3); ctx.fillRect(8, -12, 8, 3); // polish shine
  // trousers with shading and creases
  const tg = ctx.createLinearGradient(-24, 0, 24, 0);
  tg.addColorStop(0, khakiD); tg.addColorStop(0.35, khaki); tg.addColorStop(0.65, khaki); tg.addColorStop(1, khakiD);
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-25, -104); ctx.lineTo(25, -104); ctx.lineTo(23, -13); ctx.lineTo(4, -13); ctx.lineTo(1, -78); ctx.lineTo(-1, -78); ctx.lineTo(-4, -13); ctx.lineTo(-23, -13); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-13, -96); ctx.lineTo(-13, -16); ctx.moveTo(13, -96); ctx.lineTo(13, -16); ctx.stroke();
  // shirt (tucked in), tapering from the shoulders to the waist
  const sg = ctx.createLinearGradient(-36, 0, 36, 0);
  sg.addColorStop(0, khakiD); sg.addColorStop(0.3, khakiL); sg.addColorStop(0.7, khaki); sg.addColorStop(1, khakiD);
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.moveTo(-36, -172); ctx.quadraticCurveTo(-40, -150, -28, -102); ctx.lineTo(28, -102); ctx.quadraticCurveTo(40, -150, 36, -172);
  ctx.quadraticCurveTo(0, -184, -36, -172); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -170); ctx.lineTo(0, -104); ctx.stroke(); // placket
  ctx.fillStyle = '#4a4628'; for (let by = -160; by > -106; by -= 14) { ctx.beginPath(); ctx.arc(1.5, by, 1.6, 0, Math.PI * 2); ctx.fill(); } // buttons
  for (const sx of [-1, 1]) { // chest pockets with flaps
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(sx * 22 - 9, -152, 18, 20);
    ctx.fillStyle = khakiD; ctx.beginPath(); ctx.moveTo(sx * 22 - 10, -154); ctx.lineTo(sx * 22 + 10, -154); ctx.lineTo(sx * 22 + 10, -147); ctx.lineTo(sx * 22, -144); ctx.lineTo(sx * 22 - 10, -147); ctx.fill();
  }
  ctx.fillStyle = '#111'; ctx.fillRect(13, -140, 20, 6); // name plate
  ctx.fillStyle = '#e0e0e0'; ctx.font = 'bold 5px sans-serif'; ctx.fillText((officerName || 'OFFICER').toUpperCase().slice(0, 8), 14.5, -135.5);
  // belt with brass buckle
  ctx.fillStyle = '#3b2412'; ctx.fillRect(-28, -108, 56, 8);
  ctx.fillStyle = '#c9a227'; ctx.fillRect(-6, -109, 12, 10); ctx.fillStyle = '#8a6d12'; ctx.fillRect(-3, -106, 6, 4);
  // epaulettes with stars
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#2f3d1a'; ctx.beginPath(); ctx.roundRect(sx * 30 - 9, -178, 18, 8, 3); ctx.fill();
    ctx.fillStyle = '#e8c547'; ctx.font = 'bold 7px sans-serif'; ctx.fillText('★', sx * 30 - 3.5, -171.5);
  }
  // left arm (viewer's right) straight down
  ctx.lineCap = 'round'; ctx.strokeStyle = khaki; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(36, -168); ctx.quadraticCurveTo(44, -135, 40, -100); ctx.stroke();
  ctx.strokeStyle = khakiD; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(41, -106); ctx.lineTo(40, -101); ctx.stroke(); // cuff
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(40, -92, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
  // right arm (viewer's left) raised in a salute, hand at the cap brim
  ctx.strokeStyle = khaki; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.moveTo(-36, -168); ctx.lineTo(-60, -186); ctx.stroke(); // upper arm out to the side
  ctx.strokeStyle = khakiL; ctx.beginPath(); ctx.moveTo(-60, -186); ctx.lineTo(-30, -222); ctx.stroke(); // forearm up to the brow
  ctx.lineCap = 'butt';
  ctx.fillStyle = skin; ctx.save(); ctx.translate(-22, -228); ctx.rotate(-0.5);
  ctx.beginPath(); ctx.roundRect(-10, -4, 20, 8, 3); ctx.fill(); ctx.restore(); // flat hand, fingers to the brim
  // neck and collar
  ctx.fillStyle = skinD; ctx.fillRect(-7, -190, 14, 16);
  ctx.fillStyle = khakiL; ctx.beginPath(); ctx.moveTo(-14, -180); ctx.lineTo(0, -166); ctx.lineTo(-4, -182); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -180); ctx.lineTo(0, -166); ctx.lineTo(4, -182); ctx.fill();
  // ribbon and medal hanging at the chest
  ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.moveTo(-7, -178); ctx.lineTo(7, -178); ctx.lineTo(4, -142); ctx.lineTo(-4, -142); ctx.fill();
  ctx.fillStyle = '#1565c0'; ctx.fillRect(-1.5, -178, 3, 36);
  ctx.fillStyle = medal[1]; ctx.strokeStyle = medal[2]; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -130, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = medal[2]; ctx.font = `bold 14px ${FONT}`; ctx.fillText('★', -6, -125);
  // head: ears, face shading, hair at the sides
  ctx.fillStyle = skinD; ctx.beginPath(); ctx.ellipse(-17, -206, 4, 7, 0, 0, Math.PI * 2); ctx.ellipse(17, -206, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
  const fg = ctx.createRadialGradient(-5, -212, 4, 0, -205, 22);
  fg.addColorStop(0, '#b07a4a'); fg.addColorStop(1, skinD);
  ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(0, -205, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b1410'; ctx.fillRect(-16, -218, 4, 10); ctx.fillRect(12, -218, 4, 10); // sideburns
  // eyes, brows, nose, moustache, mouth
  for (const ex of [-6.5, 6.5]) {
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(ex, -208, 3.6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(ex, -208, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(ex + 0.4, -209.2, 0.9, 0.9);
    ctx.strokeStyle = '#1b1410'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(ex - 4, -213); ctx.quadraticCurveTo(ex, -215, ex + 4, -213); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(80,40,15,0.6)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-1, -206); ctx.quadraticCurveTo(-3, -199, 0, -198); ctx.quadraticCurveTo(3, -198, 2.5, -199.5); ctx.stroke();
  ctx.fillStyle = '#1b1410'; ctx.beginPath(); ctx.moveTo(-9, -193); ctx.quadraticCurveTo(0, -198, 9, -193); ctx.quadraticCurveTo(0, -195, -9, -193); ctx.fill(); // moustache
  ctx.strokeStyle = '#6e2e1a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, -190); ctx.quadraticCurveTo(0, -187, 5, -190); ctx.stroke(); // proud smile
  // peaked forest cap: crown, green band, gold badge, dark visor
  const cg = ctx.createLinearGradient(0, -240, 0, -220);
  cg.addColorStop(0, khakiL); cg.addColorStop(1, khaki);
  ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(0, -229, 22, 10, 0, Math.PI, Math.PI * 2); ctx.lineTo(18, -222); ctx.lineTo(-18, -222); ctx.fill();
  ctx.fillStyle = '#2f3d1a'; ctx.fillRect(-18, -226, 36, 5);
  ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(0, -230, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d12'; ctx.beginPath(); ctx.arc(0, -230, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e1a14'; ctx.beginPath(); ctx.ellipse(0, -221, 19, 4, 0, 0, Math.PI); ctx.fill(); // visor
  ctx.restore();
}
function drawMedalCeremony(stars) {
  const medal = stars === 3 ? ['GOLD', '#ffd54f', '#b8860b'] : stars === 2 ? ['SILVER', '#e0e0e0', '#9e9e9e'] : ['BRONZE', '#d7894a', '#8d5524'];
  const cx = VW / 2;
  const baseY = VH / 2 + 160;
  if (cmPhotoOk) {
    const pw = 190, ph = 170;
    ctx.fillStyle = '#000'; ctx.fillRect(cx - 420 - pw / 2 - 5, baseY - ph - 5, pw + 10, ph + 10);
    drawCover(cmPhoto, cx - 420 - pw / 2, baseY - ph, pw, ph);
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 3; ctx.strokeRect(cx - 420 - pw / 2 - 5, baseY - ph - 5, pw + 10, ph + 10);
  } else drawCM(cx - 420, baseY, 0.9, false, true);
  drawOfficerFront(cx + 420, baseY, 0.9, medal); // officer receiving the medal, saluting
  ctx.fillStyle = medal[1]; ctx.font = `bold 16px ${FONT}`;
  const lbl = `${medal[0]} MEDAL`;
  ctx.fillText(lbl, cx + 420 - ctx.measureText(lbl).width / 2, baseY + 26);
  if (officerName) { ctx.fillStyle = '#ddd'; ctx.font = `13px ${FONT}`; const on = `Officer ${officerName}`; ctx.fillText(on, cx + 420 - ctx.measureText(on).width / 2, baseY + 44); }
  // CM speech bubble
  const bx = cx - 420, by = baseY - 300;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(bx - 150, by - 30, 330, 70);
  ctx.beginPath(); ctx.moveTo(bx - 10, by + 40); ctx.lineTo(bx + 10, by + 40); ctx.lineTo(bx, by + 58); ctx.fill();
  ctx.fillStyle = '#1b3a5c'; ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(officerName ? `Well done, Officer ${officerName}!` : 'Well done, officer!', bx - 138, by - 6);
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Tamil Nadu is proud of you.', bx - 138, by + 12);
  ctx.fillText('சபாஷ்! தமிழ்நாடு பெருமை கொள்கிறது!', bx - 138, by + 32);
  ctx.fillStyle = '#ccc'; ctx.font = `12px ${FONT}`;
  const cap = `Hon. CM ${CM_NAME}`;
  ctx.fillText(cap, bx - ctx.measureText(cap).width / 2, baseY + 26);
}

// ---------- touch controls (mobile) ----------
let touchMode = false, lastAimT = -99, fsEntered = false;
// Fullscreen needs a user gesture, and touchstart does not count as one in
// Chrome, so it is requested from pointerup/keydown. On phones it is asked for
// again after every exit; on desktop it stops once fullscreen has been entered.
const isMobile = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const onFsChange = () => { if (fsEl()) fsEntered = true; };
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);
// iPhone Safari has no fullscreen API for pages: the only way is to open the
// game from the home screen, so the title screen tells the player how.
const isStandalone = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const el0 = document.documentElement;
const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
const needsHomeScreen = isMobile && !isStandalone && (isIPhone || !(el0.requestFullscreen || el0.webkitRequestFullscreen));
function goFullscreen() {
  const el = document.documentElement;
  if (fsEl()) return;
  if (!isMobile && fsEntered) return;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    const lock = () => screen.orientation?.lock?.('landscape').catch(() => {});
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  } catch (e) {}
}
addEventListener('pointerup', goFullscreen);
addEventListener('keydown', goFullscreen);
const JOY_R = 46;
const joy = { id: null, cx: 0, cy: 0, x: 0, y: 0 };
const touchRoles = new Map();

function touchButtons() {
  const r = 23 * SCALE;
  const bx = VW - r * 1.6 - 16 * SCALE, by = VH - 56 - r * 1.6 - 14 * SCALE;
  const sr = 17 * SCALE;
  return [
    { id: 'fire', label: 'FIRE', sub: `${dartsLeft} darts`, x: bx, y: by, r: r * 1.4, color: '#c62828' },
    { id: 'act', label: 'ACT', sub: 'evac/catch', x: bx - r * 2.9, y: by + r * 0.35, r, color: '#2e7d32' },
    { id: 'bar', label: 'BAR', sub: `${barricades.length}/${MAX_BARRICADES}`, x: bx - r * 0.3, y: by - r * 2.75, r, color: '#1565c0' },
    { id: 'drone', label: 'DRONE', sub: droneCd > 0 ? `${Math.ceil(droneCd)}s` : 'ready', x: bx - r * 2.75, y: by - r * 1.95, r, color: '#6a1b9a' },
    { id: 'dose', label: DOSES[dose].name, sub: 'dose', x: bx - r * 5.4, y: by + r * 0.35, r, color: '#ef6c00' },
    { id: 'help', label: '?', x: VW - 300 - sr, y: 12 + sr, r: sr, color: '#455a64' },
    { id: 'snd', label: muted ? 'OFF' : musicOn ? 'SND' : 'SFX', x: VW - 300 - sr * 3.5, y: 12 + sr, r: sr, color: '#455a64' },
    { id: 'pause', label: 'II', x: VW - 300 - sr * 6, y: 12 + sr, r: sr, color: '#455a64' },
    { id: 'gear', label: GEAR[gearSel].name, sub: `x${gear[GEAR[gearSel].id]}`, x: bx - r * 5.5, y: by - r * 1.95, r, color: '#00695c' },
    { id: 'cycle', label: '⇄', x: bx - r * 5.5, y: by - r * 3.75, r: sr, color: '#00695c' },
  ];
}
const MENU_BTNS = {
  howto: () => ({ x: VW - 220, y: 20, w: 200, h: 46 }),
  skip: () => ({ x: VW - 140, y: 20, w: 120, h: 46 }),
  menu: () => ({ x: 20, y: 20, w: 120, h: 46 }),
};
const inBox = (x, y, b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
function rectButton(b, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#ffe082'; ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(label, b.x + b.w / 2 - ctx.measureText(label).width / 2, b.y + b.h / 2 + 6);
}
function aimAhead(d) {
  mouse.x = player.x - cam.x + Math.cos(player.face) * d;
  mouse.y = player.y - cam.y + Math.sin(player.face) * d;
}
function pressButton(id) {
  if (id === 'fire') { if (time - lastAimT > 1.2) aimAhead(200); shoot(); } // toward the aim point if one is set
  else if (id === 'act') interact();
  else if (id === 'bar') { aimAhead(120); placeBarricade(); }
  else if (id === 'drone') useDrone();
  else if (id === 'dose') dose = dose % 3 + 1;
  else if (id === 'gear') { aimAhead(GEAR[gearSel].id === 'flare' ? 240 : 150); useGear(); }
  else if (id === 'cycle') gearSel = (gearSel + 1) % GEAR.length;
  else if (id === 'pause') state = 'pause';
  else if (id === 'help') { helpFrom = 'play'; state = 'help'; }
  else if (id === 'snd') { // cycle: everything on -> music off -> all off -> on
    if (!muted && musicOn) musicOn = false;
    else if (!muted) muted = true;
    else { muted = false; musicOn = true; }
  }
}
function tapMenu(x, y) {
  if (state === 'title') {
    if (inBox(x, y, MENU_BTNS.howto())) { helpFrom = 'title'; state = 'help'; return; }
    const ty = VH / 2 - 190 + 120; // must match drawTitle's level panel
    for (let i = 0; i < LEVELS.length; i++) {
      const ry = ty + 58 + i * 30;
      if (x > 30 && x < 330 && y > ry - 22 && y < ry + 8) { if (i < unlocked) { loadLevel(i); endlessSel = false; } return; }
    }
    if (inBox(x, y, OFFICER_BTN())) { askName(); return; }
    const ery = ty + 58 + LEVELS.length * 30 + 8;
    if (x > 30 && x < 330 && y > ery - 22 && y < ery + 8) { endlessSel = true; return; }
    startSelected();
  } else if (state === 'briefing') {
    if (inBox(x, y, MENU_BTNS.skip())) state = 'play'; else advanceBriefing();
  } else if (state === 'prologue') {
    if (inBox(x, y, MENU_BTNS.skip())) startBriefing(); else advancePrologue();
  } else if (state === 'bulletin') {
    if (inBox(x, y, MENU_BTNS.skip())) endBulletin(); else advanceBulletin();
  } else if (state === 'ending') {
    if (touchMode && inBox(x, y, MENU_BTNS.skip())) state = 'title'; else advanceEnding();
  } else if (state === 'help') state = helpFrom;
  else if (state === 'pause') {
    const B = pauseBtns();
    if (inBox(x, y, B.resume)) state = 'play';
    else if (inBox(x, y, B.restart)) { reset(); state = 'play'; }
    else if (inBox(x, y, B.menu)) state = 'title';
  }
  else if (state === 'win' || state === 'lose') {
    if (inBox(x, y, MENU_BTNS.menu())) { state = 'title'; return; }
    if (endless) { if (state === 'win') nextRound(); else startEndless(); }
    else if (state === 'win') startBulletin();
    else { reset(); state = 'play'; }
  }
}
function onTouchStart(e) {
  e.preventDefault();
  audio();
  touchMode = true;
  for (const t of e.changedTouches) {
    const x = t.clientX * SCALE, y = t.clientY * SCALE;
    if (state !== 'play') { tapMenu(x, y); continue; }
    const b = touchButtons().find(b => Math.hypot(x - b.x, y - b.y) < b.r + 6 * SCALE);
    if (b) { pressButton(b.id); touchRoles.set(t.identifier, 'btn'); continue; }
    if (!mapDrag && startMapDrag(t.identifier, x, y)) { touchRoles.set(t.identifier, 'map'); continue; }
    if (x < VW * 0.45 && joy.id === null) {
      joy.id = t.identifier; joy.cx = joy.x = x; joy.cy = joy.y = y;
      touchRoles.set(t.identifier, 'joy'); continue;
    }
    mouse.x = x; mouse.y = y; lastAimT = time; // aim / look only: the FIRE button shoots
    touchRoles.set(t.identifier, 'aim');
  }
}
function onTouchMove(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const x = t.clientX * SCALE, y = t.clientY * SCALE, role = touchRoles.get(t.identifier);
    if (role === 'joy') { joy.x = x; joy.y = y; }
    else if (role === 'aim') { mouse.x = x; mouse.y = y; lastAimT = time; }
    else if (role === 'map' && mapDrag) dragMap(x, y);
  }
}
function onTouchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === joy.id) joy.id = null;
    if (mapDrag && t.identifier === mapDrag.id) endMapDrag();
    touchRoles.delete(t.identifier);
  }
}
cvs.addEventListener('touchstart', onTouchStart, { passive: false });
cvs.addEventListener('touchmove', onTouchMove, { passive: false });
cvs.addEventListener('touchend', onTouchEnd, { passive: false });
cvs.addEventListener('touchcancel', onTouchEnd, { passive: false });

function drawTouchControls() {
  // joystick (floating: appears where the thumb lands)
  const R = JOY_R * SCALE;
  const cx = joy.id !== null ? joy.cx : 110 * SCALE, cy = joy.id !== null ? joy.cy : VH - 56 - 90 * SCALE;
  ctx.globalAlpha = joy.id === null && Math.hypot(tiger.x - cam.x - cx, tiger.y - cam.y - cy) < R + 45 ? 0.25 : 1; // see-through over the tiger
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  let kx = cx, ky = cy;
  if (joy.id !== null) {
    const jx = joy.x - joy.cx, jy = joy.y - joy.cy, jl = Math.hypot(jx, jy), k = Math.min(1, R / (jl || 1));
    kx = cx + jx * k; ky = cy + jy * k;
  }
  ctx.fillStyle = player.running ? 'rgba(255,152,0,0.75)' : 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.arc(kx, ky, R * 0.42, 0, Math.PI * 2); ctx.fill();
  if (joy.id === null) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = `bold ${Math.round(11 * SCALE)}px ${FONT}`;
    const t = 'MOVE'; ctx.fillText(t, cx - ctx.measureText(t).width / 2, cy + R + 14 * SCALE);
  }
  ctx.globalAlpha = 1;
  // action buttons
  const tsx = tiger.x - cam.x, tsy = tiger.y - cam.y;
  for (const b of touchButtons()) {
    ctx.globalAlpha = (b.id === 'drone' && droneCd > 0) || (b.id === 'fire' && dartsLeft <= 0) || (b.id === 'gear' && gear[GEAR[gearSel].id] <= 0) ? 0.45 : 1;
    if (Math.hypot(tsx - b.x, tsy - b.y) < b.r + 45) ctx.globalAlpha = 0.25; // see-through when the tiger is underneath
    ctx.fillStyle = b.color + 'b0'; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(b.r * 0.42)}px ${FONT}`; // text scales with the button
    ctx.fillText(b.label, b.x - ctx.measureText(b.label).width / 2, b.y + (b.sub ? 0 : b.r * 0.22));
    if (b.sub) {
      ctx.font = `${Math.round(b.r * 0.32)}px ${FONT}`;
      ctx.fillText(b.sub, b.x - ctx.measureText(b.sub).width / 2, b.y + b.r * 0.5);
    }
    ctx.globalAlpha = 1;
  }
  // aim reticle after a tap-to-aim
  if (time - lastAimT < 1.2) {
    ctx.strokeStyle = 'rgba(255,235,122,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 16, 0, Math.PI * 2);
    ctx.moveTo(mouse.x - 24, mouse.y); ctx.lineTo(mouse.x + 24, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 24); ctx.lineTo(mouse.x, mouse.y + 24); ctx.stroke();
  }
}

function drawRotateHint() {
  ctx.fillStyle = '#0d1a0a'; ctx.fillRect(0, 0, VW, VH);
  centerText('Please rotate your phone', VH / 2 - 30, 40, '#ffcc80');
  centerText('to landscape', VH / 2 + 20, 40, '#ffcc80');
  centerText('போனை கிடைமட்டமாக திருப்புங்கள்', VH / 2 + 90, 30, '#ffd5d5');
}

// ---------- background music (generated live; no audio files) ----------
// South Indian flavour: tanpura-style drone, thavil-style drums (3+3+2), melody in raga
// Mayamalavagowla. It gets faster and busier as danger rises.
const RAGA = [0, 1, 4, 5, 7, 8, 11, 12];
const SA = 146.83; // D3
let musicOn = true, music = null;
function initMusic() {
  const bus = actx.createGain(); bus.gain.value = 0; bus.connect(audioOut());
  const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.connect(bus);
  const drone = actx.createGain(); drone.gain.value = 0.045; drone.connect(lp);
  for (const f of [SA / 2, SA * 0.75, SA]) { // low Sa, Pa, Sa
    const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 8;
    o.connect(drone); o.start();
  }
  const lfo = actx.createOscillator(), lfoGain = actx.createGain(); // drone "breathing"
  lfo.frequency.value = 0.15; lfoGain.gain.value = 220; lfo.connect(lfoGain).connect(lp.frequency); lfo.start();
  const nb = actx.createBuffer(1, actx.sampleRate, actx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  music = { bus, noise: nb, step: 0, bar: 0, next: actx.currentTime + 0.1, intensity: 0, plucks: new Map(), lastLead: 0 };
}
function mNote(f, t, dur, type, vol) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(music.bus); o.start(t); o.stop(t + dur + 0.05);
}
function mDrum(t, f0, f1, dur, vol) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(music.bus); o.start(t); o.stop(t + dur + 0.05);
}
function mNoise(t, dur, vol, freq, type = 'bandpass') {
  const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = music.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(music.bus); src.start(t, Math.random() * 0.5, dur + 0.05);
}
const ragaFreq = (deg, oct = 1) => SA * oct * Math.pow(2, (RAGA[((deg % 8) + 8) % 8] + 12 * Math.floor(deg / 8)) / 12);
const MOTIFS = [[0, 2, 4, 2, 5, 4, 2, 1], [4, 5, 7, 5, 4, 2, 1, 0], [0, 1, 2, 4, 2, 1, 0, -1], [7, 6, 5, 4, 5, 2, 1, 0]];

// Veena-like pluck (Karplus-Strong string synthesis), cached per pitch.
function pluckBuffer(freq) {
  const key = Math.round(freq * 10);
  if (music.plucks.has(key)) return music.plucks.get(key);
  const sr = actx.sampleRate, n = Math.floor(sr * 1.6), buf = actx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  const per = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(per);
  for (let i = 0; i < per; i++) ring[i] = Math.random() * 2 - 1;
  for (let i = 0, idx = 0; i < n; i++) {
    const nx = (idx + 1) % per, v = ring[idx];
    d[i] = v; ring[idx] = 0.997 * 0.5 * (v + ring[nx]); idx = nx;
  }
  music.plucks.set(key, buf);
  return buf;
}
function mPluck(freq, t, vol) {
  const src = actx.createBufferSource(), g = actx.createGain(), f = actx.createBiquadFilter();
  src.buffer = pluckBuffer(freq); f.type = 'lowpass'; f.frequency.value = 3200;
  g.gain.value = vol; src.connect(f).connect(g).connect(music.bus); src.start(t);
}
// Nadaswaram-style lead: reedy sawtooth, gamaka slide from the previous note, vibrato.
function mLead(f, fPrev, t, dur, vol) {
  const o = actx.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(fPrev || f, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
  const vib = actx.createOscillator(), vg = actx.createGain(); vib.frequency.value = 5.5; vg.gain.value = f * 0.012;
  vib.connect(vg).connect(o.frequency);
  const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 1.2;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
  g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(bp).connect(g).connect(music.bus);
  o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
}
// Soft string pad (detuned saws, slow swell)
function mPad(semis, t, dur, vol) {
  const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.8);
  g.gain.setValueAtTime(vol, t + Math.max(0.9, dur - 0.8)); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(music.bus);
  for (const sm of semis) for (const det of [-7, 7]) {
    const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = SA * Math.pow(2, sm / 12); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.1);
  }
}
// Mridangam strokes: thom (bass), tha (sharp slap), dhi (ringing, tuned to Sa)
function mStroke(kind, t, v) {
  if (kind === 'thom') mDrum(t, 100, 52, 0.45, 0.32 * v);
  else if (kind === 'tha') { mNoise(t, 0.05, 0.22 * v, 3200); mDrum(t, 1100, 900, 0.05, 0.05 * v); }
  else { mDrum(t, SA * 2 * 1.05, SA * 2, 0.32, 0.14 * v); mNoise(t, 0.02, 0.1 * v, 5000); }
}
const CHORDS = [[0, 7, 12], [5, 12, 17], [8, 13, 20], [7, 12, 19]]; // Sa, Ma, Dha, Pa (raga notes)
const semiFreq = (semi, oct = 2) => SA * oct * Math.pow(2, semi / 12);

function scheduleStep(s, t, I, sd) {
  const bar = music.bar, section = Math.floor(bar / 4) % 2; // A / B sections
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  if (s === 0 && bar % 2 === 0) mPad(chord, t, sd * 32, I < 0.5 ? 0.022 : 0.016);
  // percussion, with a "tha-ka-dhi-mi" fill closing every 4 bars
  if (bar % 4 === 3 && s >= 12) mStroke(['tha', 'tha', 'dhi', 'thom'][s - 12], t, 0.8 + (s - 12) * 0.12);
  else {
    const thom = I < 0.35 ? [0, 10] : [0, 3, 6, 8, 11, 14];
    const tha = I < 0.35 ? [8] : I < 0.65 ? [4, 12] : [4, 12, 15];
    const dhi = I < 0.35 ? [6] : [2, 7, 10, 13];
    if (thom.includes(s)) mStroke('thom', t, s === 0 ? 1.2 : 0.9);
    if (tha.includes(s)) mStroke('tha', t, 1);
    if (dhi.includes(s) && (I > 0.2 || section === 1)) mStroke('dhi', t, 0.8);
  }
  if (I > 0.4 && s % 2 === 1) mNoise(t, 0.04, 0.03, 7000, 'highpass'); // shaker
  if (I > 0.5 && s % 2 === 0) mNote(SA / 2, t, sd * 1.8, 'triangle', 0.1); // bass pulse
  const motif = MOTIFS[(Math.floor(bar / 4) + section) % MOTIFS.length];
  if (I < 0.6) {
    // veena melody; the B section adds a counter-arpeggio from the chord
    const every = I < 0.3 ? 4 : 2;
    if (s % every === 0 && (I >= 0.3 || bar % 2 === 0 || section === 1)) {
      const deg = motif[(s / every + bar * 2) % motif.length];
      mPluck(ragaFreq(deg, 2), t, 0.24);
    }
    if (section === 1 && s % 4 === 2) mPluck(semiFreq(chord[(s >> 2) % 3], 2), t, 0.12);
  } else {
    // danger: nadaswaram lead with gamakas over fast veena figures
    if (s % 4 === 0) {
      const f = ragaFreq(motif[(s / 4 + bar) % motif.length], 2);
      mLead(f, music.lastLead, t, sd * 3.6, 0.05); music.lastLead = f;
    }
    if (s % 2 === 1) mPluck(ragaFreq([0, 1, 2, 4][(s >> 1) % 4], 4), t, 0.09);
  }
}
function musicIntensity() {
  if (state !== 'play') return 0;
  let i = 0;
  if (!tiger.asleep) i = clamp(1 - (dist(player, tiger) - 150) / 500, 0, 1) * 0.8;
  i = Math.max(i, panic / 100 * 0.9);
  if (tiger.state === 'charge' || (RAIL && (train || trainT < 4))) i = 1;
  return i;
}
function updateMusic() {
  if (!actx) return;
  if (!music) initMusic();
  const on = musicOn && !muted && state !== 'win' && state !== 'lose';
  music.bus.gain.setTargetAtTime(on ? 0.6 : 0, actx.currentTime, 0.4);
  music.intensity += (musicIntensity() - music.intensity) * 0.02;
  const I = music.intensity, stepDur = 60 / (84 + 40 * I) / 4;
  if (music.next < actx.currentTime - 0.3) music.next = actx.currentTime + 0.05; // tab was in background
  while (music.next < actx.currentTime + 0.15) {
    if (on) scheduleStep(music.step, music.next, I, stepDur);
    music.next += stepDur;
    music.step = (music.step + 1) % 16;
    if (music.step === 0) music.bar++;
  }
}

// ---------- ambience: per-location sound beds, wildlife, footsteps ----------
let amb = null;
function loopNoise(type, freq, q) {
  const src = actx.createBufferSource(); src.buffer = noiseBuf(); src.loop = true;
  const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = actx.createGain(); g.gain.value = 0;
  src.connect(f).connect(g).connect(audioOut()); src.start();
  return { f, g };
}
function bed(b, v) { b.g.gain.setTargetAtTime(muted ? 0 : Math.max(0, v), actx.currentTime, 0.6); }
function groundKind() {
  if (inMarsh(player)) return 'marsh';
  if (L.sand && inRect(player, L.sand)) return 'sand';
  if (inTea(player)) return 'leaf';
  if (ROADS.some(r => inRect(player, r))) return 'hard';
  return 'grass';
}
function updateAmbience(dt) {
  if (!actx) return;
  if (!amb) amb = { wind: loopNoise('bandpass', 500, 0.8), waves: loopNoise('lowpass', 600, 0.7),
    traffic: loopNoise('lowpass', 170, 0.5), crowd: loopNoise('bandpass', 750, 1.4),
    rain: loopNoise('highpass', 1400, 0.4), owlT: 6, frogT: 3, dogT: 4, hornT: 5, birdT: 8, dawnT: 2, stepT: 0 };
  const play = state === 'play';
  bed(amb.wind, play && L.mist ? 0.08 + Math.sin(time * 0.3) * 0.03 : 0);
  amb.wind.f.frequency.setTargetAtTime(450 + Math.sin(time * 0.21) * 250, actx.currentTime, 1);
  bed(amb.waves, play && SEA ? clamp(0.18 - Math.max(0, SEA.x - player.x) / 5000, 0.03, 0.18) * (0.55 + 0.45 * Math.sin(time * 0.9)) : 0);
  bed(amb.traffic, play && vehicles.length ? 0.07 : 0);
  bed(amb.rain, play && L.rain ? 0.11 + Math.sin(time * 0.4) * 0.02 : 0);
  const people = play && villagers.some(v => v.state !== 'gone');
  bed(amb.crowd, people ? Math.min(0.1, panic / 100 * 0.1 + (L.curious ? 0.02 : 0)) * (0.75 + 0.25 * Math.sin(time * 6)) : 0);
  if (!play || muted) return;
  const wild = !BUILDINGS.length && !SEA;
  if ((amb.owlT -= dt) <= 0) { amb.owlT = 10 + Math.random() * 14; if (wild) at({ x: player.x + (Math.random() - 0.5) * 1400, y: player.y - 400 }, sfx.owl); }
  if ((amb.birdT -= dt) <= 0) { amb.birdT = 7 + Math.random() * 10; if (wild) at({ x: player.x + (Math.random() - 0.5) * 900, y: player.y + 300 }, sfx.nightjar); }
  if ((amb.dawnT -= dt) <= 0) { amb.dawnT = 0.8 + Math.random() * 2.5; if (dawnLevel() > 0.1 && !L.rain) at({ x: player.x + (Math.random() - 0.5) * 1200, y: player.y + (Math.random() - 0.5) * 800 }, sfx.chirp); }
  if ((amb.frogT -= dt) <= 0) {
    amb.frogT = 1.5 + Math.random() * 3;
    const w = [...LAKES, ...MARSH].find(l => dist(l, player) < l.r + 450);
    if (w) at({ x: w.x + (player.x - w.x) * 0.5, y: w.y + (player.y - w.y) * 0.5 }, sfx.frog);
  }
  if ((amb.dogT -= dt) <= 0) {
    amb.dogT = 3 + Math.random() * 4;
    if (huts.length && !tiger.asleep && dist(tiger, VILLAGE) < VILLAGE_R + 400) at(VILLAGE, sfx.dog);
  }
  if ((amb.hornT -= dt) <= 0) {
    amb.hornT = 4 + Math.random() * 7;
    if (vehicles.length) { const v = vehicles[Math.floor(Math.random() * vehicles.length)]; at(v, sfx.honk); }
  }
  if (player.moveSp) {
    amb.stepT -= dt * player.moveSp / 150;
    if (amb.stepT <= 0) { amb.stepT = 0.36; const k = groundKind(); sfx.step(k); }
  }
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateMusic();
  updateAmbience(dt);
  if (state === 'title') drawTitle();
  else if (touchMode && innerHeight > innerWidth) { drawRotateHint(); requestAnimationFrame(frame); return; }
  else if (state === 'briefing') { briefT += dt; drawBriefing(); drawTigerCard(); }
  else if (state === 'prologue') {
    prologT += dt;
    if (prologT > 9) advancePrologue(); // slides move on by themselves
    if (state === 'prologue') drawPrologue(now / 1000);
  }
  else if (state === 'ending') { endT += dt; drawEnding(now / 1000); }
  else if (state === 'bulletin') {
    bulT += dt;
    if (bulT > 9) advanceBulletin(); // stories move on by themselves
    if (state === 'bulletin') drawBulletin(now / 1000);
  }
  else if (state === 'help') {
    if (helpFrom === 'play' || helpFrom === 'pause') draw(); else { ctx.fillStyle = '#0d1a0a'; ctx.fillRect(0, 0, VW, VH); }
    drawHelp();
  }
  else {
    if (state === 'play') update(dt);
    draw();
    if (state === 'pause') drawPause();
    else if (state !== 'play') drawEnd();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
