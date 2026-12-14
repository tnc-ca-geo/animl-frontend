/* eslint-disable */
/**
 * Shared UI primitives for the prototypes (window.UI).
 *
 *   UI.esc(str)                              HTML-escape
 *   UI.icon(name, size?)                     '<i data-lucide="name">' (Lucide icon names, e.g. camera, map-pin, radio-tower)
 *   UI.refreshIcons(root?)                   call after injecting HTML containing UI.icon()
 *   UI.fmtDate(iso) / UI.fmtDateTime(iso)    '10/15/2024'
 *   UI.fmtRange(start, end)                  'dawn of time – today' style range (HTML)
 *   UI.fmtCoords({lat,lng})                  '39.46120, -120.31250'
 *   UI.fmtDist(m)                            '23 m' / '1.2 km'
 *   UI.fmtCount(n)                           '12,345'
 *   UI.relTime(iso)                          '3h ago'
 *   UI.locTag(locationOrNull)                colored pill for a location (HTML)
 *   UI.camBadges(cam)                        wireless/active/released badges (HTML)
 *   UI.toast(msg, {type:'error'|'ok', undo:true})
 *   UI.result(res, successMsg)               toasts error or success (+undo); returns res.ok
 *   UI.drawer({title, sub, body, footer, width, inline: containerEl, onClose}) -> {el, close}
 *   UI.dialog({title, body, actions:[{label, kind, onClick}]}) -> {el, close}
 *   UI.confirm({title, message, confirmLabel, danger, typeToConfirm}) -> Promise<boolean>
 *   UI.menu(anchorEl, items)                 items: [{label, icon, onClick, danger, disabled, reason, hidden} | 'sep' | {header}]
 *   UI.cameraMenuItems(cam, handlers)        standard camera action list honoring roles & wireless rules
 *   UI.protoBar({title, notes:[...]})        renders prototype control bar + design notes
 *   UI.debounce(fn, ms)
 *
 * Map helpers (Leaflet; window.Maps):
 *   Maps.picker(el, {lat, lng, onPick(lat,lng), others:[locations]}) -> {set(lat,lng), map}
 *   Maps.overview(el, {locations, selectedId, onSelect(id), onMapClick(lat,lng), showLabels}) -> {update(opts), fit(), map, flyTo(id)}
 */
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, size) => `<i data-lucide="${name}"${size ? ` style="width:${size}px;height:${size}px"` : ''}></i>`;
  const refreshIcons = () => window.lucide && window.lucide.createIcons({ attrs: { 'stroke-width': 2 } });

  const fmtDate = (s) => (s ? new Date(s).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' }) : '');
  const fmtDateLong = (s) => (s ? new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  const fmtDateTime = (s) => (s ? new Date(s).toLocaleString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  const fmtRange = (a, b, long) => {
    const f = long ? fmtDateLong : fmtDate;
    return `${a ? f(a) : '<span class="italic light">dawn of time</span>'} <span class="light">–</span> ${b ? f(b) : '<span class="italic light">present</span>'}`;
  };
  const fmtCoords = (c) => (c ? `${Number(c.lat).toFixed(5)}, ${Number(c.lng).toFixed(5)}` : '');
  const fmtDist = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);
  const fmtCount = (n) => Number(n || 0).toLocaleString();
  const relTime = (s) => {
    if (!s) return '—';
    const diff = (Date.parse('2026-12-09T12:00:00-08:00') - Date.parse(s)) / 1000;
    if (diff < 3600) return `${Math.max(1, Math.round(diff / 60))}m ago`;
    if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
    if (diff < 86400 * 60) return `${Math.round(diff / 86400)}d ago`;
    return fmtDate(s);
  };
  const locTag = (l, opts = {}) => (l ? `<span class="loc-tag" title="${esc(l.name)}"><span class="loc-dot" style="background:${l.color}"></span><span class="truncate">${esc(l.name)}</span>${opts.code && l.code ? `<span class="light mono small">${esc(l.code)}</span>` : ''}</span>` : `<span class="loc-tag none">${opts.emptyLabel || 'No location'}</span>`);
  const camBadges = (cam) => {
    if (!cam.isWireless) return cam.createdVia === 'manual' ? '<span class="badge default" data-tip="Created manually – no images uploaded yet">no images yet</span>' : '';
    return `<span class="badge wireless">${icon('radio-tower', 12)} wireless</span>` + (cam.active ? '<span class="badge active">active</span>' : '<span class="badge released" data-tip="Released from this project. Re-register to resume ingesting images.">released</span>');
  };

  let toastWrap;
  function toast(msg, opts = {}) {
    if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toasts'; document.body.appendChild(toastWrap); }
    const t = document.createElement('div');
    t.className = `toast ${opts.type === 'error' ? 'error' : ''}`;
    t.innerHTML = `<span>${esc(msg)}</span>${opts.undo ? '<button>Undo</button>' : ''}`;
    if (opts.undo) t.querySelector('button').onclick = () => { window.Store.undo(); t.remove(); toast('Undone'); };
    toastWrap.appendChild(t);
    setTimeout(() => t.remove(), opts.undo ? 6000 : 3200);
  }
  function result(res, successMsg, opts = {}) {
    if (!res.ok) { toast(res.error, { type: 'error' }); return false; }
    if (successMsg) toast(successMsg, { undo: opts.undo !== false });
    return true;
  }

  const stack = [];
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1](); });

  function drawer({ title, sub = '', body = '', footer = '', width = 480, inline = null, onClose }) {
    const ov = inline ? null : document.createElement('div');
    const el = document.createElement('aside');
    el.className = `drawer${inline ? ' inline' : ''}`;
    el.style.width = `${width}px`;
    el.innerHTML = `<header><div class="grow"><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="icon-btn" data-close>${icon('x')}</button></header><div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}`;
    const close = () => { const i = stack.indexOf(close); if (i > -1) stack.splice(i, 1); ov && ov.remove(); el.remove(); onClose && onClose(); };
    if (ov) { ov.className = 'overlay'; ov.onclick = close; document.body.appendChild(ov); }
    (inline || document.body).appendChild(el);
    el.querySelector('[data-close]').onclick = close;
    stack.push(close);
    refreshIcons();
    return { el, close };
  }

  function dialog({ title, body = '', actions = [], width = 460, onDismiss }) {
    const ov = document.createElement('div'); ov.className = 'overlay top';
    const el = document.createElement('div'); el.className = 'dialog'; el.style.width = `${width}px`;
    el.innerHTML = `<header>${title}</header><div class="body">${body}</div><footer></footer>`;
    const depth = document.querySelectorAll('.dialog').length;
    ov.style.zIndex = 1002 + depth * 2; el.style.zIndex = 1003 + depth * 2;
    const close = () => { let i = stack.indexOf(close); if (i < 0) i = stack.indexOf(dismiss); if (i > -1) stack.splice(i, 1); ov.remove(); el.remove(); };
    const dismiss = () => { close(); onDismiss && onDismiss(); };
    actions.forEach((a) => {
      const b = document.createElement('button'); b.className = `btn ${a.kind || ''}`; b.innerHTML = a.label;
      b.onclick = () => (a.onClick ? a.onClick(close, el) : close());
      if (a.id) b.id = a.id;
      el.querySelector('footer').appendChild(b);
    });
    ov.onclick = dismiss;
    document.body.append(ov, el); stack.push(dismiss); refreshIcons();
    return { el, close };
  }

  function confirm({ title, message, confirmLabel = 'Confirm', danger = false, typeToConfirm = null }) {
    return new Promise((resolve) => {
      const body = `${message}${typeToConfirm ? `<div class="field" style="margin-top:12px"><label>Type <span class="mono">${esc(typeToConfirm)}</span> to confirm</label><input class="input" data-ttc autocomplete="off"></div>` : ''}`;
      const d = dialog({
        title, body, onDismiss: () => resolve(false),
        actions: [
          { label: 'Cancel', onClick: (close) => { close(); resolve(false); } },
          { label: confirmLabel, kind: danger ? 'danger solid' : 'primary', id: 'confirm-btn', onClick: (close) => { close(); resolve(true); } },
        ],
      });
      if (typeToConfirm) {
        const btn = d.el.querySelector('#confirm-btn'); btn.disabled = true;
        const inp = d.el.querySelector('[data-ttc]'); inp.focus();
        inp.oninput = () => (btn.disabled = inp.value.trim() !== typeToConfirm);
      }
    });
  }

  let openMenu = null;
  function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
  document.addEventListener('mousedown', (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); });
  function menu(anchor, items) {
    closeMenu();
    const m = document.createElement('div'); m.className = 'menu';
    items.filter((it) => it && !it.hidden).forEach((it) => {
      if (it === 'sep') { m.insertAdjacentHTML('beforeend', '<div class="sep"></div>'); return; }
      if (it.header) { m.insertAdjacentHTML('beforeend', `<div class="menu-label">${esc(it.header)}</div>`); return; }
      const b = document.createElement('button');
      if (it.danger) b.className = 'danger';
      if (it.disabled) b.setAttribute('aria-disabled', 'true');
      b.innerHTML = `${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}${it.disabled && it.reason ? `<span class="reason">${esc(it.reason)}</span>` : ''}</span>`;
      b.onclick = (e) => { e.stopPropagation(); if (it.disabled) return; closeMenu(); it.onClick && it.onClick(); };
      m.appendChild(b);
    });
    document.body.appendChild(m); openMenu = m; refreshIcons();
    const r = anchor.getBoundingClientRect();
    const mw = m.offsetWidth, mh = m.offsetHeight;
    let left = Math.min(r.right - mw, window.innerWidth - mw - 8); left = Math.max(8, left);
    let top = r.bottom + 4; if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
    m.style.left = `${left}px`; m.style.top = `${top}px`;
    return m;
  }

  /** Standard camera actions. handlers: {onEdit, onAddDeployment, onEditSerial, onDelete, onRelease, onReregister, onViewImages} */
  function cameraMenuItems(cam, h = {}) {
    const S = window.Store, w = S.canWrite(), dp = S.state.isDefaultProject;
    return [
      h.onViewImages && { label: 'View images', icon: 'images', onClick: () => h.onViewImages(cam) },
      h.onEdit && w && { label: 'Edit camera details', icon: 'pencil', onClick: () => h.onEdit(cam) },
      h.onAddDeployment && w && { label: 'Add deployment', icon: 'map-pin-plus', onClick: () => h.onAddDeployment(cam) },
      w && { label: 'Edit serial number', icon: 'id-card', disabled: cam.isWireless, reason: 'Not available for wireless cameras', onClick: () => h.onEditSerial(cam) },
      w && 'sep',
      w && cam.isWireless && cam.active && { label: 'Release camera', icon: 'unlink', disabled: dp, reason: 'Cannot release from the Default Project', onClick: () => h.onRelease(cam) },
      w && cam.isWireless && !cam.active && { label: 'Re-register camera', icon: 'link', onClick: () => h.onReregister(cam) },
      w && { label: 'Delete camera', icon: 'trash-2', danger: true, disabled: cam.isWireless && dp, reason: 'Cannot delete wireless cameras from the Default Project', onClick: () => h.onDelete(cam) },
    ].filter(Boolean);
  }

  function protoBar({ title, notes = [] }) {
    const S = window.Store;
    const bar = document.createElement('div'); bar.className = 'proto-bar';
    bar.innerHTML = `
      <a href="index.html">← All designs</a><span class="proto-title">${esc(title)}</span><span class="spacer"></span>
      <label>Role <select data-role><option value="manager">Project Manager</option><option value="member">Project Member (read-only)</option></select></label>
      <label>Data <select data-size><option value="medium">Independence Lake (20 cams)</option><option value="large">Large project (120+ cams)</option></select></label>
      <label><input type="checkbox" data-dp> Viewing Default Project</label>
      <button data-reset>Reset data</button>`;
    document.body.prepend(bar);
    bar.querySelector('[data-role]').value = S.state.role;
    bar.querySelector('[data-size]').value = S.state.size;
    bar.querySelector('[data-dp]').checked = S.state.isDefaultProject;
    bar.querySelector('[data-role]').onchange = (e) => S.setRole(e.target.value);
    bar.querySelector('[data-size]').onchange = (e) => S.setSize(e.target.value);
    bar.querySelector('[data-dp]').onchange = (e) => S.setDefaultProject(e.target.checked);
    bar.querySelector('[data-reset]').onclick = () => S.reset();
    if (notes.length) {
      const d = document.createElement('details'); d.className = 'proto-notes';
      d.innerHTML = `<summary>Design notes</summary><ul>${notes.map((n) => `<li>${n}</li>`).join('')}</ul>`;
      bar.after(d);
    }
  }

  const debounce = (fn, ms = 150) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  window.UI = { esc, icon, refreshIcons, fmtDate, fmtDateLong, fmtDateTime, fmtRange, fmtCoords, fmtDist, fmtCount, relTime, locTag, camBadges, toast, result, drawer, dialog, confirm, menu, closeMenu, cameraMenuItems, protoBar, debounce };

  // ---------------- Maps (Leaflet) ----------------
  const SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const LIGHT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
  const pinIcon = (color, sel, label) => window.L.divIcon({ className: '', iconSize: [0, 0], html: `<div style="position:relative"><div class="pin${sel ? ' sel' : ''}" style="background:${color}"></div>${label ? `<div class="pin-label">${esc(label)}</div>` : ''}</div>` });

  function picker(el, { lat, lng, onPick, others = [], satellite = true }) {
    const L = window.L;
    const has = isFinite(parseFloat(lat)) && isFinite(parseFloat(lng));
    const map = L.map(el, { zoomControl: true, attributionControl: false }).setView(has ? [lat, lng] : [39.448, -120.305], has ? 15 : 12);
    L.tileLayer(satellite ? SAT : LIGHT, { maxZoom: 19 }).addTo(map);
    others.forEach((o) => L.marker([o.lat, o.lng], { icon: pinIcon(o.color || '#888', false), interactive: false, opacity: 0.8 }).addTo(map));
    let marker = null;
    const set = (la, ln, pan) => {
      if (!isFinite(la) || !isFinite(ln)) return;
      if (!marker) {
        marker = L.marker([la, ln], { draggable: true, icon: pinIcon('#003bd7', true) }).addTo(map);
        marker.on('dragend', () => { const p = marker.getLatLng(); onPick && onPick(+p.lat.toFixed(6), +p.lng.toFixed(6)); });
      } else marker.setLatLng([la, ln]);
      if (pan) map.panTo([la, ln]);
    };
    if (has) set(+lat, +lng);
    map.on('click', (e) => { set(e.latlng.lat, e.latlng.lng); onPick && onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)); });
    setTimeout(() => { if (document.body.contains(el)) try { map.invalidateSize(); } catch (e) {} }, 50);
    return { map, set: (la, ln) => set(+la, +ln, true) };
  }

  function overview(el, opts) {
    const L = window.L;
    const map = L.map(el, { zoomControl: true, attributionControl: false }).setView([39.448, -120.305], 13);
    L.tileLayer(opts.satellite ? SAT : LIGHT, { maxZoom: 19 }).addTo(map);
    let layer = L.layerGroup().addTo(map);
    let state = { ...opts };
    const markers = {};
    function draw() {
      layer.clearLayers();
      (state.locations || []).forEach((l) => {
        const sel = l._id === state.selectedId;
        const m = L.marker([l.lat, l.lng], { icon: pinIcon(state.colorFn ? state.colorFn(l) : l.color, sel, state.showLabels || sel ? (state.labelFn ? state.labelFn(l) : l.name) : null), zIndexOffset: sel ? 1000 : 0 });
        m.on('click', (e) => { L.DomEvent.stopPropagation(e); state.onSelect && state.onSelect(l._id); });
        if (!state.showLabels && !sel) m.bindTooltip(esc(l.name), { direction: 'top', offset: [0, -8] });
        m.addTo(layer); markers[l._id] = m;
      });
      (state.extraPoints || []).forEach((p) => {
        const m = L.circleMarker([p.lat, p.lng], { radius: 6, color: p.color || '#687076', weight: 2, dashArray: '3 3', fillColor: 'white', fillOpacity: 1 });
        if (p.tooltip) m.bindTooltip(esc(p.tooltip), { direction: 'top' });
        if (p.onClick) m.on('click', p.onClick);
        m.addTo(layer);
      });
    }
    map.on('click', (e) => state.onMapClick && state.onMapClick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)));
    const fit = () => { const pts = (state.locations || []).map((l) => [l.lat, l.lng]); if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 }); };
    draw(); fit();
    setTimeout(() => { if (document.body.contains(el)) try { map.invalidateSize(); fit(); } catch (e) {} }, 60);
    return {
      map, fit,
      update(o) { state = { ...state, ...o }; draw(); },
      flyTo(id, zoom = 15) { const l = (state.locations || []).find((x) => x._id === id); if (l) map.flyTo([l.lat, l.lng], Math.max(map.getZoom(), zoom), { duration: 0.5 }); },
    };
  }
  window.Maps = { picker, overview };
})();
