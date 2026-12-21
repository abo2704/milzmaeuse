// Packlisten: Start-Bausteine und die Logik Baustein → Reiseliste.
// Besitzer im Baustein: e = jede mitreisende Maus bekommt eins, g = einmal gemeinsam, p/m = nur diese Maus.

export const PACK_CATS = ['Dokumente', 'Kleidung', 'Hygiene', 'Gesundheit', 'Technik', 'Baby', 'Essen & Trinken', 'Sonstiges', 'Vor der Abfahrt'];
export const PACK_OWNERS = { e: 'Jede Maus', g: 'Einmal gemeinsam', p: 'Nur Püßmaus', m: 'Nur Müßmaus' };
export const WHO = { b: 'Wir beide', p: 'Nur Püßmaus', m: 'Nur Müßmaus' };

// [Name, Besitzer, Kategorie, Menge, pro Nacht]
const I = (name, owner = 'e', cat = 'Sonstiges', qty = 1, perNight = false) => ({ name, owner, cat, qty, per_night: perNight });
export const PACK_SEED = [
  ['🧳', 'Basis', [
    I('Personalausweis', 'e', 'Dokumente'), I('Geldbörse & EC-Karte', 'e', 'Dokumente'), I('Krankenkassenkarte', 'e', 'Dokumente'),
    I('Handy + Ladekabel', 'e', 'Technik'), I('Powerbank', 'g', 'Technik'), I('Kopfhörer', 'e', 'Technik'),
    I('Zahnbürste + Zahnpasta', 'e', 'Hygiene'), I('Medikamente', 'e', 'Gesundheit'), I('Haustürschlüssel', 'g'),
    I('Heizung runterdrehen', 'g', 'Vor der Abfahrt'), I('Fenster zu', 'g', 'Vor der Abfahrt'), I('Kühlschrank checken', 'g', 'Vor der Abfahrt'),
    I('Müll raus', 'g', 'Vor der Abfahrt'), I('Pflanzen gießen', 'g', 'Vor der Abfahrt'), I('Herd & Geräte aus', 'g', 'Vor der Abfahrt'),
  ]],
  ['🛏️', 'Übernachtung', [
    I('Unterwäsche', 'e', 'Kleidung', 1, true), I('Socken', 'e', 'Kleidung', 1, true), I('T-Shirts', 'e', 'Kleidung', 1, true),
    I('Hose', 'e', 'Kleidung'), I('Pullover', 'e', 'Kleidung'), I('Schlafsachen', 'e', 'Kleidung'),
    I('Kulturbeutel', 'e', 'Hygiene'), I('Deo', 'e', 'Hygiene'), I('Haarbürste', 'e', 'Hygiene'), I('Reiseapotheke', 'g', 'Gesundheit'),
  ]],
  ['☀️', 'Sommer & Strand', [
    I('Sonnencreme', 'g', 'Hygiene'), I('Sonnenbrille', 'e', 'Kleidung'), I('Badesachen', 'e', 'Kleidung'), I('Strandtuch', 'e'),
    I('Kappe/Hut', 'e', 'Kleidung'), I('Sandalen', 'e', 'Kleidung'), I('Mückenspray', 'g', 'Gesundheit'),
  ]],
  ['❄️', 'Winter', [
    I('Mütze', 'e', 'Kleidung'), I('Handschuhe', 'e', 'Kleidung'), I('Schal', 'e', 'Kleidung'), I('Winterjacke', 'e', 'Kleidung'),
    I('Thermounterwäsche', 'e', 'Kleidung'), I('Lippenpflege', 'e', 'Hygiene'),
  ]],
  ['✈️', 'Flug', [
    I('Bordkarte', 'e', 'Dokumente'), I('Flüssigkeiten-Beutel (1 l)', 'g', 'Hygiene'), I('Nackenkissen', 'e'), I('Snacks für unterwegs', 'g', 'Essen & Trinken'),
    I('Leere Trinkflasche', 'e', 'Essen & Trinken'),
  ]],
  ['🚗', 'Auto', [
    I('Führerschein & Fahrzeugschein', 'g', 'Dokumente'), I('Snacks & Getränke', 'g', 'Essen & Trinken'), I('Handyhalterung + Autoladekabel', 'g', 'Technik'),
    I('Parkscheibe', 'g'), I('Müllbeutel', 'g'),
  ]],
  ['🥾', 'Wandern', [
    I('Wanderschuhe', 'e', 'Kleidung'), I('Regenjacke', 'e', 'Kleidung'), I('Rucksack', 'e'), I('Trinkflasche', 'e', 'Essen & Trinken'),
    I('Blasenpflaster', 'g', 'Gesundheit'), I('Karte offline laden', 'g', 'Technik'),
  ]],
  ['🏙️', 'Städtetrip', [
    I('Bequeme Schuhe', 'e', 'Kleidung'), I('Tagesrucksack', 'e'), I('Regenschirm', 'g'), I('Tickets/Reservierungen', 'g', 'Dokumente'),
  ]],
  ['🏃', 'Laufen & Wettkampf', [
    I('Garmin + Ladekabel', 'p', 'Technik'), I('Laufschuhe', 'p', 'Kleidung'), I('Laufklamotten', 'p', 'Kleidung'), I('Gels', 'p', 'Essen & Trinken'),
    I('Startnummer + Sicherheitsnadeln', 'p', 'Dokumente'), I('Wechselklamotten fürs Ziel', 'p', 'Kleidung'),
  ]],
  ['🏡', 'Heimat', [
    I('Schlüssel fürs Elternhaus', 'e'), I('Mitbringsel für die Eltern', 'e'), I('Laufsachen für die Hausrunde', 'e', 'Kleidung'),
    I('Leere Tasche für Mitgebrachtes', 'e'),
  ]],
  ['🎄', 'Familienbesuch', [
    I('Geschenke', 'g'), I('Gastgeschenk', 'g'), I('Schickes Outfit', 'e', 'Kleidung'),
  ]],
  ['💼', 'Dienstreise', [
    I('Laptop + Ladegerät', 'e', 'Technik'), I('Hemd/Bluse', 'e', 'Kleidung'), I('Firmenausweis', 'e', 'Dokumente'),
  ]],
  ['🏥', 'Kliniktasche Geburt', [
    I('Mutterpass', 'm', 'Dokumente'), I('Krankenkassenkarte', 'm', 'Dokumente'), I('Familienstammbuch/Geburtsurkunden', 'g', 'Dokumente'),
    I('Bequeme Nachthemden', 'm', 'Kleidung', 2), I('Still-BH', 'm', 'Kleidung', 2), I('Bademantel', 'm', 'Kleidung'), I('Hausschuhe', 'm', 'Kleidung'),
    I('Wochenbett-Einlagen', 'm', 'Hygiene'), I('Lippenpflege', 'm', 'Hygiene'), I('Haargummis', 'm', 'Hygiene'),
    I('Body', 'g', 'Baby', 2), I('Strampler', 'g', 'Baby', 2), I('Mützchen', 'g', 'Baby'), I('Söckchen', 'g', 'Baby'), I('Babydecke', 'g', 'Baby'),
    I('Babyschale im Auto', 'g', 'Baby'),
    I('Langes Ladekabel', 'p', 'Technik'), I('Snacks & Getränke', 'p', 'Essen & Trinken'), I('Kleingeld für den Parkautomaten', 'p'), I('Wechselshirt', 'p', 'Kleidung'),
  ]],
  ['👶', 'Mit Baby', [
    I('Wickeltasche', 'g', 'Baby'), I('Windeln', 'g', 'Baby'), I('Feuchttücher', 'g', 'Baby'), I('Spucktücher', 'g', 'Baby'),
    I('Wechselkleidung Baby', 'g', 'Baby', 1, true), I('Fläschchen/Stillkissen', 'g', 'Baby'), I('Reisebett', 'g', 'Baby'),
  ]],
];

