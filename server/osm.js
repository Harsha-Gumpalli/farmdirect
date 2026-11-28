// Real farms, farm shops, farmers' markets, stables and orchards from OpenStreetMap (https://www.openstreetmap.org).
// OpenStreetMap data is open under the ODbL: it may be stored and shown with credit to "OpenStreetMap contributors".
// Imported places only carry facts from the map (name, address, phone, website, hours). They have no products or
// prices until the owner claims the listing. Areas are fetched one 0.5°×0.5° square at a time, cached for 30 days.
const fs = require('node:fs');
const { db, setPlace } = require('./db');
const { hashPassword } = require('./auth');

const ENABLED = process.env.OSM_IMPORT !== 'false';
// Public Overpass servers, tried in order when one is busy.
const OVERPASS = (process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter').split(',');
const FIXTURE = process.env.OVERPASS_FIXTURE || ''; // tests: read a saved Overpass response instead of the network
const REFRESH_DAYS = 30;
const CELL = 0.5; // degrees (about 55 km): small areas keep each query quick, which busy public servers prefer
const QV = 4; // bump to re-import every area after changing the query or the rules below
db.exec('CREATE TABLE IF NOT EXISTS osm_cells (cell TEXT PRIMARY KEY, imported_at TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, ok INTEGER NOT NULL DEFAULT 1)');
if (!db.prepare("SELECT 1 FROM pragma_table_info('osm_cells') WHERE name = 'qv'").get()) db.exec('ALTER TABLE osm_cells ADD COLUMN qv INTEGER NOT NULL DEFAULT 1');
if (!db.prepare("SELECT 1 FROM pragma_table_info('osm_cells') WHERE name = 'note'").get()) db.exec("ALTER TABLE osm_cells ADD COLUMN note TEXT NOT NULL DEFAULT ''");

// The account that holds imported listings until a real owner claims them. Nobody can sign in to it.
function systemUser() {
  const row = db.prepare("SELECT id FROM users WHERE email = 'listings@farmdirect.invalid'").get();
  if (row) return row.id;
  const { salt, hash } = hashPassword(require('node:crypto').randomBytes(24).toString('hex'));
  return Number(db.prepare("INSERT INTO users (email,name,role,salt,password_hash) VALUES ('listings@farmdirect.invalid','FarmDirect listings','farmer',?,?)").run(salt, hash).lastInsertRowid);
}

const query = (s, w, n, e) => {
  const b = `(${s},${w},${n},${e})`;
  const sel = ['["shop"="farm"]', '["amenity"="marketplace"]', '["leisure"="horse_riding"]', '["sport"="equestrian"]', '["craft"="beekeeper"]',
    '["landuse"="orchard"]', '["place"="farm"]', '["landuse"="farmyard"]', '["tourism"="attraction"]["attraction"="farm"]'];
  return `[out:json][timeout:25];(${sel.map((t) => `nw${t}["name"]${b};`).join('')});out center tags 300;`;
};

// The marketplace tag is often misused for ordinary shops, so a market must sound like a food or farmers' market.
const FOOD_MARKET = /farm|grower|produce|harvest|fresh|green|organic|orchard|market square|public market|city market|community market/i;
const NOT_FOOD_MARKET = /flea|swap|antique|mall|trade ?days|auto|car |storage|furniture|thrift|outlet|craft fair/i;
const NOT_FARM = /future farmers|\bffa\b|vape|smoke|cemetery|church|school|apartment|subdivision|estates|addition|hoa|park$|golf|apartments|baseball|softball|soccer|stadium/i;

// Turn one map feature into a listing, or null if it isn't one.
function toListing(el) {
  const t = el.tags || {};
  const name = (t.name || '').trim();
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || NOT_FARM.test(name)) return null;
  let kind, what, offers = '';
  if (t.shop === 'farm') { kind = 'farmstand'; what = 'Farm shop'; }
  else if (t.amenity === 'marketplace') { if (NOT_FOOD_MARKET.test(name) || !FOOD_MARKET.test(name)) return null; kind = 'market'; what = 'Market'; }
  else if (t.leisure === 'horse_riding' || t.sport === 'equestrian') { kind = 'ranch'; what = 'Riding stable'; offers = 'horse'; }
  else if (t.craft === 'beekeeper') { kind = 'farm'; what = 'Beekeeper'; }
  else if (t.landuse === 'orchard') { kind = 'orchard'; what = 'Orchard'; }
  else if (t.building === 'barn') { kind = 'barn'; what = 'Barn'; }
  else if (t.shop === 'greengrocer') { kind = 'grocery'; what = 'Greengrocer'; }
  else { kind = 'farm'; what = 'Farm'; }
  if (/stable|equestrian|riding|horse/i.test(name) && !offers) { offers = 'horse'; if (kind === 'farm') kind = 'ranch'; }
  if (/ranch/i.test(name) && kind === 'farm') kind = 'ranch';
  if (/u-?pick|pick your own/i.test(name + ' ' + (t.description || ''))) offers = offers ? offers + ',pick' : 'pick';
  const sells = [t.produce, t.product, t.crop].filter(Boolean).join(';').split(';').map((x) => x.trim().replace(/_/g, ' ')).filter(Boolean);
  const address = [[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:unit']].filter(Boolean).join(', ');
  const desc = [t.description, sells.length ? `Sells: ${sells.slice(0, 8).join(', ')}.` : ''].filter(Boolean).join(' ');
  return {
    osm_id: `${el.type}/${el.id}`, name: name.slice(0, 120), kind, what, offers, lat, lng,
    address: address.slice(0, 200), city: (t['addr:city'] || '').slice(0, 80),
    phone: (t.phone || t['contact:phone'] || '').split(';')[0].slice(0, 40),
    website: (t.website || t['contact:website'] || t.url || '').split(';')[0].slice(0, 300),
    hours: (t.opening_hours || '').slice(0, 120),
    description: desc.slice(0, 600),
    tags: JSON.stringify({ what, sells: sells.slice(0, 8) }),
  };
}

const upsert = () => {
  const owner = systemUser();
  const find = db.prepare('SELECT id, source FROM farms WHERE osm_id = ?');
  const ins = db.prepare(`INSERT INTO farms (owner_id,name,kind,description,address,city,lat,lng,phone,pickup_enabled,pickup_instructions,delivery_enabled,
    payment_note,website,hours,source,osm_id,offers,osm_tags) VALUES (?,?,?,?,?,?,?,?,?,0,'',0,'Ask the farm how they take payment.',?,?,'osm',?,?,?)`);
  const upd = db.prepare(`UPDATE farms SET name=?,kind=?,description=?,address=?,city=?,lat=?,lng=?,phone=?,website=?,hours=?,offers=?,osm_tags=? WHERE id = ? AND source = 'osm'`);
  return (l) => {
    const had = find.get(l.osm_id);
    if (had) { upd.run(l.name, l.kind, l.description, l.address, l.city, l.lat, l.lng, l.phone, l.website, l.hours, l.offers, l.tags, had.id); return 0; }
    const id = Number(ins.run(owner, l.name, l.kind, l.description, l.address, l.city, l.lat, l.lng, l.phone, l.website, l.hours, l.osm_id, l.offers, l.tags).lastInsertRowid);
    setPlace(id);
    return 1;
  };
};

async function fetchCell(cell) {
  const [a, b] = cell.split(':').map(Number);
  const s = a * CELL, w = b * CELL, n = s + CELL, e = w + CELL;
  let json;
  if (FIXTURE) json = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  else {
    const site = process.env.SITE_URL || 'https://github.com/Harsha-Gumpalli/farmdirect';
    const errors = [];
    for (const url of OVERPASS) {
      try {
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': `FarmDirect/1.0 (+${site})`, accept: 'application/json' },
          body: 'data=' + encodeURIComponent(query(s, w, n, e)),
          signal: AbortSignal.timeout(40000),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        // Overpass answers 200 with a "remark" and no results when the query ran out of time or memory.
        if (j.remark && /error|timed out|out of memory/i.test(j.remark)) throw new Error(j.remark.slice(0, 160));
        json = j;
        break;
      } catch (err) { errors.push(`${new URL(url).host}: ${err.message}`); }
    }
    if (!json) throw new Error(errors.join('; '));
  }
  const put = upsert();
  let added = 0, seen = new Set();
  db.exec('BEGIN');
  try {
    for (const el of json.elements || []) {
      const l = toListing(el);
      if (!l) continue;
      // Skip duplicates: same name within ~300 m (a farm mapped as both a point and an area).
      const key = l.name.toLowerCase();
      if ([...seen].some((x) => x.k === key && Math.abs(x.lat - l.lat) < 0.003 && Math.abs(x.lng - l.lng) < 0.003)) continue;
      seen.add({ k: key, lat: l.lat, lng: l.lng });
      added += put(l);
    }
    db.prepare("INSERT OR REPLACE INTO osm_cells (cell, imported_at, count, ok, qv, note) VALUES (?, datetime('now'), ?, 1, ?, ?)").run(cell, added, QV, `${(json.elements || []).length} map features`);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return added;
}

// One request at a time, a pause between them, as Overpass asks.
let chain = Promise.resolve();
const pending = new Map();
function importCell(cell) {
  if (pending.has(cell)) return pending.get(cell);
  const p = chain.then(async () => {
    try {
      const n = await fetchCell(cell);
      console.log(`OpenStreetMap: cell ${cell} imported, ${n} new places`);
    } catch (e) {
      console.warn(`OpenStreetMap import for ${cell} failed: ${e.message}`);
      // Try again in about 20 minutes rather than on every page view.
      db.prepare(`INSERT OR REPLACE INTO osm_cells (cell, imported_at, count, ok, qv, note) VALUES (?, datetime('now', '-${REFRESH_DAYS} days', '+20 minutes'), 0, 0, ?, ?)`).run(cell, QV, e.message.slice(0, 300));
    } finally { pending.delete(cell); }
    await new Promise((r) => setTimeout(r, 1500));
  });
  pending.set(cell, p);
  chain = p;
  return p;
}

const fresh = db.prepare(`SELECT 1 FROM osm_cells WHERE cell = ? AND qv >= ${QV} AND imported_at > datetime('now', '-${REFRESH_DAYS} days')`);
// Make sure the squares around a point are imported. Resolves when they are (or right away if already done).
function ensureArea(lat, lng) {
  if (!ENABLED || !Number.isFinite(lat) || !Number.isFinite(lng)) return Promise.resolve();
  const cells = new Set();
  for (const dy of [-0.3, 0, 0.3]) for (const dx of [-0.35, 0, 0.35]) cells.add(`${Math.floor((lat + dy) / CELL)}:${Math.floor((lng + dx) / CELL)}`);
  const todo = [...cells].filter((c) => !fresh.get(c));
  return Promise.all(todo.map(importCell));
}

// Remove imported places that no longer pass the rules above (nobody has claimed or used them).
function cleanup() {
  const rows = db.prepare("SELECT id, name, kind FROM farms WHERE source = 'osm'").all();
  const del = db.prepare("DELETE FROM farms WHERE id = ? AND source = 'osm' AND NOT EXISTS (SELECT 1 FROM claims WHERE farm_id = farms.id) AND NOT EXISTS (SELECT 1 FROM orders WHERE farm_id = farms.id)");
  let n = 0;
  for (const f of rows) if (NOT_FARM.test(f.name) || (f.kind === 'market' && (NOT_FOOD_MARKET.test(f.name) || !FOOD_MARKET.test(f.name)))) n += Number(del.run(f.id).changes);
  if (n) console.log(`OpenStreetMap: removed ${n} places that aren't farms or food markets`);
}
cleanup();

// For checking imports: each area, when it was loaded, and how it went.
const status = () => ({ enabled: ENABLED, places: db.prepare("SELECT COUNT(*) AS n FROM farms WHERE source = 'osm'").get().n,
  cells: db.prepare('SELECT cell, imported_at, count AS new_places, ok, note FROM osm_cells ORDER BY imported_at DESC LIMIT 50').all() });

module.exports = { ensureArea, toListing, status, ENABLED };
