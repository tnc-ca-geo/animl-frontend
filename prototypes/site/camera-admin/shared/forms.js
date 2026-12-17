/* eslint-disable */
/**
 * Shared, redesigned forms (window.Forms). Every form renders into a container element and
 * manages its own state + Store mutation. Each accepts {onDone(result), onCancel} callbacks.
 *
 *   Forms.camera(el, {cameraId?, onDone, onCancel, offerDeployment})   create (no cameraId) or edit details
 *   Forms.serial(el, {cameraId, onDone, onCancel})                     edit serial # (merge-aware)
 *   Forms.wireless(el, {onDone, onCancel, serial?, make?})             register / re-register wireless camera
 *   Forms.deployment(el, {cameraId?, depId?, locationId?, onDone, onCancel})
 *   Forms.location(el, {locationId?, lat?, lng?, preselect?:[depIds], onDone, onCancel, assignments=true})
 *   Forms.assignPicker(el, {locationId?, coords?, selected:Set, onChange(Set)})
 *
 * Forms.configure({...}) toggles per-design form variants (defaults keep the original behaviour):
 *   nickname          show camera nickname field                    (true)
 *   makeOptional      label camera make as optional                  (false)
 *   autoName          suggest deployment name from location + year   (true)
 *   dateOnly          deployment start is a date, not date + time    (false)
 *   allLocationsOnMap "existing location" map shows every location, click a pin to pick (false)
 *   wirelessLiveCheck check wireless ID status as you type           (true)
 *   locationCode      show location site-code fields                 (true)
 *   locationDetails   show location elevation/uncertainty/timezone   (true)
 *   coordOverride     show deployment "precise coordinates" checkbox (true)
 *   descriptionFirst  put deployment description right under start date/timezone (false)
 *   defaultDeploymentLocations  allow Locations on default deployments (true)
 *   wirelessBulk      allow registering several wireless serials of one make at once (false)
 *
 * Confirm flows (return Promise<boolean>):
 *   Forms.deleteCamera(cam) / Forms.release(cam) / Forms.reregister(cam)
 *   Forms.deleteDeployment(dep) / Forms.deleteLocation(loc)
 */