const CAT_WORDS = [
  ['Dokumente', /ausweis|pass\b|karte|ticket|bordkarte|führerschein|urkunde|reservierung/i],
  ['Kleidung', /hose|shirt|pulli|pullover|jacke|socke|schuh|mütze|schal|kleid|bluse|hemd|unterw|bh\b|sandal/i],
  ['Hygiene', /zahn|deo|duschgel|shampoo|creme|bürste|kultur|rasier|schmink|lippen/i],
  ['Gesundheit', /medikament|tablette|pflaster|apotheke|spray|vitamin/i],
  ['Technik', /lade|kabel|handy|laptop|kopfhörer|garmin|powerbank|kamera|adapter|uhr/i],
  ['Baby', /baby|windel|body|strampler|schnuller|fläschchen/i],
  ['Essen & Trinken', /snack|flasche|getränk|proviant|kaffee|brot|riegel|gel\b/i],
];
export const guessPackCat = name => CAT_WORDS.find(([, re]) => re.test(name))?.[0] || 'Sonstiges';

export const nights = t => t.start_date && t.end_date ? Math.max(0, Math.round((new Date(t.end_date) - new Date(t.start_date)) / 864e5)) : 0;
export const qtyFor = (it, n) => it.per_night ? Math.min(Math.max(n, 1) + 1, 7) * (it.qty || 1) : (it.qty || 1);

// Baustein-Einträge → Reise-Einträge (ohne trip_id). Doppelte (gleicher Name + Besitzer) nur einmal.
export function buildTripItems(trip, moduleIds, items) {
  const travellers = trip.who === 'b' ? ['p', 'm'] : [trip.who];
  const n = nights(trip), out = [], seen = new Set();
  for (const it of items.filter(i => moduleIds.includes(i.module_id))) {
    let owners;
    if (it.owner === 'e') owners = travellers;
    else if (it.owner === 'g') owners = trip.who === 'b' ? ['g'] : it.cat === 'Vor der Abfahrt' ? [] : [trip.who]; // allein: Zuhause bleibt bewohnt
    else owners = travellers.includes(it.owner) ? [it.owner] : [];
    for (const owner of owners) {
      const key = it.name.toLowerCase() + '|' + owner;
      if (seen.has(key)) continue; seen.add(key);
      out.push({ module_id: it.module_id, name: it.name, owner, cat: it.cat, qty: qtyFor(it, n), per_night: it.per_night });
    }
  }
  return out;
}
