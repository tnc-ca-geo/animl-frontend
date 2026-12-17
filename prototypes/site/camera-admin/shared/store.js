/* eslint-disable */
/**
 * Shared mock data + in-memory store for the Camera/Deployment/Location prototypes.
 *
 * Data model used by the prototypes (mirrors the recommended schema in index.html):
 *
 *   Camera     { _id (serial), name?, make, model?, notes?, isWireless, active?, createdVia, lastImageAt?, deployments: Deployment[] }
 *   Deployment { _id, name, description?, startDate (ISO|null for default), timezone, editable,
 *                locationId (ref -> Location._id | null),
 *                location   (optional per-deployment coordinate override {lat,lng} | null),
 *                imageCount }
 *   Location   { _id, name, code?, lat, lng, elevation?, uncertainty?, timezone, notes?, color }
 *
 * Public API (window.Store):
 *   Store.subscribe(fn) -> unsubscribe            fn called after every mutation
 *   Store.state                                   { project, cameras, locations, role, isDefaultProject, size }
 *   Store.canWrite()                              role === 'manager'
 *   Store.cameras()                               cameras sorted by serial
 *   Store.camera(id)
 *   Store.deployments(cameraId)                   sorted, with derived endDate + cameraId
 *   Store.allDeployments()                        flat list across cameras (with cameraId, endDate)
 *   Store.deployment(cameraId, depId)
 *   Store.findDeployment(depId)                   -> dep (with cameraId) or null
 *   Store.locations()                             sorted by name
 *   Store.location(id)
 *   Store.deploymentsAtLocation(locId)            sorted by startDate
 *   Store.camerasAtLocation(locId)                distinct camera ids
 *   Store.currentDeployment(cameraId)             most recent deployment
 *   Store.currentLocation(cameraId)               location of most recent deployment (or null)
 *   Store.effectiveCoords(dep)                    {lat,lng,source:'override'|'location'} | null
 *   Store.distanceM(a, b)                         haversine meters between {lat,lng}
 *   Store.suggestLocations(coords, maxM=500)      nearby locations sorted by distance
 *   Store.displayDepName(dep)                     handles 'default'
 *   Store.matchCamera(cam, q) / matchCameraFields(cam, q) / matchDeployment(dep, q) / matchLocation(loc, q)
 *   Store.wirelessStatus(serial)                  {status:'new'|'active-here'|'released-here'|'other-project', project?}
 *
 * Mutations (each returns {ok:true, ...} or {ok:false, error}; all are undoable via Store.undo()):
 *   createCamera({_id, name, make, model, notes})
 *   updateCamera(id, patch)                       name/make/model/notes
 *   updateSerial(id, newId)                       non-wireless only; merges if newId exists
 *   deleteCamera(id)
 *   releaseCamera(id) / reregisterCamera(id)
 *   registerWireless({make, serial})
 *   createDeployment(cameraId, dep) / updateDeployment(cameraId, depId, patch) / deleteDeployment(cameraId, depId)
 *   createLocation(loc) -> {ok, location} / updateLocation(id, patch) / deleteLocation(id)
 *   assignDeployments(locId, depIds[]) / unassignDeployment(depId)
 *   Store.undo()
 *   Store.batch(fn)                               run several mutations as one undo step
 *
 * Cameras and Locations carry `created` / `updated` ISO timestamps. `updated` is bumped whenever the record
 * or anything belonging to it changes (e.g. a deployment on that camera, or a deployment assigned to that location).
 */