(function () {
  const { esc, icon, refreshIcons, fmtDate, fmtRange, fmtDist, fmtCount, fmtCoords, locTag } = window.UI;
  const S = window.Store;
  const $ = (root, sel) => root.querySelector(sel);
  const $$ = (root, sel) => [...root.querySelectorAll(sel)];
  const TZS = (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Pacific/Honolulu', 'UTC']);
  const tzOptions = (sel) => TZS.map((t) => `<option ${t === sel ? 'selected' : ''}>${t}</option>`).join('');
  const config = { nickname: true, makeOptional: false, autoName: true, dateOnly: false, allLocationsOnMap: false, wirelessLiveCheck: true, locationCode: true, locationDetails: true, coordOverride: true, descriptionFirst: false, defaultDeploymentLocations: true, wirelessBulk: false };
  const configure = (o) => Object.assign(config, o);
  const toLocalInput = (iso) => { if (!iso) return ''; const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); const day = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; return config.dateOnly ? day : `${day}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const fromLocalInput = (s) => (s ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00` : s).toISOString() : null);
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const actions = (cancelLabel, submitLabel, extra = '') => `<div class="form-actions">${extra}<span class="spacer"></span><button type="button" class="btn" data-cancel>${cancelLabel}</button><button type="submit" class="btn primary" data-submit>${submitLabel}</button></div>`;

  // ------------------------------------------------------------------ Camera
  function camera(el, { cameraId, onDone, onCancel, offerDeployment = true } = {}) {
    const cam = cameraId ? S.camera(cameraId) : null;
    const editing = !!cam;
    el.innerHTML = `
      <form class="cam-form" novalidate>
        ${editing ? '' : `<div class="callout info">${icon('info')}<p>Cameras are usually created automatically when images with a new serial number are uploaded. Create one manually to set up Deployments & Locations <em>before</em> images arrive.</p></div>`}
        <div class="field">
          <label>Serial number</label>
          ${editing
            ? `<div class="row"><input class="input mono" value="${esc(cam._id)}" disabled>${cam.isWireless ? `<span class="badge wireless" data-tip="Serial numbers of wireless cameras are managed by the camera's registration and can't be edited">${icon('lock', 12)} locked</span>` : '<button type="button" class="btn sm" data-change-serial data-write>Change…</button>'}</div>`
            : '<input class="input mono" name="serial" placeholder="e.g. H500-1A2B3C" autocomplete="off"><div class="hint">Must exactly match the serial number written to image EXIF metadata.</div><div class="error hidden" data-err="serial"></div>'}
        </div>
        ${config.nickname ? `<div class="field"><label>Nickname <span class="light">(optional)</span></label><input class="input" name="name" value="${esc(cam?.name)}" placeholder="e.g. Recon #4"></div>` : ''}
        <div class="field-row">
          <div class="field"><label>Make${config.makeOptional && !cam?.isWireless ? ' <span class="light">(optional)</span>' : ''}</label><input class="input" name="make" list="makes" value="${esc(cam?.make)}" ${cam?.isWireless ? 'disabled' : ''}><datalist id="makes">${S.CAMERA_MAKES.map((m) => `<option>${m}</option>`).join('')}</datalist></div>
          <div class="field"><label>Model <span class="light">(optional)</span></label><input class="input" name="model" value="${esc(cam?.model)}"></div>
        </div>
        <div class="field"><label>Notes <span class="light">(optional)</span></label><textarea class="textarea" name="notes">${esc(cam?.notes)}</textarea></div>
        ${!editing && offerDeployment ? `<label class="checkbox"><input type="checkbox" name="addDep" checked> Add a first deployment after creating</label>` : ''}
        ${actions('Cancel', editing ? 'Save changes' : 'Create camera')}
      </form>`;
    refreshIcons();
    const f = $(el, 'form');
    $(f, '[data-cancel]').onclick = () => onCancel && onCancel();
    const ch = $(f, '[data-change-serial]');
    if (ch) ch.onclick = () => serial(el, { cameraId, onDone, onCancel: () => camera(el, { cameraId, onDone, onCancel, offerDeployment }) });
    f.onsubmit = (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(f));
      if (editing) {
        const res = S.updateCamera(cameraId, { name: v.name ?? cam.name, make: v.make ?? cam.make, model: v.model, notes: v.notes });
        if (UI.result(res, 'Camera updated')) onDone && onDone({ cameraId });
      } else {
        const res = S.createCamera({ _id: v.serial, name: v.name || '', make: v.make, model: v.model, notes: v.notes });
        if (!res.ok) { const er = $(f, '[data-err=serial]'); er.textContent = res.error; er.classList.remove('hidden'); $(f, '[name=serial]').classList.add('invalid'); return; }
        UI.toast(`Camera ${res.cameraId} created`, { undo: true });
        onDone && onDone({ cameraId: res.cameraId, addDeployment: !!v.addDep });
      }
    };
    setTimeout(() => (editing ? $(f, '[name=name]') || $(f, '[name=model]') : $(f, '[name=serial]')).focus(), 30);
  }

  // ------------------------------------------------------------------ Serial number
  function serial(el, { cameraId, onDone, onCancel }) {
    const cam = S.camera(cameraId);
    el.innerHTML = `
      <form novalidate>
        <div class="field"><label>Serial number for camera <span class="mono">${esc(cameraId)}</span></label>
          <input class="input mono" name="serial" value="${esc(cameraId)}" autocomplete="off"><div class="error hidden" data-err></div></div>
        <div class="callout info">${icon('info')}<p><strong>Cameras vs. Deployments.</strong> A serial number identifies a physical camera. If you want to represent a camera placed somewhere for a period of time, create a <em>Deployment</em> instead.</p></div>
        <div class="callout warn hidden" data-merge>${icon('git-merge')}<p></p></div>
        ${actions('Cancel', 'Update serial number')}
      </form>`;
    refreshIcons();
    const f = $(el, 'form'), inp = $(f, '[name=serial]'), mergeBox = $(f, '[data-merge]'), err = $(f, '[data-err]'), btn = $(f, '[data-submit]');
    const check = () => {
      const v = inp.value.trim();
      const bad = v && !/^[a-zA-Z0-9_.-]+$/.test(v);
      err.textContent = bad ? "Serial numbers can't contain spaces or special characters" : ''; err.classList.toggle('hidden', !bad);
      const target = v !== cameraId && S.camera(v);
      mergeBox.classList.toggle('hidden', !target);
      if (target) {
        $(mergeBox, 'p').innerHTML = `<strong>Merge warning.</strong> Camera <span class="mono">${esc(v)}</span> already exists. Saving will <strong>merge</strong> ${fmtCount(S.imageCount(cameraId))} images and ${cam.deployments.length - 1} deployment(s) from <span class="mono">${esc(cameraId)}</span> into it. This can't be undone.`;
        btn.textContent = 'Merge cameras'; btn.className = 'btn danger solid';
      } else { btn.textContent = 'Update serial number'; btn.className = 'btn primary'; }
      btn.disabled = bad || !v || v === cameraId;
    };
    inp.oninput = check; check();
    $(f, '[data-cancel]').onclick = () => onCancel && onCancel();
    f.onsubmit = (e) => {
      e.preventDefault();
      const res = S.updateSerial(cameraId, inp.value);
      if (UI.result(res, res.merged ? `Merged into ${res.cameraId}` : `Serial number updated to ${res.cameraId}`)) onDone && onDone({ cameraId: res.cameraId });
    };
    setTimeout(() => inp.select(), 30);
  }

  // ------------------------------------------------------------------ Wireless registration
  function wireless(el, { onDone, onCancel, serial: preset = '', make: presetMake } = {}) {
    el.innerHTML = `
      <form novalidate>
        <p class="muted" style="margin:0 0 14px;font-size:13px;line-height:1.5">Pair a cellular / wireless camera with this project so its images stream into Animl. Setup guides for each make are in the <a href="https://guides.animl.camera/tnc-wireless-camera-trap-documentation/intro" target="_blank">Wireless Camera Trap Documentation</a>.</p>
        <div class="field"><label>Camera make</label>
          <div class="make-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${S.WIRELESS_MAKES.map((m, i) => `<label class="chip ${(presetMake ? presetMake === m.make : i === 0) ? 'on' : ''}" style="justify-content:center"><input type="radio" name="make" value="${m.make}" ${(presetMake ? presetMake === m.make : i === 0) ? 'checked' : ''} hidden>${m.make}</label>`).join('')}</div>
        </div>
        <div class="field" data-single><label data-idlabel>Serial number</label><input class="input mono" name="serial" value="${esc(preset)}" autocomplete="off"><div data-status></div>
          ${config.wirelessBulk ? `<button type="button" class="btn ghost sm" data-bulk-on style="align-self:flex-start;margin-top:2px;padding-left:4px">${icon('list-plus', 14)} Add multiple cameras of this make</button>` : ''}</div>
        ${config.wirelessBulk ? `<div class="field hidden" data-bulk><label data-idlabel-bulk>Serial numbers</label>
          <textarea class="textarea mono" name="serials" rows="5" placeholder="One per line, or separated by commas"></textarea>
          <div class="hint" data-bulk-hint></div>
          <div class="row" style="flex-wrap:wrap;gap:4px" data-bulk-chips></div>
          <div data-bulk-results></div>
          <button type="button" class="btn ghost sm" data-bulk-off style="align-self:flex-start;padding-left:4px">${icon('minus', 14)} Register a single camera instead</button></div>` : ''}
        ${actions('Cancel', 'Register camera')}
      </form>`;
    refreshIcons();
    const f = $(el, 'form'), inp = $(f, '[name=serial]'), st = $(f, '[data-status]'), btn = $(f, '[data-submit]');
    let bulk = false;
    const parseSerials = () => [...new Set(($(f, '[name=serials]')?.value || '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean))];
    const setBulk = (on) => {
      bulk = on;
      $(f, '[data-single]').classList.toggle('hidden', on);
      $(f, '[data-bulk]').classList.toggle('hidden', !on);
      if (on) { const ta = $(f, '[name=serials]'); if (!ta.value && inp.value.trim()) ta.value = inp.value.trim() + '\n'; ta.focus(); }
      else inp.focus();
      $(f, '[data-bulk-results]').innerHTML = '';
      update();
    };
    const update = () => {
      const make = $(f, '[name=make]:checked').value;
      $$(f, '.make-grid .chip').forEach((c) => c.classList.toggle('on', $(c, 'input').checked));
      const idField = S.WIRELESS_MAKES.find((m) => m.make === make).uniqueIdField;
      $(f, '[data-idlabel]').textContent = `Camera ${idField}`;
      if (bulk) {
        const list = parseSerials();
        $(f, '[data-idlabel-bulk]').textContent = `Camera ${idField}s`;
        $(f, '[data-bulk-hint]').innerHTML = `One per line, or separated by commas. All cameras must be <strong>${esc(make)}</strong>.`;
        $(f, '[data-bulk-chips]').innerHTML = list.map((x) => `<span class="badge mono">${esc(x)}</span>`).join('');
        btn.textContent = list.length > 1 ? `Register ${list.length} cameras` : 'Register camera';
        btn.disabled = !list.length;
        return;
      }
      if (!config.wirelessLiveCheck) { btn.disabled = !inp.value.trim(); return; }
      const s = S.wirelessStatus(inp.value);
      const msg = {
        empty: '',
        new: `<span class="badge active">${icon('check', 12)} Available to register</span>`,
        'active-here': `<span class="badge">${icon('info', 12)} Already registered and active in this project</span>`,
        'released-here': `<span class="badge warn">${icon('rotate-ccw', 12)} Previously released from this project — will be re-registered</span>`,
        'other-project': `<span class="badge danger">${icon('ban', 12)} Registered to another project (${esc(s.project)}). It must be released there first.</span>`,
        'exists-non-wireless': `<span class="badge warn">${icon('info', 12)} Camera exists from uploads — it will be converted to a wireless camera</span>`,
      }[s.status];
      st.innerHTML = msg ? `<div style="margin-top:4px">${msg}</div>` : '';
      btn.textContent = s.status === 'released-here' ? 'Re-register camera' : 'Register camera';
      btn.disabled = ['empty', 'active-here', 'other-project'].includes(s.status);
      refreshIcons();
    };
    f.onchange = update; inp.oninput = () => { inp.value = inp.value.trim(); update(); };
    if (config.wirelessBulk) {
      $(f, '[data-bulk-on]').onclick = () => setBulk(true);
      $(f, '[data-bulk-off]').onclick = () => setBulk(false);
      $(f, '[name=serials]').oninput = update;
    }
    update();
    $(f, '[data-cancel]').onclick = () => onCancel && onCancel();
    f.onsubmit = (e) => {
      e.preventDefault();
      const make = $(f, '[name=make]:checked').value;
      if (bulk) return submitBulk(make);
      const wasReleased = S.wirelessStatus(inp.value).status === 'released-here';
      const res = S.registerWireless({ make, serial: inp.value });
      if (UI.result(res, `Camera ${inp.value} ${wasReleased ? 're-registered' : 'registered'}`)) onDone && onDone({ cameraId: inp.value.trim() });
    };
    function submitBulk(make) {
      const list = parseSerials();
      const results = S.batch(() => list.map((serial) => {
        const wasReleased = S.wirelessStatus(serial).status === 'released-here';
        return { serial, wasReleased, res: S.registerWireless({ make, serial }) };
      }));
      const ok = results.filter((x) => x.res.ok), failed = results.filter((x) => !x.res.ok);
      if (!ok.length) S.undo(); // nothing changed; drop the empty undo step
      if (!failed.length) {
        UI.toast(`${ok.length} camera${ok.length === 1 ? '' : 's'} registered`, { undo: true });
        return onDone && onDone({ cameraIds: ok.map((x) => x.serial) });
      }
      if (ok.length) UI.toast(`${ok.length} of ${results.length} cameras registered`, { undo: true });
      $(f, '[name=serials]').value = failed.map((x) => x.serial).join('\n');
      $(f, '[data-bulk-results]').innerHTML =
        (ok.length ? `<div class="callout success">${icon('circle-check')}<p>Registered: ${ok.map((x) => `<span class="mono">${esc(x.serial)}</span>${x.wasReleased ? ' (re-registered)' : ''}`).join(', ')}</p></div>` : '') +
        `<div class="callout danger">${icon('circle-alert')}<p><strong>${failed.length} couldn't be registered</strong> and ${failed.length === 1 ? 'remains' : 'remain'} in the list above:<br>${failed.map((x) => `<span class="mono">${esc(x.serial)}</span> ${esc(x.res.error.startsWith(x.serial + ' ') ? x.res.error.slice(x.serial.length + 1) : `— ${x.res.error}`)}`).join('<br>')}</p></div>`;
      refreshIcons();
      update();
    }
    setTimeout(() => inp.focus(), 30);
  }

  // ------------------------------------------------------------------ Deployment
  function deployment(el, { cameraId, depId, locationId: presetLoc, onDone, onCancel } = {}) {
    const existing = cameraId && depId ? S.deployment(cameraId, depId) : null;
    const isDefault = existing && existing.editable === false;
    const locs = S.locations();
    const st = {
      cameraId: cameraId || '',
      nameTouched: !!existing,
      locMode: existing ? (existing.locationId ? 'existing' : 'none') : presetLoc ? 'existing' : locs.length ? 'existing' : 'new',
      locationId: existing?.locationId || presetLoc || '',
      override: !!existing?.location && !!existing?.locationId,
      oLat: existing?.location?.lat ?? '', oLng: existing?.location?.lng ?? '',
      nLat: existing && !existing.locationId && existing.location ? existing.location.lat : '',
      nLng: existing && !existing.locationId && existing.location ? existing.location.lng : '',
    };
    if (existing && !existing.locationId && existing.location) st.locMode = 'new';

    const camOptions = S.cameras().map((c) => `<option value="${esc(c._id)}" ${c._id === st.cameraId ? 'selected' : ''}>${esc(c._id)}${config.nickname && c.name ? ` — ${esc(c.name)}` : ''}</option>`).join('');
    const locOptions = locs.map((l) => `<option value="${l._id}" ${l._id === st.locationId ? 'selected' : ''}>${esc(l.name)}${config.locationCode && l.code ? ` (${esc(l.code)})` : ''}</option>`).join('');

    const descField = `<div class="field ${isDefault ? 'hidden' : ''}" style="${config.descriptionFirst ? '' : 'margin-top:6px'}"><label>Description <span class="light">(optional)</span></label><textarea class="textarea" name="desc">${esc(existing?.description || '')}</textarea></div>`;
    el.innerHTML = `
      <form class="dep-form" novalidate>
        ${isDefault ? `<div class="callout info">${icon('info')}<p>This is the <strong>default deployment</strong> for <span class="mono">${esc(cameraId)}</span>. Its name and dates can't be changed, but you can record where the camera was by assigning a Location.</p></div>` : ''}
        ${cameraId ? '' : `<div class="field"><label>Camera</label><select class="select" name="cameraId"><option value="">Select a camera…</option>${camOptions}</select></div>`}
        <div class="${isDefault ? 'hidden' : ''}">
          <div class="field"><label>Deployment name</label><input class="input" name="name" value="${esc(existing?.name || '')}" placeholder="e.g. North Ridge Meadow 2025"><div class="hint" data-namehint></div></div>
          <div class="field-row">
            <div class="field"><label>${config.dateOnly ? 'Start date' : 'Start date &amp; time'}</label><input class="input" type="${config.dateOnly ? 'date' : 'datetime-local'}" name="start" value="${toLocalInput(existing?.startDate)}"></div>
            <div class="field"><label>Timezone</label><select class="select" name="tz">${tzOptions(existing?.timezone || S.state.project.timezone)}</select><div class="hint" data-tzhint></div></div>
          </div>
          ${config.descriptionFirst ? descField : ''}
          <div data-impact></div>
        </div>

        <div class="form-section">
          <h4>${icon('map-pin')} Location</h4>
          <div class="seg" style="margin-bottom:12px">
            <button type="button" data-mode="existing">Existing location</button>
            <button type="button" data-mode="new">New location</button>
            <button type="button" data-mode="none">None</button>
          </div>
          <div data-panel="existing">
            ${locs.length ? `<div class="field"><select class="select" name="locationId"><option value="">Select a location…</option>${locOptions}</select><div class="hint" data-lochint></div></div>` : '<p class="muted small">No locations yet.</p>'}
            <div class="map" data-locmap style="height:${config.allLocationsOnMap ? 220 : 170}px"></div>${config.allLocationsOnMap ? '<div class="hint" style="margin-top:4px">Click a pin to choose that location.</div>' : ''}
            ${config.coordOverride ? `<label class="checkbox" style="margin-top:10px"><input type="checkbox" name="override" ${st.override ? 'checked' : ''}> Record precise coordinates for this deployment</label>
            <div class="hint" style="margin:2px 0 0 23px">Use when the camera sat a few meters from the Location's reference point (e.g. moved to an adjacent tree).</div>
            <div data-override class="hidden" style="margin-top:10px">
              <div class="map" data-omap style="height:200px"></div>
              <div class="field-row" style="margin-top:8px"><div class="field"><label>Latitude</label><input class="input mono" name="oLat" value="${st.oLat}"></div><div class="field"><label>Longitude</label><input class="input mono" name="oLng" value="${st.oLng}"></div></div>
              <div data-odist></div>
            </div>` : '<!-- "Record precise coordinates" checkbox commented out (re-enable with Forms.configure({ coordOverride: true })) -->'}
          </div>
          <div data-panel="new" class="hidden">
            <div class="field-row"><div class="field" style="flex:2"><label>Location name</label><input class="input" name="nName" placeholder="e.g. Upper Meadow Spring"></div>${config.locationCode ? '<div class="field"><label>Site code <span class="light">(opt.)</span></label><input class="input mono" name="nCode" placeholder="UMS-01"></div>' : ''}</div>
            <div class="map" data-nmap style="height:220px"></div>
            <div class="field-row" style="margin-top:8px"><div class="field"><label>Latitude</label><input class="input mono" name="nLat" value="${st.nLat}"></div><div class="field"><label>Longitude</label><input class="input mono" name="nLng" value="${st.nLng}"></div></div>
            <div data-nearby></div>
          </div>
          <div data-panel="none" class="hidden"><p class="muted small" style="margin:0">This deployment won't be linked to a Location. You can assign one later.</p></div>
        </div>

        ${config.descriptionFirst ? '' : descField}
        ${actions('Cancel', existing ? 'Save deployment' : 'Create deployment')}
      </form>`;
    refreshIcons();
    const f = $(el, 'form');
    const val = (n) => $(f, `[name=${n}]`)?.value ?? '';
    let locMap, oMap, nMap;

    function setMode(m) {
      st.locMode = m;
      $$(f, '[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
      $$(f, '[data-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== m));
      if (m === 'existing') drawLocMap();
      if (m === 'new' && !nMap) {
        nMap = Maps.picker($(f, '[data-nmap]'), { lat: st.nLat, lng: st.nLng, others: S.locations(), onPick: (a, b) => { $(f, '[name=nLat]').value = a; $(f, '[name=nLng]').value = b; nearby(); } });
      }
      autoName(); nearby();
    }
    function drawLocMap() {
      const l = S.location(val('locationId'));
      const box = $(f, '[data-locmap]');
      if (!box) return;
      if (config.allLocationsOnMap) {
        const pick = (id) => { const sel = $(f, '[name=locationId]'); if (!sel) return; sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true })); };
        if (!locMap) locMap = Maps.overview(box, { locations: S.locations(), selectedId: l?._id, showLabels: false, satellite: true, onSelect: pick });
        else locMap.update({ selectedId: l?._id });
        if (l) locMap.flyTo(l._id, 14); else locMap.fit();
      } else {
        if (!locMap) locMap = Maps.overview(box, { locations: l ? [l] : [], selectedId: l?._id, showLabels: true, satellite: true });
        else { locMap.update({ locations: l ? [l] : [], selectedId: l?._id }); if (l) locMap.map.setView([l.lat, l.lng], 15); }
        box.style.opacity = l ? 1 : 0.4;
      }
      const hint = $(f, '[data-lochint]');
      if (hint) {
        const n = l ? S.deploymentsAtLocation(l._id).filter((d) => d._id !== depId).length : 0;
        hint.innerHTML = l ? `${fmtCoords(l)} · ${n} other deployment${n === 1 ? '' : 's'} here` : '';
      }
      const tzh = $(f, '[data-tzhint]'); if (tzh) tzh.textContent = l ? `Detected from ${l.name}` : '';
      if (l && !existing) $(f, '[name=tz]').value = l.timezone;
      overrideDist();
    }
    function overrideDist() {
      const on = $(f, '[name=override]')?.checked;
      const box = $(f, '[data-override]'); if (!box) return;
      box.classList.toggle('hidden', !on);
      const l = S.location(val('locationId'));
      if (on && !oMap) {
        const lat = val('oLat') || l?.lat, lng = val('oLng') || l?.lng;
        if (!val('oLat') && l) { $(f, '[name=oLat]').value = l.lat; $(f, '[name=oLng]').value = l.lng; }
        oMap = Maps.picker($(f, '[data-omap]'), { lat, lng, others: l ? [l] : [], onPick: (a, b) => { $(f, '[name=oLat]').value = a; $(f, '[name=oLng]').value = b; overrideDist(); } });
      }
      const od = $(f, '[data-odist]');
      if (on && l && val('oLat') && val('oLng')) {
        const d = S.distanceM({ lat: +val('oLat'), lng: +val('oLng') }, l);
        od.innerHTML = d > 200
          ? `<div class="callout warn">${icon('triangle-alert')}<p>These coordinates are <strong>${fmtDist(d)}</strong> from ${esc(l.name)}. If the camera was at a meaningfully different site, consider creating a new Location instead.</p></div>`
          : `<div class="hint">${fmtDist(d)} from ${esc(l.name)}'s reference point</div>`;
        refreshIcons();
      } else od.innerHTML = '';
    }
    function nearby() {
      const box = $(f, '[data-nearby]'); if (!box) return;
      const lat = parseFloat(val('nLat')), lng = parseFloat(val('nLng'));
      if (st.locMode !== 'new' || !isFinite(lat) || !isFinite(lng)) { box.innerHTML = ''; return; }
      const sug = S.suggestLocations({ lat, lng }, 300);
      box.innerHTML = sug.length ? `<div class="callout warn">${icon('map-pinned')}<p><strong>${esc(sug[0].location.name)}</strong> is only ${fmtDist(sug[0].distance)} away. <a href="#" data-usesug="${sug[0].location._id}">Use that location instead?</a></p></div>` : '';
      const a = $(box, '[data-usesug]');
      if (a) a.onclick = (e) => { e.preventDefault(); $(f, '[name=locationId]').value = a.dataset.usesug; setMode('existing'); };
      refreshIcons();
    }
    function autoName() {
      if (!config.autoName || st.nameTouched || isDefault) return;
      const year = val('start') ? new Date(val('start')).getFullYear() : new Date().getFullYear();
      const l = st.locMode === 'existing' ? S.location(val('locationId')) : null;
      const n = st.locMode === 'new' ? val('nName') : l?.name;
      if (n) { $(f, '[name=name]').value = `${n} ${year}`; $(f, '[data-namehint]').textContent = 'Suggested from location + year — edit freely.'; }
    }
    function impact() {
      const box = $(f, '[data-impact]'); const cid = cameraId || val('cameraId');
      if (!box || !cid || !val('start') || isDefault) { if (box) box.innerHTML = ''; return; }
      const start = Date.parse(fromLocalInput(val('start')));
      const deps = S.deployments(cid).filter((d) => d._id !== depId);
      const prev = [...deps].reverse().find((d) => !d.startDate || Date.parse(d.startDate) < start);
      const next = deps.find((d) => d.startDate && Date.parse(d.startDate) > start);
      const clash = deps.some((d) => d.startDate && (config.dateOnly ? sameDay(d.startDate, start) : Date.parse(d.startDate) === start));
      box.innerHTML = clash
        ? `<div class="callout danger">${icon('circle-alert')}<p>Another deployment on this camera starts ${config.dateOnly ? 'on this date' : 'at exactly this time'}.</p></div>`
        : `<div class="callout info">${icon('calendar-range')}<p>Images taken <strong>${fmtDate(new Date(start).toISOString())}</strong> → <strong>${next ? fmtDate(next.startDate) : 'present'}</strong> will be assigned to this deployment${prev ? ` (currently in <em>${esc(S.displayDepName(prev))}</em>)` : ''}.</p></div>`;
      refreshIcons();
    }

    $$(f, '[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    f.addEventListener('input', (e) => {
      const n = e.target.name;
      if (n === 'name') st.nameTouched = true;
      if (n === 'nName' || n === 'start') autoName();
      if (n === 'start' || n === 'cameraId') impact();
      if (n === 'oLat' || n === 'oLng') { oMap && oMap.set(val('oLat'), val('oLng')); overrideDist(); }
      if (n === 'nLat' || n === 'nLng') { nMap && nMap.set(val('nLat'), val('nLng')); nearby(); }
    });
    f.addEventListener('change', (e) => {
      const n = e.target.name;
      if (n === 'locationId') { drawLocMap(); autoName(); }
      if (n === 'override') overrideDist();
      if (n === 'cameraId') impact();
    });
    $(f, '[data-cancel]').onclick = () => onCancel && onCancel();
    f.onsubmit = (e) => {
      e.preventDefault();
      const cid = cameraId || val('cameraId');
      if (!cid) return UI.toast('Select a camera', { type: 'error' });
      if (!isDefault) {
        if (val('name').trim().length < 2) return UI.toast('A name is required', { type: 'error' });
        if (!val('start')) return UI.toast('A start date is required', { type: 'error' });
        if (config.dateOnly && S.deployments(cid).some((d) => d._id !== depId && d.startDate && sameDay(d.startDate, startISO()))) return UI.toast('Another deployment on this camera starts on this date', { type: 'error' });
      }
      if (st.locMode === 'new' && (!val('nName').trim() || !isFinite(parseFloat(val('nLat'))) || !isFinite(parseFloat(val('nLng'))))) return UI.toast('New location needs a name and coordinates', { type: 'error' });
      if (!S.batch(() => submit(cid))) S.undo();
    };
    // In date-only mode, an unchanged date keeps the original timestamp instead of snapping to midnight.
    function startISO() {
      if (existing?.startDate && toLocalInput(existing.startDate) === val('start')) return existing.startDate;
      return fromLocalInput(val('start'));
    }
    function submit(cid) {
      let locationId = null, location = null;
      if (st.locMode === 'existing') {
        locationId = val('locationId') || null;
        if (!locationId) { UI.toast('Select a location (or choose "None")', { type: 'error' }); return false; }
        if (!config.coordOverride) location = existing?.locationId === locationId ? existing.location ?? null : null; // keep any stored override untouched while the UI is hidden
        else if ($(f, '[name=override]').checked && val('oLat') && val('oLng')) location = { lat: +val('oLat'), lng: +val('oLng') };
      } else if (st.locMode === 'new') {
        const r = S.createLocation({ name: val('nName'), code: val('nCode') || '', lat: parseFloat(val('nLat')), lng: parseFloat(val('nLng')) });
        if (!r.ok) { UI.toast(r.error, { type: 'error' }); return false; }
        locationId = r.location._id;
      }
      let res;
      if (existing) {
        const patch = isDefault ? { locationId, location } : { name: val('name'), description: val('desc'), startDate: startISO(), timezone: val('tz'), locationId, location };
        res = S.updateDeployment(cid, depId, patch);
        if (!UI.result(res, 'Deployment saved')) return false;
        onDone && onDone({ cameraId: cid, depId });
      } else {
        res = S.createDeployment(cid, { name: val('name'), description: val('desc'), startDate: startISO(), timezone: val('tz'), locationId, location });
        if (!UI.result(res, 'Deployment created')) return false;
        onDone && onDone({ cameraId: cid, depId: res.deploymentId });
      }
      return true;
    }
    setMode(st.locMode);
    if (st.override) overrideDist();
    impact();
  }

  // ------------------------------------------------------------------ Assign picker
  function assignPicker(el, { locationId, coords, selected, onChange }) {
    let q = '';
    el.innerHTML = `<div class="search" style="margin-bottom:8px">${icon('search')}<input class="input" placeholder="Search deployments, cameras, locations…"></div><div class="picker-list"></div>`;
    refreshIcons();
    const list = $(el, '.picker-list');
    const draw = () => {
      const all = S.allDeployments().filter((d) => S.matchDeployment(d, q) && (config.defaultDeploymentLocations || d.editable !== false));
      const here = coords || (locationId && S.location(locationId));
      const withDist = all.map((d) => { const c = S.effectiveCoords(d); return { d, dist: here && c ? S.distanceM(here, c) : null }; });
      const sug = withDist.filter((x) => x.d.locationId !== locationId && ((x.dist !== null && x.dist < 400) || (!x.d.locationId && x.d.name !== 'default'))).sort((a, b) => (a.dist ?? 9e9) - (b.dist ?? 9e9));
      const sugIds = new Set(sug.map((x) => x.d._id));
      const rest = withDist.filter((x) => !sugIds.has(x.d._id) && x.d.locationId !== locationId).sort((a, b) => a.d.cameraId.localeCompare(b.d.cameraId));
      const row = ({ d, dist }) => {
        const cur = d.locationId && S.location(d.locationId);
        return `<label class="picker-item ${selected.has(d._id) ? 'on' : ''}"><input type="checkbox" data-id="${d._id}" ${selected.has(d._id) ? 'checked' : ''}>
          <div class="grow"><div class="row"><strong class="truncate">${esc(S.displayDepName(d))}</strong></div>
          <div class="small muted row" style="gap:6px">${icon('camera', 12)}<span class="mono">${esc(d.cameraId)}</span> · ${fmtRange(d.startDate, d.endDate)}</div></div>
          <div class="col" style="align-items:flex-end;gap:3px">${cur ? `<span class="small muted">at ${esc(cur.name)}</span>` : '<span class="small light italic">unassigned</span>'}${dist !== null ? `<span class="badge ${dist < 100 ? 'active' : ''}">${fmtDist(dist)}</span>` : ''}</div></label>`;
      };
      list.innerHTML = (sug.length ? `<div class="picker-group">Suggested · nearby or unassigned</div>${sug.map(row).join('')}` : '') + (rest.length ? `<div class="picker-group">All other deployments</div>${rest.map(row).join('')}` : '') || '<div class="empty">No deployments match.</div>';
      refreshIcons();
    };
    $(el, 'input').oninput = (e) => { q = e.target.value; draw(); };
    list.onchange = (e) => { const id = e.target.dataset.id; if (!id) return; e.target.checked ? selected.add(id) : selected.delete(id); e.target.closest('.picker-item').classList.toggle('on', e.target.checked); onChange && onChange(selected); };
    draw();
  }

  // ------------------------------------------------------------------ Location
  function location(el, { locationId, lat = '', lng = '', preselect = [], onDone, onCancel, assignments = true } = {}) {
    const loc = locationId ? S.location(locationId) : null;
    const staged = new Set(loc ? S.deploymentsAtLocation(loc._id).map((d) => d._id) : preselect);
    const original = new Set(loc ? staged : []);
    el.innerHTML = `
      <form class="loc-form" novalidate>
        <div class="field-row"><div class="field" style="flex:2"><label>Name</label><input class="input" name="name" value="${esc(loc?.name || '')}" placeholder="e.g. North Ridge Meadow"></div>
        ${config.locationCode ? `<div class="field"><label>Site code <span class="light">(opt.)</span></label><input class="input mono" name="code" value="${esc(loc?.code || '')}" placeholder="NRM-01"></div>` : ''}</div>
        <div class="field"><label>Position</label><div class="map" data-map style="height:240px"></div><div class="hint">Click the map or drag the pin. Other locations are shown for reference.</div></div>
        <div class="field-row"><div class="field"><label>Latitude</label><input class="input mono" name="lat" value="${loc?.lat ?? lat}"></div><div class="field"><label>Longitude</label><input class="input mono" name="lng" value="${loc?.lng ?? lng}"></div></div>
        <div data-nearby></div>
        ${config.locationDetails ? `<details style="margin-bottom:12px"><summary class="small" style="cursor:pointer;font-weight:600">More details</summary><div style="padding-top:10px">
          <div class="field-row"><div class="field"><label>Elevation (m)</label><input class="input" name="elevation" value="${loc?.elevation ?? ''}"></div><div class="field"><label>Coord. uncertainty (m)</label><input class="input" name="uncertainty" value="${loc?.uncertainty ?? ''}"></div></div>
          <div class="field"><label>Timezone</label><select class="select" name="tz">${tzOptions(loc?.timezone || S.state.project.timezone)}</select><div class="hint">Auto-detected from coordinates; used as the default for new deployments here.</div></div>
        </div></details>` : ''}
        <div class="field"><label>Notes <span class="light">(optional)</span></label><textarea class="textarea" name="notes" placeholder="Habitat, access instructions, mounting details…">${esc(loc?.notes || '')}</textarea></div>
        ${assignments ? `<div class="form-section"><h4>${icon('layers')} Deployments at this location <span class="badge" data-count></span><span class="spacer"></span><button type="button" class="btn sm" data-assign>${icon('plus', 13)} Assign deployments</button></h4><div data-assigned></div><div data-picker class="hidden" style="margin-top:10px"></div></div>` : ''}
        ${actions('Cancel', loc ? 'Save location' : 'Create location', loc ? `<button type="button" class="btn danger" data-delete>${icon('trash-2', 14)} Delete</button>` : '')}
      </form>`;
    refreshIcons();
    const f = $(el, 'form');
    const val = (n) => $(f, `[name=${n}]`).value;
    const mp = Maps.picker($(f, '[data-map]'), { lat: loc?.lat ?? lat, lng: loc?.lng ?? lng, others: S.locations().filter((l) => l._id !== locationId), onPick: (a, b) => { $(f, '[name=lat]').value = a; $(f, '[name=lng]').value = b; nearby(); } });
    function nearby() {
      const la = parseFloat(val('lat')), ln = parseFloat(val('lng')); const box = $(f, '[data-nearby]');
      if (!isFinite(la) || !isFinite(ln)) { box.innerHTML = ''; return; }
      const s = S.suggestLocations({ lat: la, lng: ln }, 150).filter((x) => x.location._id !== locationId);
      box.innerHTML = s.length ? `<div class="callout warn">${icon('map-pinned')}<p>Very close to <strong>${esc(s[0].location.name)}</strong> (${fmtDist(s[0].distance)}). Is this the same place?</p></div>` : '';
      refreshIcons();
    }
    function drawAssigned() {
      const box = $(f, '[data-assigned]'); if (!box) return;
      const deps = [...staged].map((id) => S.findDeployment(id)).filter(Boolean).sort((a, b) => Date.parse(a.startDate || 0) - Date.parse(b.startDate || 0));
      $(f, '[data-count]').textContent = deps.length;
      box.innerHTML = deps.length ? `<div class="picker-list" style="max-height:none">${deps.map((d) => `<div class="picker-item" style="cursor:default">${icon('map-pin', 14)}<div class="grow"><div class="truncate"><strong>${esc(S.displayDepName(d))}</strong>${!original.has(d._id) ? ' <span class="badge active">new</span>' : ''}</div><div class="small muted"><span class="mono">${esc(d.cameraId)}</span> · ${fmtRange(d.startDate, d.endDate)}${d.location ? ` · <span data-tip="This deployment has its own precise coordinates">${icon('crosshair', 11)} custom coords</span>` : ''}</div></div><button type="button" class="icon-btn sm" data-unassign="${d._id}" data-tip="Remove from location">${icon('x', 14)}</button></div>`).join('')}</div>` : '<div class="empty" style="padding:16px">No deployments assigned yet.</div>';
      $$(box, '[data-unassign]').forEach((b) => (b.onclick = () => { staged.delete(b.dataset.unassign); drawAssigned(); }));
      refreshIcons();
    }
    if (assignments) {
      $(f, '[data-assign]').onclick = () => {
        const p = $(f, '[data-picker]'); p.classList.toggle('hidden');
        if (!p.classList.contains('hidden')) assignPicker(p, { locationId, coords: isFinite(parseFloat(val('lat'))) ? { lat: +val('lat'), lng: +val('lng') } : null, selected: staged, onChange: drawAssigned });
      };
      drawAssigned();
    }
    f.addEventListener('input', (e) => { if (e.target.name === 'lat' || e.target.name === 'lng') { mp.set(val('lat'), val('lng')); nearby(); } });
    $(f, '[data-cancel]').onclick = () => onCancel && onCancel();
    const del = $(f, '[data-delete]'); if (del) del.onclick = async () => { if (await deleteLocation(loc)) onDone && onDone({ deleted: true }); };
    f.onsubmit = (e) => {
      e.preventDefault();
      const data = { name: val('name'), lat: parseFloat(val('lat')), lng: parseFloat(val('lng')), notes: val('notes') };
      // only write fields that are shown, so hidden ones keep their stored values
      if ($(f, '[name=code]')) data.code = val('code');
      if ($(f, '[name=elevation]')) data.elevation = val('elevation') ? +val('elevation') : null;
      if ($(f, '[name=uncertainty]')) data.uncertainty = val('uncertainty') ? +val('uncertainty') : null;
      if ($(f, '[name=tz]')) data.timezone = val('tz');
      let id = locationId;
      const ok = S.batch(() => {
        if (loc) { const r = S.updateLocation(id, data); if (!r.ok) { UI.toast(r.error, { type: 'error' }); return false; } }
        else { const r = S.createLocation(data); if (!r.ok) { UI.toast(r.error, { type: 'error' }); return false; } id = r.location._id; }
        if (assignments) {
          const removed = [...original].filter((x) => !staged.has(x));
          removed.forEach((d) => S.unassignDeployment(d));
          const added = [...staged].filter((x) => !original.has(x));
          if (added.length) S.assignDeployments(id, added);
        }
        return true;
      });
      if (!ok) return S.undo();
      UI.toast(loc ? 'Location saved' : `Location "${data.name}" created`, { undo: true });
      onDone && onDone({ locationId: id });
    };
    nearby();
    setTimeout(() => $(f, '[name=name]').focus(), 30);
  }

  // ------------------------------------------------------------------ Confirm flows
  async function deleteCamera(cam) {
    const n = S.imageCount(cam._id);
    const ok = await UI.confirm({
      title: `Delete camera ${esc(cam._id)}?`, danger: true, confirmLabel: 'Delete camera & images', typeToConfirm: n > 0 ? cam._id : null,
      message: `<div class="callout danger">${icon('triangle-alert')}<p>This permanently deletes the camera, its <strong>${cam.deployments.length} deployment(s)</strong>, and <strong>${fmtCount(n)} images</strong>. Locations are kept.</p></div>${cam.isWireless ? '<p class="small muted">The wireless registration will also be released.</p>' : ''}`,
    });
    return ok && UI.result(S.deleteCamera(cam._id), `Camera ${cam._id} deleted`);
  }
  async function release(cam) {
    const ok = await UI.confirm({ title: `Release ${esc(cam._id)}?`, confirmLabel: 'Release camera', message: `<p>New images from this camera will stop flowing into <strong>${esc(S.state.project.name)}</strong>. Existing images and deployments are kept, and you can re-register it later. Release the camera if you plan to register it to a different project.</p>` });
    return ok && UI.result(S.releaseCamera(cam._id), `Camera ${cam._id} released`);
  }
  async function reregister(cam) { return UI.result(S.reregisterCamera(cam._id), `Camera ${cam._id} re-registered`); }
  async function deleteDeployment(d) {
    const deps = S.deployments(d.cameraId); const i = deps.findIndex((x) => x._id === d._id); const prev = deps[i - 1];
    const ok = await UI.confirm({ title: `Delete deployment "${esc(d.name)}"?`, danger: true, confirmLabel: 'Delete deployment', message: `<p>No images will be deleted. The ${fmtCount(d.imageCount)} images in this deployment will be re-assigned to <strong>${esc(prev ? S.displayDepName(prev) : 'the default deployment')}</strong>.</p>` });
    return ok && UI.result(S.deleteDeployment(d.cameraId, d._id), 'Deployment deleted');
  }
  async function deleteLocation(l) {
    const n = S.deploymentsAtLocation(l._id).length;
    const ok = await UI.confirm({ title: `Delete location "${esc(l.name)}"?`, danger: true, confirmLabel: 'Delete location', message: `<p>${n ? `<strong>${n} deployment(s)</strong> will be unassigned from this location. ` : ''}No deployments or images will be deleted.</p>` });
    return ok && UI.result(S.deleteLocation(l._id), 'Location deleted');
  }

  window.Forms = { config, configure, camera, serial, wireless, deployment, location, assignPicker, deleteCamera, release, reregister, deleteDeployment, deleteLocation };
})();