(function () {
  const PALETTE = [
    '#12a594', '#8e4ec6', '#f76808', '#e5484d', '#0091ff', '#46a758', '#d6409f', '#a18072',
    '#05a2c2', '#6e56cf', '#ffb224', '#3e63dd', '#29a383', '#e93d82', '#978365', '#5b5bd6',
  ];
  const TZ = 'America/Los_Angeles';
  const WIRELESS_MAKES = [
    { make: 'BuckEyeCam', uniqueIdField: 'Serial Number' },
    { make: 'RidgeTec', uniqueIdField: 'IMEI Number' },
    { make: 'CUDDEBACK', uniqueIdField: 'Name' },
    { make: 'RECONYX', uniqueIdField: 'Serial Number' },
    { make: 'SPARTAN', uniqueIdField: 'Description / Unique ID' },
    { make: 'Swift', uniqueIdField: 'IMEI Number' },
    { make: 'UOVision', uniqueIdField: 'Name' },
  ];
  const CAMERA_MAKES = ['RECONYX', 'BuckEyeCam', 'Browning', 'Bushnell', 'CUDDEBACK', 'RidgeTec', 'SPARTAN', 'Swift', 'UOVision', 'Stealth Cam'];
  // Serials that are registered to *other* projects in the global wireless registry
  const OTHER_PROJECT_REGISTRY = {
    'BEC-SCI-00412': 'Santa Cruz Island',
    '861234050998877': 'Palmyra Atoll',
  };

  let seed = 42;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const rint = (a, b) => Math.floor(a + rand() * (b - a + 1));
  let oid = 0x64f000;
  const newId = () => (++oid).toString(16).padStart(24, '6');

  const iso = (d) => new Date(d + 'T09:00:00-07:00').toISOString();

  function defaultDep(imageCount) {
    return { _id: newId(), name: 'default', description: '', startDate: null, timezone: TZ, editable: false, locationId: null, location: null, imageCount: imageCount ?? rint(0, 400) };
  }
  function dep(name, start, locationId, extra = {}) {
    return { _id: newId(), name, description: '', startDate: iso(start), timezone: TZ, editable: true, locationId, location: null, imageCount: rint(300, 14000), ...extra };
  }

  function buildMedium() {
    seed = 42;
    const L = (name, code, lat, lng, extra = {}) => ({ _id: newId(), name, code, lat, lng, elevation: rint(2000, 2500), uncertainty: pick([5, 10, 10, 15, 30]), timezone: TZ, notes: '', ...extra });
    const locs = [
      L('North Ridge Meadow', 'NRM-01', 39.4612, -120.3125, { notes: 'Wet meadow edge, camera on lodgepole facing NE. Long-term monitoring site since 2023.' }),
      L('South Ridge', 'SR-01', 39.4301, -120.2987),
      L('North Road Rock Pile', 'NRR-01', 39.4555, -120.2861, { notes: 'Talus slope – pika & marten activity.' }),
      L('North Road West', 'NRW-01', 39.4527, -120.3204),
      L('Southwest Meadow', 'SWM-01', 39.4342, -120.3271),
      L('Lake Outlet', 'LO-01', 39.4478, -120.2795, { notes: 'Near dam spillway. High human traffic in summer.' }),
      L('Dam Road', 'DR-01', 39.4423, -120.2752),
      L('East Shore Trail', 'EST-01', 39.4446, -120.2898),
      L('Pine Creek Crossing', 'PC-01', 39.4688, -120.3011),
      L('Upper Meadow Spring', 'UMS-01', 39.4721, -120.3172),
      L('Boulder Saddle', 'BS-01', 39.4259, -120.3102),
      L('Sagehen Ridge', 'SGR-01', 39.4387, -120.3388),
      L('Aspen Grove', 'AG-01', 39.4634, -120.2925),
      L('West Inlet', 'WI-01', 39.4569, -120.3366, { notes: 'Planned site for 2026 season – not yet deployed.' }),
    ];
    const byCode = Object.fromEntries(locs.map((l) => [l.code, l._id]));

    const cams = [];
    const C = (id, make, extra, deps) => cams.push({ _id: id, name: '', make, model: '', notes: '', isWireless: false, createdVia: 'upload', lastImageAt: null, ...extra, deployments: deps });

    C('HLPXMS03225155', 'BuckEyeCam', { isWireless: true, active: true, createdVia: 'wireless', model: 'X80', name: 'Meadow cell cam', lastImageAt: '2026-12-09T06:12:00-08:00' }, [
      defaultDep(1243), dep('North Ridge Meadow', '2024-10-15', byCode['NRM-01'], { imageCount: 8211 }),
    ]);
    C('SouthRidge', 'Browning', {}, [defaultDep(5320)]);
    C('NorthRoadRockPile', 'Browning', {}, [defaultDep(2210)]);
    C('NorthRoadWest', 'Bushnell', {}, [defaultDep(1980), dep('2025', '2025-05-28', byCode['NRW-01'], { imageCount: 3410 })]);
    C('SouthWestMeadow', 'Bushnell', {}, [defaultDep(4102)]);
    C('H500-1A2B3C', 'RECONYX', { model: 'HyperFire 2', name: 'Recon #1' }, [
      defaultDep(12), dep('NRM 2023 summer', '2023-06-01', byCode['NRM-01'], { imageCount: 6120 }),
      dep('Lake Outlet 2024', '2024-10-01', byCode['LO-01'], { imageCount: 9032 }),
    ]);
    C('H500-7F8E21', 'RECONYX', { model: 'HyperFire 2', name: 'Recon #2' }, [
      defaultDep(0), dep('South Ridge 2023', '2023-06-03', byCode['SR-01']),
      dep('South Ridge 2024 (moved 20m)', '2024-06-10', byCode['SR-01'], { location: { lat: 39.43028, lng: -120.29848 }, description: 'Moved to adjacent fir after original tree fell.' }),
      dep('Boulder Saddle 2025', '2025-06-12', byCode['BS-01']),
    ]);
    C('861234050112345', 'RidgeTec', { isWireless: true, active: false, createdVia: 'wireless', model: 'Lora 4G', name: 'Outlet cell cam', lastImageAt: '2025-09-30T17:40:00-07:00' }, [
      defaultDep(311), dep('Dam Road cell', '2025-04-02', byCode['DR-01'], { imageCount: 2280 }),
    ]);
    C('BEC-77120', 'BuckEyeCam', { isWireless: true, active: true, createdVia: 'wireless', model: 'X7D', lastImageAt: '2026-12-08T22:31:00-08:00' }, [
      defaultDep(54), dep('East Shore 2025', '2025-07-01', byCode['EST-01']),
    ]);
    C('BTC-8E4-0093', 'Browning', { model: 'Recon Force' }, [
      defaultDep(80), dep('Pine Creek 2024', '2024-05-20', byCode['PC-01']), dep('Pine Creek 2025', '2025-05-22', byCode['PC-01']),
    ]);
    // legacy-style deployments with their own coordinates but no Location yet (migration candidates)
    C('BTC-8E4-0147', 'Browning', { model: 'Recon Force' }, [
      defaultDep(40), dep('Upper spring', '2024-07-11', null, { location: { lat: 39.47213, lng: -120.31735 } }),
    ]);
    C('BN-119949C', 'Bushnell', { model: 'Core DS-4K' }, [
      defaultDep(5), dep('Aspen grove N', '2025-06-02', null, { location: { lat: 39.46355, lng: -120.29262 } }),
    ]);
    C('SPT-GC-30211', 'SPARTAN', { isWireless: true, active: true, createdVia: 'wireless', model: 'GoCam', lastImageAt: '2026-12-09T04:55:00-08:00' }, [
      defaultDep(77), dep('Sagehen Ridge 2025', '2025-08-15', byCode['SGR-01']),
    ]);
    C('H500-55AC90', 'RECONYX', { model: 'HyperFire 2', name: 'Recon #3', createdVia: 'manual', notes: 'Pre-registered before 2026 field season.' }, [defaultDep(0)]);
    C('BN-120440A', 'Bushnell', { model: 'Core DS-4K' }, [
      defaultDep(140), dep('NRR 2024', '2024-06-20', byCode['NRR-01']), dep('North Road Rock Pile 2025', '2025-06-25', byCode['NRR-01']),
    ]);
    C('CDB-H1453-7', 'CUDDEBACK', { model: 'H-1453' }, [
      defaultDep(22), dep('SW Meadow 2024', '2024-06-04', byCode['SWM-01']), dep('Dam Road 2025', '2025-05-30', byCode['DR-01']),
    ]);
    C('BTC-8E4-0212', 'Browning', {}, [defaultDep(300), dep('Upper Meadow Spring 2025', '2025-06-18', byCode['UMS-01'])]);
    C('STC-G42NG-11', 'Stealth Cam', { model: 'G42NG' }, [defaultDep(1520)]);
    C('H500-9C3301', 'RECONYX', { model: 'HyperFire 2' }, [defaultDep(9), dep('Aspen Grove 2024', '2024-09-01', byCode['AG-01'])]);
    C('BN-120501B', 'Bushnell', {}, [defaultDep(230), dep('Lake outlet 2023', '2023-07-14', byCode['LO-01'])]);

    return { locations: locs, cameras: cams };
  }

  function buildLarge() {
    seed = 7;
    const base = buildMedium();
    const locs = base.locations;
    const adjectives = ['Upper', 'Lower', 'North', 'South', 'East', 'West', 'Hidden', 'Granite', 'Fir', 'Willow', 'Cedar', 'Bear', 'Coyote', 'Marten', 'Fisher', 'Osprey'];
    const nouns = ['Meadow', 'Ridge', 'Creek', 'Saddle', 'Flat', 'Spring', 'Knoll', 'Bench', 'Hollow', 'Draw', 'Point', 'Basin'];
    for (let i = 0; i < 36; i++) {
      const name = `${pick(adjectives)} ${pick(nouns)}`;
      if (locs.some((l) => l.name === name)) continue;
      locs.push({ _id: newId(), name, code: `${name.split(' ').map((w) => w[0]).join('')}-${String(rint(1, 9)).padStart(2, '0')}`, lat: 39.445 + (rand() - 0.5) * 0.12, lng: -120.305 + (rand() - 0.5) * 0.16, elevation: rint(1900, 2600), uncertainty: pick([5, 10, 30]), timezone: TZ, notes: '' });
    }
    const prefixes = [['RECONYX', 'H500-'], ['Browning', 'BTC-8E4-'], ['Bushnell', 'BN-'], ['BuckEyeCam', 'BEC-'], ['CUDDEBACK', 'CDB-'], ['SPARTAN', 'SPT-']];
    for (let i = 0; i < 105; i++) {
      const [make, pre] = pick(prefixes);
      const id = `${pre}${(100000 + rint(0, 899999)).toString(16).toUpperCase()}`;
      if (base.cameras.some((c) => c._id === id)) continue;
      const wireless = make === 'BuckEyeCam' || make === 'SPARTAN' ? rand() > 0.3 : false;
      const deps = [defaultDep()];
      const n = rint(0, 4);
      let year = 2022 + rint(0, 2);
      for (let d = 0; d < n && year <= 2026; d++) {
        const l = rand() > 0.12 ? pick(locs) : null;
        const start = `${year}-0${rint(5, 9)}-${String(rint(1, 28)).padStart(2, '0')}`;
        deps.push(dep(l ? `${l.name} ${year}` : `Deployment ${year}`, start, l ? l._id : null, l ? {} : { location: { lat: 39.445 + (rand() - 0.5) * 0.1, lng: -120.305 + (rand() - 0.5) * 0.14 } }));
        year += rint(1, 2);
      }
      base.cameras.push({ _id: id, name: '', make, model: '', notes: '', isWireless: wireless, active: wireless ? rand() > 0.15 : undefined, createdVia: wireless ? 'wireless' : 'upload', lastImageAt: wireless ? '2026-12-0' + rint(1, 9) + 'T05:00:00-08:00' : null, deployments: deps });
    }
    return base;
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const ls = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };

  const hash = (str) => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const DAY = 86400000;
  const MOCK_NOW = Date.parse('2026-12-09T12:00:00-08:00');
  function seedDates(data) {
    const at = (ms) => new Date(Math.min(ms, MOCK_NOW)).toISOString();
    const starts = (deps) => deps.filter((d) => d.startDate).map((d) => Date.parse(d.startDate));
    for (const c of data.cameras) {
      const h = hash(c._id), st = starts(c.deployments);
      const created = c.createdVia === 'manual' ? Date.parse('2026-11-18T10:30:00-08:00')
        : st.length ? Math.min(...st) - (3 + (h % 40)) * DAY
        : Date.parse('2022-03-01T09:00:00-08:00') + (h % 900) * DAY;
      c.created = at(created);
      c.updated = at(Math.max(created + (h % 5) * DAY, ...st.map((t) => t + (h % 21) * DAY)));
    }
    for (const l of data.locations) {
      const h = hash(l._id + l.name);
      const st = starts(data.cameras.flatMap((c) => c.deployments.filter((d) => d.locationId === l._id)));
      const created = st.length ? Math.min(...st) - (5 + (h % 60)) * DAY : Date.parse('2026-10-02T14:00:00-07:00') + (h % 30) * DAY;
      l.created = at(created);
      l.updated = at(Math.max(created + (h % 9) * DAY, ...st.map((t) => t + (h % 14) * DAY)));
    }
  }

  function init(size) {
    const data = size === 'large' ? buildLarge() : buildMedium();
    data.locations.forEach((l, i) => (l.color = PALETTE[i % PALETTE.length]));
    seedDates(data);
    return {
      project: { _id: 'independence_lake', name: 'Independence Lake', timezone: TZ },
      cameras: data.cameras,
      locations: data.locations,
      role: ls('proto-role', 'manager'),
      isDefaultProject: ls('proto-default-project', 'false') === 'true',
      size,
    };
  }

  const listeners = new Set();
  const history = [];

  const Store = {
    WIRELESS_MAKES, CAMERA_MAKES, PALETTE,
    state: init(ls('proto-size', 'medium')),

    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit() { listeners.forEach((fn) => fn(Store.state)); },
    setSize(size) { try { localStorage.setItem('proto-size', size); } catch (e) {} Store.state = init(size); history.length = 0; Store.emit(); },
    setRole(role) { try { localStorage.setItem('proto-role', role); } catch (e) {} Store.state.role = role; document.body.classList.toggle('readonly', role !== 'manager'); Store.emit(); },
    setDefaultProject(v) { try { localStorage.setItem('proto-default-project', String(v)); } catch (e) {} Store.state.isDefaultProject = v; Store.emit(); },
    reset() { Store.state = init(Store.state.size); history.length = 0; Store.emit(); },
    canWrite() { return Store.state.role === 'manager'; },

    _snap() { if (Store._batching) return; history.push(clone({ cameras: Store.state.cameras, locations: Store.state.locations })); if (history.length > 30) history.shift(); },
    /** Run several mutations as a single undo step. */
    batch(fn) {
      if (Store._batching) return fn();
      Store._snap(); Store._batching = true;
      try { return fn(); } finally { Store._batching = false; }
    },
    undo() { const s = history.pop(); if (!s) return; Object.assign(Store.state, s); Store.emit(); },
    _commit(result) { Store.emit(); return result; },

    // ---------- reads ----------
    cameras() { return [...Store.state.cameras].sort((a, b) => a._id.localeCompare(b._id, undefined, { sensitivity: 'base' })); },
    camera(id) { return Store.state.cameras.find((c) => c._id === id) || null; },
    deployments(cameraId) {
      const cam = Store.camera(cameraId);
      if (!cam) return [];
      const sorted = [...cam.deployments].sort((a, b) => (a.startDate ? Date.parse(a.startDate) : -Infinity) - (b.startDate ? Date.parse(b.startDate) : -Infinity));
      return sorted.map((d, i) => ({ ...d, cameraId, endDate: sorted[i + 1] ? sorted[i + 1].startDate : null }));
    },
    allDeployments() { return Store.state.cameras.flatMap((c) => Store.deployments(c._id)); },
    deployment(cameraId, depId) { return Store.deployments(cameraId).find((d) => d._id === depId) || null; },
    findDeployment(depId) { return Store.allDeployments().find((d) => d._id === depId) || null; },
    locations() { return [...Store.state.locations].sort((a, b) => a.name.localeCompare(b.name)); },
    location(id) { return Store.state.locations.find((l) => l._id === id) || null; },
    deploymentsAtLocation(locId) { const t = (d) => (d.startDate ? Date.parse(d.startDate) : -Infinity); return Store.allDeployments().filter((d) => d.locationId === locId).sort((a, b) => t(a) - t(b)); },
    camerasAtLocation(locId) { return [...new Set(Store.deploymentsAtLocation(locId).map((d) => d.cameraId))]; },
    currentDeployment(cameraId) { const d = Store.deployments(cameraId); return d[d.length - 1] || null; },
    currentLocation(cameraId) { const d = Store.currentDeployment(cameraId); return d && d.locationId ? Store.location(d.locationId) : null; },
    effectiveCoords(dep) {
      if (dep.location) return { ...dep.location, source: 'override' };
      const l = dep.locationId && Store.location(dep.locationId);
      return l ? { lat: l.lat, lng: l.lng, source: 'location' } : null;
    },
    distanceM(a, b) {
      const R = 6371000, r = Math.PI / 180;
      const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
      const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(x));
    },
    suggestLocations(coords, maxM = 500) {
      if (!coords) return [];
      return Store.locations().map((l) => ({ location: l, distance: Store.distanceM(coords, l) })).filter((x) => x.distance <= maxM).sort((a, b) => a.distance - b.distance);
    },
    displayDepName(d) { return d.name === 'default' ? `${d.cameraId || ''} (default)`.trim() : d.name; },
    imageCount(cameraId) { const c = Store.camera(cameraId); return c ? c.deployments.reduce((s, d) => s + (d.imageCount || 0), 0) : 0; },

    matchLocation(loc, q) {
      if (!q) return true; q = q.toLowerCase();
      return [loc.name, loc.code, loc.notes].some((s) => s && s.toLowerCase().includes(q));
    },
    matchDeployment(d, q) {
      if (!q) return true; q = q.toLowerCase();
      const l = d.locationId && Store.location(d.locationId);
      return [Store.displayDepName(d), d.description, d.cameraId, l && l.name, l && l.code].some((s) => s && s.toLowerCase().includes(q));
    },
    matchCameraFields(cam, q) {
      if (!q) return true; q = q.toLowerCase();
      return [cam._id, cam.name, cam.make, cam.model].some((s) => s && s.toLowerCase().includes(q));
    },
    matchCamera(cam, q) {
      if (!q) return true;
      return Store.matchCameraFields(cam, q) || Store.deployments(cam._id).some((d) => Store.matchDeployment(d, q));
    },

    wirelessStatus(serial) {
      serial = (serial || '').trim();
      if (!serial) return { status: 'empty' };
      const cam = Store.camera(serial);
      if (cam && cam.isWireless) return { status: cam.active ? 'active-here' : 'released-here' };
      if (OTHER_PROJECT_REGISTRY[serial]) return { status: 'other-project', project: OTHER_PROJECT_REGISTRY[serial] };
      if (cam) return { status: 'exists-non-wireless' };
      return { status: 'new' };
    },

    // ---------- modification tracking ----------
    _touch(camIds = [], locIds = []) {
      const now = new Date().toISOString();
      camIds.filter(Boolean).forEach((id) => { const c = Store.camera(id); if (c) c.updated = now; });
      locIds.filter(Boolean).forEach((id) => { const l = Store.location(id); if (l) l.updated = now; });
    },
    _depOwners(depIds) {
      const cams = [], locs = [];
      Store.state.cameras.forEach((c) => c.deployments.forEach((d) => { if (depIds.includes(d._id)) { cams.push(c._id); locs.push(d.locationId); } }));
      return { cams, locs };
    },

    // ---------- mutations ----------
    createCamera({ _id, name = '', make = '', model = '', notes = '' }) {
      _id = (_id || '').trim();
      if (!_id) return { ok: false, error: 'Serial number is required' };
      if (!/^[a-zA-Z0-9_.-]+$/.test(_id)) return { ok: false, error: "Serial numbers can't contain spaces or special characters" };
      if (Store.camera(_id)) return { ok: false, error: `Camera ${_id} already exists in this project` };
      Store._snap();
      const now = new Date().toISOString();
      Store.state.cameras.push({ _id, name, make, model, notes, isWireless: false, createdVia: 'manual', lastImageAt: null, created: now, updated: now, deployments: [defaultDep(0)] });
      return Store._commit({ ok: true, cameraId: _id });
    },
    updateCamera(id, patch) {
      const cam = Store.camera(id); if (!cam) return { ok: false, error: 'Not found' };
      Store._snap(); ['name', 'make', 'model', 'notes'].forEach((k) => k in patch && (cam[k] = patch[k]));
      Store._touch([id]);
      return Store._commit({ ok: true });
    },
    updateSerial(id, newSerial) {
      const cam = Store.camera(id); newSerial = (newSerial || '').trim();
      if (!cam) return { ok: false, error: 'Not found' };
      if (cam.isWireless) return { ok: false, error: 'You cannot edit the serial number of a wireless camera' };
      if (!/^[a-zA-Z0-9_.-]+$/.test(newSerial)) return { ok: false, error: "Serial numbers can't contain spaces or special characters" };
      if (newSerial === id) return { ok: true };
      Store._snap();
      const target = Store.camera(newSerial);
      if (target) {
        // merge: move non-default deployments + default images into target
        const def = cam.deployments.find((d) => d.name === 'default');
        const tdef = target.deployments.find((d) => d.name === 'default');
        if (def && tdef) tdef.imageCount += def.imageCount;
        target.deployments.push(...cam.deployments.filter((d) => d.name !== 'default'));
        Store.state.cameras = Store.state.cameras.filter((c) => c !== cam);
        Store._touch([newSerial]);
        return Store._commit({ ok: true, merged: true, cameraId: newSerial });
      }
      cam._id = newSerial;
      Store._touch([newSerial]);
      return Store._commit({ ok: true, cameraId: newSerial });
    },
    deleteCamera(id) {
      const cam = Store.camera(id); if (!cam) return { ok: false, error: 'Not found' };
      if (cam.isWireless && Store.state.isDefaultProject) return { ok: false, error: 'You cannot delete wireless cameras from the Default Project' };
      Store._snap(); Store.state.cameras = Store.state.cameras.filter((c) => c._id !== id);
      return Store._commit({ ok: true });
    },
    releaseCamera(id) {
      const cam = Store.camera(id); if (!cam || !cam.isWireless) return { ok: false, error: 'Not a wireless camera' };
      if (Store.state.isDefaultProject) return { ok: false, error: 'You cannot release wireless cameras from the Default Project' };
      Store._snap(); cam.active = false; Store._touch([id]); return Store._commit({ ok: true });
    },
    reregisterCamera(id) {
      const cam = Store.camera(id); if (!cam || !cam.isWireless) return { ok: false, error: 'Not a wireless camera' };
      Store._snap(); cam.active = true; Store._touch([id]); return Store._commit({ ok: true });
    },
    registerWireless({ make, serial }) {
      serial = (serial || '').trim();
      const s = Store.wirelessStatus(serial);
      if (s.status === 'empty') return { ok: false, error: 'A camera ID is required' };
      if (s.status === 'active-here') return { ok: false, error: `${serial} is already registered to this project` };
      if (s.status === 'other-project') return { ok: false, error: `${serial} is registered to another project (${s.project}). It must be released there first.` };
      if (s.status === 'released-here') return Store.reregisterCamera(serial);
      Store._snap();
      if (s.status === 'exists-non-wireless') {
        const cam = Store.camera(serial); cam.isWireless = true; cam.active = true; cam.make = make;
        Store._touch([serial]);
      } else {
        const now = new Date().toISOString();
        Store.state.cameras.push({ _id: serial, name: '', make, model: '', notes: '', isWireless: true, active: true, createdVia: 'wireless', lastImageAt: null, created: now, updated: now, deployments: [defaultDep(0)] });
      }
      return Store._commit({ ok: true, cameraId: serial });
    },
    createDeployment(cameraId, d) {
      const cam = Store.camera(cameraId); if (!cam) return { ok: false, error: 'Camera not found' };
      if (!d.name || d.name.trim().length < 2) return { ok: false, error: 'A name is required' };
      if (!d.startDate) return { ok: false, error: 'A start date is required' };
      if (cam.deployments.some((x) => x.startDate && Date.parse(x.startDate) === Date.parse(d.startDate))) return { ok: false, error: 'Another deployment on this camera starts at the same time' };
      Store._snap();
      const nd = { _id: newId(), description: '', timezone: TZ, editable: true, locationId: null, location: null, imageCount: rint(0, 2000), ...d };
      cam.deployments.push(nd);
      Store._touch([cameraId], [nd.locationId]);
      return Store._commit({ ok: true, deploymentId: nd._id });
    },
    updateDeployment(cameraId, depId, patch) {
      const cam = Store.camera(cameraId); const d = cam && cam.deployments.find((x) => x._id === depId);
      if (!d) return { ok: false, error: 'Deployment not found' };
      if (d.editable === false && Object.keys(patch).some((k) => k !== 'locationId' && k !== 'location')) return { ok: false, error: 'Default deployments cannot be edited' };
      Store._snap(); const oldLoc = d.locationId; Object.assign(d, patch); Store._touch([cameraId], [oldLoc, d.locationId]); return Store._commit({ ok: true });
    },
    deleteDeployment(cameraId, depId) {
      const cam = Store.camera(cameraId); const d = cam && cam.deployments.find((x) => x._id === depId);
      if (!d) return { ok: false, error: 'Deployment not found' };
      if (d.editable === false) return { ok: false, error: 'Default deployments cannot be deleted' };
      Store._snap(); cam.deployments = cam.deployments.filter((x) => x._id !== depId);
      Store._touch([cameraId], [d.locationId]);
      // images fall back to the previous deployment
      return Store._commit({ ok: true });
    },
    createLocation(loc) {
      if (!loc.name || !loc.name.trim()) return { ok: false, error: 'A name is required' };
      if (!isFinite(loc.lat) || !isFinite(loc.lng)) return { ok: false, error: 'Coordinates are required' };
      if (Store.state.locations.some((l) => l.name.toLowerCase() === loc.name.trim().toLowerCase())) return { ok: false, error: 'A location with that name already exists' };
      Store._snap();
      const now = new Date().toISOString();
      const l = { _id: newId(), code: '', elevation: null, uncertainty: null, timezone: TZ, notes: '', color: PALETTE[Store.state.locations.length % PALETTE.length], ...loc, name: loc.name.trim(), created: now, updated: now };
      Store.state.locations.push(l);
      return Store._commit({ ok: true, location: l });
    },
    updateLocation(id, patch) {
      const l = Store.location(id); if (!l) return { ok: false, error: 'Not found' };
      if (patch.name !== undefined && !patch.name.trim()) return { ok: false, error: 'A name is required' };
      Store._snap(); Object.assign(l, patch); Store._touch([], [id]); return Store._commit({ ok: true });
    },
    deleteLocation(id) {
      Store._snap();
      Store.state.locations = Store.state.locations.filter((l) => l._id !== id);
      Store.state.cameras.forEach((c) => c.deployments.forEach((d) => { if (d.locationId === id) { d.locationId = null; Store._touch([c._id]); } }));
      return Store._commit({ ok: true });
    },
    assignDeployments(locId, depIds) {
      Store._snap();
      const owners = Store._depOwners(depIds);
      Store._touch(owners.cams, [...owners.locs, locId]);
      Store.state.cameras.forEach((c) => c.deployments.forEach((d) => {
        if (!depIds.includes(d._id)) return;
        d.locationId = locId;
        // drop redundant overrides that sit on top of the location
        const l = Store.location(locId);
        if (d.location && l && Store.distanceM(d.location, l) < 2) d.location = null;
      }));
      return Store._commit({ ok: true });
    },
    unassignDeployment(depId) {
      Store._snap();
      const owners = Store._depOwners([depId]);
      Store._touch(owners.cams, owners.locs);
      Store.state.cameras.forEach((c) => c.deployments.forEach((d) => { if (d._id === depId) d.locationId = null; }));
      return Store._commit({ ok: true });
    },
  };

  window.Store = Store;
  document.addEventListener('DOMContentLoaded', () => document.body.classList.toggle('readonly', Store.state.role !== 'manager'));
})();
