import {
  DEFAULTS,
  PARAM_GROUPS,
  PARAM_META,
  PRESETS,
  presetsForSpecies,
  SPECIES,
  clampParam,
  controlsForSpecies,
  serializePresets,
} from './state.js';
import { randomSeed, sanitizeSeed } from './rng.js';

const numberFormat = new Intl.NumberFormat('en-US');
const SCENE_ONLY = new Set(['wind', 'sunAzimuth', 'sunElevation', 'sunIntensity', 'backdrop', 'groundProps', 'groundLayout', 'fitView', 'quality', 'voxelPreview']);
const LEAF_ICON = `
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 27V14.5m0 0c-6.5 0-9.5-4.4-9.5-9.2C12.8 5.3 16 8.3 16 14.5Zm0 3.2c6.1 0 9.4-3.8 9.4-8.3-5.6 0-9.4 3.3-9.4 8.3Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

function formatNumber(value, decimals = 2) {
  return Number(value).toFixed(decimals);
}

function renderValue(output, key, value) {
  const meta = PARAM_META[key];
  output.textContent = '';
  let text;
  if (key === 'leafHue') {
    text = `${value > 0 ? '+' : ''}${formatNumber(value, 2)}`;
  } else {
    text = formatNumber(value, meta.decimals ?? 2);
  }
  const span = document.createElement('span');
  span.textContent = text;
  output.appendChild(span);
  if (meta.unit) {
    const unit = document.createElement('span');
    unit.className = 'unit';
    unit.textContent = meta.unit;
    output.appendChild(unit);
  }
}

function fillPercent(key, value) {
  const meta = PARAM_META[key];
  return ((value - meta.min) / (meta.max - meta.min)) * 100;
}

export function createUI(options) {
  const {
    getParams,
    getPresetId,
    onParamChange,
    onRandomize,
    onSeedChange,
    onRegenerate,
    onPresetSelect,
    onSpeciesSelect,
    onSurprise,
    onReset,
    onShare,
    onExport,
    onToggleTurntable,
    onToggleHidden,
    onThemeChange,
    onSavePreset,
    onImportPresets,
    onDeletePreset,
    onThumbnailNeeded,
    view,
    onViewChange,
  } = options;

  const dom = {
    panel: document.getElementById('panel'),
    panelScroll: document.getElementById('panel-scroll'),
    panelClose: document.getElementById('panel-close'),
    panelReset: document.getElementById('panel-reset'),
    viewControls: document.getElementById('view-controls'),
    viewFab: document.getElementById('view-fab'),
    viewCollapse: document.getElementById('view-collapse'),
    viewFit: document.getElementById('view-fit'),
    viewRotate: document.getElementById('view-rotate'),
    viewVisibility: document.getElementById('view-visibility-button'),
    viewShading: document.getElementById('view-shading-button'),
    viewVisibilityMenu: document.getElementById('view-visibility-menu'),
    viewShadingMenu: document.getElementById('view-shading-menu'),
    viewLeaves: document.getElementById('view-leaves'),
    viewBranches: document.getElementById('view-branches'),
    viewGround: document.getElementById('view-ground'),
    looks: document.getElementById('looks'),
    looksCollapse: document.getElementById('looks-collapse'),
    tabs: document.getElementById('param-tabs'),
    paramPanel: document.getElementById('param-panel'),
    seedDice: document.getElementById('seed-dice'),
    seedAgain: document.getElementById('seed-again'),
    seedInput: document.getElementById('seed-input'),
    shareButton: document.getElementById('share-button'),
    themeButton: document.getElementById('theme-button'),
    helpButton: document.getElementById('help-button'),
    exportButton: document.getElementById('export-button'),
    presetRail: document.getElementById('preset-rail'),
    speciesChips: document.getElementById('species-chips'),
    savePresetButton: document.getElementById('save-preset-button'),
    importPresetButton: document.getElementById('import-preset-button'),
    presetFileInput: document.getElementById('preset-file-input'),
    hint: document.getElementById('hint'),
    tuneFab: document.getElementById('tune-fab'),
    mobileScrim: document.getElementById('mobile-scrim'),
    reveal: document.getElementById('ui-reveal'),
    stats: document.getElementById('tree-stats'),
    time: document.getElementById('tree-time'),
    foot: document.querySelector('.panel-foot'),
    loadingVeil: document.getElementById('loading-veil'),
    loadingLabel: document.getElementById('loading-label'),
    modalRoot: document.getElementById('modal-root'),
    toastRoot: document.getElementById('toast-root'),
  };

  let uid = 0;
  let activeTab = 'trunk';
  let activeSpecies = 'broadleaf';
  let seedHistory = [];
  let seedIndex = -1;
  let activeOverlay = null;
  let uiHidden = false;
  let lastStats = null;
  let hintTimer = null;
  let stats = { leaves: 0, rosettes: 0, branches: 0, ms: 0, foliageLabel: 'leaves' };
  const themeSwatchUpdates = [];
  let theme = 'light';
  try {
    const storedTheme = localStorage.getItem('canopytree-theme');
    if (storedTheme === 'dark' || storedTheme === 'light') theme = storedTheme;
  } catch {
    /* storage can be unavailable */
  }
  let autoRotate = false;
  let frameHandler = null;
  let viewState = {
    hideLeaves: Boolean(view?.hideLeaves),
    hideBranches: Boolean(view?.hideBranches),
    shading: view?.shading === 'gray' || view?.shading === 'wire' ? view.shading : 'natural',
  };
  let panelCollapsed = false;
  let looksCollapsed = false;

  // Must match the tablet side-panel media query in styles.css: tablets keep the
  // desktop panel, while phones and short landscape viewports use the sheet.
  const sidePanelQuery = window.matchMedia('(min-width: 600px) and (min-height: 600px)');

  try {
    panelCollapsed = localStorage.getItem('canopytree-panel-collapsed') === '1';
  } catch {
    /* storage can be unavailable */
  }
  try {
    looksCollapsed = localStorage.getItem('canopytree-looks-collapsed') === '1';
  } catch {
    /* storage can be unavailable */
  }

  /* --------------------------------------------------------------- helpers */

  function makeControl(key) {
    const meta = PARAM_META[key];
    const wrapper = document.createElement('div');
    wrapper.className = 'control';
    wrapper.dataset.controlKey = key;

    if (meta.type === 'toggle') {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'control-toggle';
      row.setAttribute('role', 'switch');
      row.setAttribute('aria-checked', 'false');
      row.title = meta.hint ?? meta.label;
      row.innerHTML = `<span class="control-toggle-label">${meta.label}</span><span class="switch" aria-hidden="true"></span>`;

      const needsVoxelize = key === 'voxelPreview';
      const paint = (value) => {
        const on = Boolean(value);
        row.classList.toggle('is-on', on);
        row.setAttribute('aria-checked', on ? 'true' : 'false');
        row.querySelector('.switch')?.classList.toggle('is-on', on);
        if (needsVoxelize) {
          const enabled = Boolean(getParams().voxelize);
          row.disabled = !enabled;
          row.classList.toggle('is-disabled', !enabled);
        }
      };
      paint(getParams()[key]);

      row.addEventListener('click', () => {
        if (row.disabled) return;
        const next = !getParams()[key];
        paint(next);
        onParamChange(key, next, 'commit');
        if (key === 'voxelize') updateState('voxelPreview', getParams().voxelPreview);
        if (key === 'planter') syncPotControls(getParams());
        if (!SCENE_ONLY.has(key)) markCustom();
        dismissHint();
      });

      wrapper.appendChild(row);
      wrapper._update = paint;
      return wrapper;
    }

    if (meta.type === 'options') {
      const head = document.createElement('div');
      head.className = 'control-head';
      const label = document.createElement('span');
      label.className = 'control-label';
      label.textContent = meta.label;
      label.title = meta.hint ?? meta.label;
      head.appendChild(label);
      wrapper.appendChild(head);

      const usesSwatch = meta.options.some((option) => option.swatch);
      const group = document.createElement('div');
      group.className = usesSwatch ? 'swatches' : 'segmented';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', meta.label);
      const buttons = [];
      for (const option of meta.options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.value = option.value;
        if (usesSwatch) {
          button.className = 'swatch';
          button.innerHTML = `<i></i><span>${option.label}</span>`;
          const chip = button.querySelector('i');
          const paintSwatch = () => {
            const color = theme === 'dark' ? (option.swatchDark ?? option.swatch) : option.swatch;
            chip.style.setProperty('--swatch', color);
          };
          paintSwatch();
          themeSwatchUpdates.push(paintSwatch);
        } else if (option.path) {
          button.innerHTML = `<svg viewBox="0 0 160 256" aria-hidden="true"><path d="${option.path}"/></svg>${option.label}`;
          group.classList.add('leaf-shapes');
        } else {
          button.textContent = option.label;
        }
        button.addEventListener('click', () => {
          const params = getParams();
          if (params[key] === option.value) return;
          onParamChange(key, option.value, 'commit');
          updateState(key, option.value);
          if (key === 'season') syncSeasonControls(getParams());
          if (!SCENE_ONLY.has(key)) markCustom();
        });
        group.appendChild(button);
        buttons.push(button);
      }
      wrapper.appendChild(group);

      wrapper._update = (value) => {
        for (const button of buttons) {
          const active = button.dataset.value === value;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', active ? 'true' : 'false');
        }
      };
      return wrapper;
    }

    const controlId = `ctl-${key}-${uid++}`;
    const params = getParams();
    const head = document.createElement('div');
    head.className = 'control-head';
    const label = document.createElement('label');
    label.className = 'control-label';
    label.htmlFor = controlId;
    label.textContent = meta.label;
    label.title = meta.hint ?? meta.label;
    const output = document.createElement('output');
    output.className = 'control-value';
    output.htmlFor = controlId;
    head.append(label, output);

    const input = document.createElement('input');
    input.type = 'range';
    input.id = controlId;
    input.min = meta.min;
    input.max = meta.max;
    input.step = meta.step;
    input.value = params[key];
    input.setAttribute('aria-label', meta.label);

    wrapper.append(head, input);
    if (meta.scale) {
      const scale = document.createElement('div');
      scale.className = 'quality-scale';
      scale.setAttribute('aria-hidden', 'true');
      for (const text of meta.scale) {
        const label = document.createElement('span');
        label.textContent = text;
        scale.append(label);
      }
      wrapper.append(scale);
      input.setAttribute('aria-description', meta.hint);
    }

    const paint = (value) => {
      const numeric = clampParam(key, Number(value));
      input.value = numeric;
      input.style.setProperty('--fill', `${fillPercent(key, numeric)}%`);
      renderValue(output, key, numeric);
    };
    paint(params[key]);

    input.addEventListener('input', () => {
      const value = Number(input.value);
      paint(value);
      onParamChange(key, value, 'live');
      if (!SCENE_ONLY.has(key)) markCustom();
      dismissHint();
    });

    input.addEventListener('change', () => {
      const value = Number(input.value);
      onParamChange(key, value, 'commit');
    });

    wrapper.addEventListener('dblclick', (event) => {
      if (event.target === input || event.target.closest('button')) return;
      const value = DEFAULTS[key];
      paint(value);
      onParamChange(key, value, 'commit');
      if (!SCENE_ONLY.has(key)) markCustom();
    });

    wrapper._update = paint;
    return wrapper;
  }

  function updateState(key, value) {
    for (const element of document.querySelectorAll(`.control[data-control-key="${key}"]`)) {
      element._update?.(value);
    }
  }

  function paintViewControls() {
    if (dom.viewLeaves) dom.viewLeaves.checked = !viewState.hideLeaves;
    if (dom.viewBranches) dom.viewBranches.checked = !viewState.hideBranches;
    if (dom.viewGround) dom.viewGround.checked = Boolean(getParams().groundProps);
    const visibilityChanged = viewState.hideLeaves || viewState.hideBranches || !getParams().groundProps;
    const active = visibilityChanged || viewState.shading !== 'natural' || autoRotate;
    dom.viewFab.classList.toggle('is-active', active);
    dom.viewFab.setAttribute('aria-label', active ? 'Expand view controls, custom view active' : 'Expand view controls');
    dom.viewRotate.setAttribute('aria-pressed', String(autoRotate));
    dom.viewVisibility?.classList.toggle('is-active', visibilityChanged);
    dom.viewShading?.classList.toggle('is-active', viewState.shading !== 'natural');
    for (const button of dom.viewShadingMenu?.querySelectorAll('[data-shading]') ?? []) {
      const active = button.dataset.shading === viewState.shading;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function setViewMenu(menu) {
    for (const [panel, trigger] of [
      [dom.viewVisibilityMenu, dom.viewVisibility],
      [dom.viewShadingMenu, dom.viewShading],
    ]) {
      if (!panel) continue;
      const open = panel === menu && panel.hidden;
      panel.hidden = !open;
      trigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  function closeViewMenus() {
    setViewMenu(null);
  }

  function setView(next) {
    viewState = { ...viewState, ...next };
    paintViewControls();
    onViewChange?.({ ...viewState });
  }

  paintViewControls();

  /* ---------------------------------------------------------- build panels */

  // Locks are editing preferences for this page, separate from the tree's values.
  const locks = new Set();
  const diceIcon = dom.seedDice.querySelector('svg').outerHTML;
  const lockIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
    <rect x="5" y="10" width="14" height="11" rx="2.5"/>
    <path d="M12 14v3"/>
    <path class="lock-clasp" d="M16 10V7a4 4 0 0 0-8 0v3"/>
    <path class="open-clasp" d="M16 10V6a4 4 0 0 0-8 0"/>
  </svg>`;

  function addVariationTools(panel, group) {
    const bar = document.createElement('div');
    bar.className = 'variation-bar';
    bar.innerHTML = `
      <button type="button" data-action="group" title="Randomize unlocked controls in this tab">${diceIcon} Randomize ${group.label}</button>
      <button type="button" data-action="unlock" aria-label="Unlock all ${group.label} controls">Unlock all</button>`;
    panel.prepend(bar);
    for (const control of panel.querySelectorAll('.control')) {
      const { label } = PARAM_META[control.dataset.controlKey];
      const actions = document.createElement('div');
      actions.className = 'variation-actions';
      actions.innerHTML = `
        <button type="button" data-action="roll" aria-label="Randomize ${label}" title="Randomize ${label}">${diceIcon}</button>
        <button type="button" data-action="lock" aria-label="Lock ${label} against randomization">${lockIcon}</button>`;
      const head = control.querySelector('.control-head');
      if (head) head.append(actions);
      else control.querySelector('.control-toggle').after(actions);
    }

    panel.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button || button.disabled) return;
      const key = button.closest('.control')?.dataset.controlKey;
      const keys = visibleKeys(panel);
      switch (button.dataset.action) {
        case 'lock':
          if (locks.has(key)) locks.delete(key);
          else locks.add(key);
          break;
        case 'unlock':
          for (const item of keys) locks.delete(item);
          break;
        case 'roll':
        case 'group':
          onRandomize(keys.filter((item) => (!key || item === key) && !locks.has(item)));
          dismissHint();
          return;
      }
      paintLocks(panel);
    });
  }

  function visibleKeys(panel) {
    return [...panel.querySelectorAll('.control:not([hidden])')].map((row) => row.dataset.controlKey);
  }

  function paintLocks(panel) {
    const keys = visibleKeys(panel);
    for (const key of keys) {
      const control = panel.querySelector(`[data-control-key="${key}"]`);
      const locked = locks.has(key);
      const lock = control.querySelector('[data-action="lock"]');
      lock.setAttribute('aria-pressed', String(locked));
      lock.title = locked ? 'Unlock for randomization' : 'Keep value when randomizing or using Surprise me';
      control.querySelector('[data-action="roll"]').disabled = locked;
    }
    panel.querySelector('[data-action="group"]').disabled = keys.every((key) => locks.has(key));
    panel.querySelector('[data-action="unlock"]').disabled = !keys.some((key) => locks.has(key));
  }

  for (const group of PARAM_GROUPS) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.role = 'tab';
    tab.id = `tab-${group.id}`;
    tab.dataset.tab = group.id;
    tab.textContent = group.label;
    tab.setAttribute('aria-selected', group.id === activeTab ? 'true' : 'false');
    tab.setAttribute('aria-controls', `panel-${group.id}`);
    tab.tabIndex = group.id === activeTab ? 0 : -1;
    tab.addEventListener('click', () => selectTab(group.id));
    dom.tabs.appendChild(tab);

    const panel = document.createElement('div');
    panel.id = `panel-${group.id}`;
    panel.dataset.panel = group.id;
    panel.hidden = group.id !== activeTab;
    const extra = group.deadwoodControls?.filter((key) => !group.controls.includes(key)) ?? [];
    const bambooExtra = group.bambooControls?.filter(key => !group.controls.includes(key)) ?? [];
    const cactusExtra = group.cactusControls?.filter(key => !group.controls.includes(key)) ?? [];
    const keys = [...Object.keys(group.modifiers ?? {}), ...(group.fantasyExtra ?? []), ...cactusExtra, ...(group.mangroveExtra ?? []), ...(group.bonsaiExtra ?? []), ...(group.baobabExtra ?? []), ...bambooExtra,
      ...(group.tropicalExtra ?? []), ...(group.floweringExtra ?? []), ...(group.fruitExtra ?? []), ...extra,
      ...group.controls, ...(group.palmControls ?? []), ...(group.deadwoodExtra ?? [])];
    for (const key of new Set(keys)) {
      panel.appendChild(makeControl(key));
    }
    if (group.randomizable) addVariationTools(panel, group);
    if (group.id === 'details') {
      const links = document.createElement('div');
      links.className = 'detail-links';
      for (const [key, tabId, label] of [
        ['season', 'scene', 'Winter snow'],
        ['blossomDensity', 'crown', 'Blossoms'],
        ['palmCoconuts', 'crown', 'Coconuts'],
      ]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.detailLink = key;
        button.textContent = `${label} ↗`;
        button.addEventListener('click', () => {
          selectTab(tabId);
          const target = key === 'season' && getParams().season === 'winter' ? 'snowCover' : key;
          const row = dom.paramPanel.querySelector(`[data-control-key="${target}"]`);
          row.querySelector('input, button')?.focus();
          row.scrollIntoView({ block: 'nearest' });
        });
        links.append(button);
      }
      panel.querySelector('.variation-bar').after(links);
    }
    dom.paramPanel.appendChild(panel);
  }

  function selectTab(id) {
    activeTab = id;
    for (const tab of dom.tabs.querySelectorAll('[role="tab"]')) {
      const selected = tab.dataset.tab === id;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of dom.paramPanel.querySelectorAll('[data-panel]')) {
      panel.hidden = panel.dataset.panel !== id;
    }
  }

  dom.tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const tabs = [...dom.tabs.querySelectorAll('[role="tab"]:not([hidden])')];
    const current = tabs.findIndex((tab) => tab.dataset.tab === activeTab);
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const next = (current + direction + tabs.length) % tabs.length;
    tabs[next].focus();
    selectTab(tabs[next].dataset.tab);
  });

  dom.panelReset.addEventListener('click', () => {
    onReset();
  });

  /* ---------------------------------------------------------- preset cards */

  const thumbnailRequests = new Set();

  /**
   * Built-in presets ship their art, and custom presets store a canvas capture.
   * This only fires for imported looks without art or a failed image request,
   * so it stays off the critical path and never runs during first paint.
   */
  function requestThumbnail(id, { immediate = false, force = false } = {}) {
    if (!id || thumbnailRequests.has(id) || !onThumbnailNeeded) return;
    thumbnailRequests.add(id);
    const run = () => {
      Promise.resolve(onThumbnailNeeded(id, { force })).catch(() => {});
    };
    if (immediate) run();
    else if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 1500);
  }

  function paintThumbnail(card, dataUrl) {
    const thumb = card.querySelector('.look-thumb');
    const image = card.querySelector('img');
    if (!thumb || !image || !dataUrl) return;
    thumb.classList.remove('is-ready');
    image.onload = () => thumb.classList.add('is-ready');
    image.onerror = () => {
      image.onerror = null;
      image.removeAttribute('src');
      thumb.classList.remove('is-ready');
      requestThumbnail(card.dataset.preset, { immediate: true, force: true });
    };
    image.src = dataUrl;
  }

  function makePresetCard(preset) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'look-card';
    button.dataset.preset = preset.id;
    button.dataset.species = preset.species;
    button.title = preset.blurb;
    button.setAttribute('role', 'listitem');
    button.innerHTML = `
      <span class="look-thumb" style="--tone:${preset.tone}">
        <span class="look-fallback">${LEAF_ICON}</span>
        <img alt="" draggable="false" decoding="async" />
      </span>
      <span class="look-name">${preset.name}</span>
    `;
    if (preset.thumbnail) paintThumbnail(button, preset.thumbnail);
    else requestThumbnail(preset.id);
    button.addEventListener('click', () => {
      onPresetSelect(preset.id);
      dismissHint();
    });
    return button;
  }

  for (const preset of PRESETS) {
    dom.presetRail.appendChild(makePresetCard(preset));
  }

  function setActiveSpecies(id) {
    const next = SPECIES.some(group => group.id === id) ? id : 'broadleaf';
    activeSpecies = next;
    for (const chip of dom.speciesChips?.querySelectorAll('[data-species]') ?? []) {
      const active = chip.dataset.species === next;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-selected', active ? 'true' : 'false');
      chip.tabIndex = active ? 0 : -1;
    }
    for (const card of dom.presetRail.querySelectorAll('.look-card[data-preset]')) {
      card.hidden = !card.classList.contains('is-custom') && card.dataset.species !== next;
    }
  }

  for (const species of SPECIES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'species-chip';
    chip.dataset.species = species.id;
    chip.setAttribute('role', 'tab');
    chip.setAttribute('aria-selected', species.id === activeSpecies ? 'true' : 'false');
    chip.title = species.blurb;
    chip.textContent = species.label;
    chip.addEventListener('click', () => {
      if (species.id === activeSpecies) return;
      setActiveSpecies(species.id);
      onSpeciesSelect?.(species.id);
      dismissHint();
    });
    dom.speciesChips?.appendChild(chip);
  }
  setActiveSpecies(activeSpecies);

  const surprise = document.createElement('button');
  surprise.type = 'button';
  surprise.className = 'look-card surprise';
  surprise.title = 'Generate a new variation';
  surprise.setAttribute('role', 'listitem');
  surprise.innerHTML = `
    <span class="look-thumb surprise-thumb">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="4.5" stroke="currentColor" stroke-width="1.6"/>
        <circle cx="9" cy="9" r="1.2" fill="currentColor"/>
        <circle cx="15" cy="15" r="1.2" fill="currentColor"/>
        <circle cx="15" cy="9" r="1.2" fill="currentColor"/>
        <circle cx="9" cy="15" r="1.2" fill="currentColor"/>
      </svg>
    </span>
    <span class="look-name">Surprise me</span>
  `;
  surprise.addEventListener('click', () => {
    onSurprise(locks);
    dismissHint();
  });
  dom.presetRail.appendChild(surprise);

  let customPresets = [];

  function makeCustomCard(preset) {
    const slot = document.createElement('div');
    slot.className = 'look-slot';
    slot.dataset.customId = preset.id;

    const card = makePresetCard(preset);
    card.classList.add('is-custom');

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'look-delete';
    remove.title = 'Delete preset';
    remove.setAttribute('aria-label', `Delete ${preset.name}`);
    remove.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="m7 7 10 10M17 7 7 17" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
      </svg>
    `;
    remove.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      requestDeletePreset(preset);
    });

    slot.append(card, remove);
    return slot;
  }

  function setCustomPresets(list) {
    customPresets = Array.isArray(list) ? list : [];
    for (const slot of dom.presetRail.querySelectorAll('.look-slot')) slot.remove();
    for (const preset of customPresets) {
      dom.presetRail.insertBefore(makeCustomCard(preset), surprise);
    }
  }

  function setActivePreset(id) {
    for (const card of dom.presetRail.querySelectorAll('[data-preset]')) {
      card.classList.toggle('is-active', card.dataset.preset === id);
    }
  }

  function setPresetThumbnail(id, dataUrl) {
    const card = dom.presetRail.querySelector(`[data-preset="${id}"]`);
    if (!card) return;
    paintThumbnail(card, dataUrl);
  }

  function markCustom() {
    dom.presetRail.querySelector('[data-preset].is-active')?.classList.remove('is-active');
  }

  /* ------------------------------------------------------------ seed logic */

  function setSeedValue(seed, { record = true } = {}) {
    const sanitized = sanitizeSeed(seed);
    dom.seedInput.value = sanitized;
    if (record && seedHistory[seedIndex] !== sanitized) {
      seedHistory = seedHistory.slice(0, seedIndex + 1);
      seedHistory.push(sanitized);
      seedIndex = seedHistory.length - 1;
    }
  }

  function requestSeed(seed, { record = true } = {}) {
    const sanitized = sanitizeSeed(seed);
    dom.seedInput.value = sanitized;
    if (record) {
      if (seedHistory[seedIndex] !== sanitized) {
        seedHistory = seedHistory.slice(0, seedIndex + 1);
        seedHistory.push(sanitized);
        seedIndex = seedHistory.length - 1;
      }
    }
    onSeedChange(sanitized);
    dismissHint();
  }

  function stepSeed(direction) {
    const next = seedIndex + direction;
    if (next < 0 || next >= seedHistory.length) {
      showToast(direction < 0 ? 'No earlier seed' : 'No later seed');
      return;
    }
    seedIndex = next;
    dom.seedInput.value = seedHistory[seedIndex];
    onSeedChange(seedHistory[seedIndex]);
  }

  dom.seedDice.addEventListener('click', () => {
    requestSeed(randomSeed());
  });

  dom.seedAgain.addEventListener('click', () => {
    dom.seedAgain.animate(
      [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
      { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    onRegenerate();
  });

  dom.seedInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      dom.seedInput.blur();
    } else if (event.key === 'Escape') {
      dom.seedInput.value = getParams().seed;
      dom.seedInput.blur();
    }
  });

  dom.seedInput.addEventListener('blur', () => {
    const next = sanitizeSeed(dom.seedInput.value);
    if (next !== getParams().seed) requestSeed(next);
    else dom.seedInput.value = next;
  });

  /* ------------------------------------------------------------- chrome ops */

  dom.shareButton.addEventListener('click', async () => {
    try {
      const url = await onShare();
      await copyText(url);
      showToast('Share link copied');
    } catch (error) {
      showToast(error?.message || 'Could not copy the link', true);
    }
  });

  function setTheme(nextTheme, { notify = true } = {}) {
    theme = nextTheme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#141612' : '#e8e7e3');
    dom.themeButton?.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    for (const paintSwatch of themeSwatchUpdates) paintSwatch();
    try {
      localStorage.setItem('canopytree-theme', theme);
    } catch {
      /* storage can be unavailable */
    }
    if (notify) onThemeChange?.(theme);
  }

  dom.themeButton.addEventListener('click', () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  });

  dom.savePresetButton?.addEventListener('click', () => openSavePreset());
  dom.importPresetButton?.addEventListener('click', () => dom.presetFileInput?.click());
  dom.presetFileInput?.addEventListener('change', handlePresetFile);

  dom.exportButton.addEventListener('click', () => {
    openExport();
  });

  dom.helpButton.addEventListener('click', () => {
    openHelp();
  });

  function setViewCollapsed(collapsed, { focus = false } = {}) {
    dom.viewControls?.classList.toggle('is-collapsed', collapsed);
    dom.viewFab.setAttribute('aria-expanded', String(!collapsed));
    // `inert` keeps the off-stage rail out of the tab order without using
    // visibility, which would suppress the slide transition on expand.
    if (dom.viewControls) dom.viewControls.inert = collapsed;
    if (dom.viewFab) dom.viewFab.inert = !collapsed;
    if (dom.viewCollapse) {
      const label = collapsed ? 'Expand view controls' : 'Collapse view controls';
      dom.viewCollapse.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      dom.viewCollapse.setAttribute('aria-label', label);
      dom.viewCollapse.setAttribute('title', label);
    }
    if (collapsed) closeViewMenus();
    if (focus) {
      try {
        localStorage.setItem('canopytree-view-collapsed', collapsed ? '1' : '0');
      } catch {
        /* storage can be unavailable */
      }
      requestAnimationFrame(() => {
        (collapsed ? dom.viewFab : dom.viewVisibility)?.focus({ preventScroll: true });
      });
    }
  }

  dom.viewCollapse?.addEventListener('click', () => {
    setViewCollapsed(!dom.viewControls?.classList.contains('is-collapsed'), { focus: true });
  });

  dom.viewFab?.addEventListener('click', () => {
    setViewCollapsed(false, { focus: true });
  });

  let viewCollapsed = true;
  try {
    viewCollapsed = localStorage.getItem('canopytree-view-collapsed') !== '0';
  } catch {
    /* storage can be unavailable */
  }
  setViewCollapsed(viewCollapsed);

  function fitTree() {
    closeViewMenus();
    frameHandler?.();
  }

  function toggleTurntable() {
    closeViewMenus();
    autoRotate = !autoRotate;
    onToggleTurntable?.(autoRotate);
    paintViewControls();
    showToast(autoRotate ? 'Turntable on' : 'Turntable off');
  }

  dom.viewFit.addEventListener('click', fitTree);
  dom.viewRotate.addEventListener('click', toggleTurntable);

  dom.viewVisibility?.addEventListener('click', (event) => {
    event.stopPropagation();
    setViewMenu(dom.viewVisibilityMenu);
  });
  dom.viewShading?.addEventListener('click', (event) => {
    event.stopPropagation();
    setViewMenu(dom.viewShadingMenu);
  });

  dom.viewLeaves?.addEventListener('change', () => {
    setView({ hideLeaves: !dom.viewLeaves.checked });
  });
  dom.viewBranches?.addEventListener('change', () => {
    setView({ hideBranches: !dom.viewBranches.checked });
  });
  dom.viewGround?.addEventListener('change', () => {
    onParamChange('groundProps', dom.viewGround.checked, 'commit');
    paintViewControls();
  });
  dom.viewShadingMenu?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-shading]');
    if (!button) return;
    setView({ shading: button.dataset.shading });
    closeViewMenus();
    dom.viewShading?.focus({ preventScroll: true });
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.view-controls')) closeViewMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openTrigger = !dom.viewVisibilityMenu?.hidden
      ? dom.viewVisibility
      : !dom.viewShadingMenu?.hidden
        ? dom.viewShading
        : null;
    if (!openTrigger) return;
    closeViewMenus();
    openTrigger.focus({ preventScroll: true });
  });

  dom.looksCollapse?.addEventListener('click', () => setLooksCollapsed(!looksCollapsed));
  setLooksCollapsed(looksCollapsed);

  dom.panelClose.addEventListener('click', () => setPanelCollapsed(true));
  dom.tuneFab.addEventListener('click', () => setPanelCollapsed(false));
  dom.mobileScrim.addEventListener('click', closeMobilePanel);

  dom.reveal.addEventListener('click', () => setUIHidden(false));

  // Apply the remembered collapse state before the entrance animation settles.
  document.body.classList.toggle('panel-collapsed', panelCollapsed);
  dom.panel.addEventListener('animationend', (event) => {
    if (event.target === dom.panel && event.animationName === 'rise-in') {
      dom.panel.classList.add('panel-entered');
    }
  });

  function setLooksCollapsed(collapsed) {
    looksCollapsed = collapsed;
    dom.looks?.classList.toggle('is-collapsed', collapsed);
    const label = collapsed ? 'Expand looks' : 'Collapse looks';
    dom.looksCollapse?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    dom.looksCollapse?.setAttribute('aria-label', label);
    if (dom.looksCollapse) dom.looksCollapse.title = label;
    try {
      localStorage.setItem('canopytree-looks-collapsed', collapsed ? '1' : '0');
    } catch {
      /* storage can be unavailable */
    }
    window.dispatchEvent(new Event('canopytree:layout'));
  }

  function toggleLooksRail() {
    // M is also the way back from the hidden-interface mode: reveal the chrome
    // and expand the rail instead of collapsing something the user cannot see.
    if (uiHidden) {
      setUIHidden(false);
      setLooksCollapsed(false);
      dom.looksCollapse?.focus({ preventScroll: true });
      return;
    }
    setLooksCollapsed(!looksCollapsed);
    dom.looksCollapse?.focus({ preventScroll: true });
  }

  function setPanelCollapsed(collapsed) {
    if (!sidePanelQuery.matches) {
      if (collapsed) closeMobilePanel();
      else openMobilePanel();
      return;
    }
    document.body.classList.toggle('panel-collapsed', collapsed);
    try {
      localStorage.setItem('canopytree-panel-collapsed', collapsed ? '1' : '0');
    } catch {
      /* storage can be unavailable */
    }
    if (!collapsed) {
      requestAnimationFrame(() => dom.panelClose.focus({ preventScroll: true }));
    } else {
      requestAnimationFrame(() => dom.tuneFab.focus({ preventScroll: true }));
    }
  }

  function togglePanel() {
    // N is also the way back from the hidden-interface mode: show the chrome
    // and open the panel instead of toggling a panel the user cannot see.
    if (uiHidden) {
      setUIHidden(false);
      if (sidePanelQuery.matches) setPanelCollapsed(false);
      else openMobilePanel();
      return;
    }
    if (sidePanelQuery.matches) {
      setPanelCollapsed(!document.body.classList.contains('panel-collapsed'));
    } else if (document.body.classList.contains('panel-open')) {
      closeMobilePanel();
    } else {
      openMobilePanel();
    }
  }

  function openMobilePanel() {
    document.body.classList.add('panel-open');
    document.body.classList.remove('panel-collapsed');
    try {
      localStorage.setItem('canopytree-panel-collapsed', '0');
    } catch {
      /* storage can be unavailable */
    }
    dom.panelScroll.scrollTop = 0;
    requestAnimationFrame(() => {
      dom.panelClose.focus({ preventScroll: true });
    });
  }

  function closeMobilePanel() {
    document.body.classList.remove('panel-open');
  }

  function setUIHidden(hidden, { notify = true } = {}) {
    uiHidden = hidden;
    // Entrance animations use fill modes that can pin opacity while running or in
    // a background tab. Kill them on first hide so H always clears the chrome.
    if (hidden) {
      for (const element of [
        document.getElementById('topbar'),
        dom.panel,
        dom.looks,
      ]) {
        if (element) element.style.animation = 'none';
      }
    }
    document.body.classList.toggle('ui-hidden', hidden);
    dom.reveal.hidden = !hidden;
    if (notify) onToggleHidden?.(hidden);
    if (!hidden) dismissHint();
  }

  /* ------------------------------------------------------------------ hint */

  function dismissHint() {
    if (!dom.hint) return;
    dom.hint.classList.add('is-hidden');
    if (hintTimer) {
      clearTimeout(hintTimer);
      hintTimer = null;
    }
  }

  hintTimer = setTimeout(dismissHint, 10000);
  // Let the hint stay readable while the user starts orbiting. The first canvas
  // interaction starts a five-second grace period instead of hiding it instantly.
  document.getElementById('viewport').addEventListener(
    'pointerdown',
    () => {
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(dismissHint, 5000);
    },
    { once: true },
  );

  /* --------------------------------------------------------------- overlays */

  function openOverlay(modal, { onClose } = {}) {
    closeOverlay();
    const previousFocus = document.activeElement;
    const scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.appendChild(modal);
    dom.modalRoot.append(scrim, wrap);

    const close = () => {
      if (activeOverlay?.closing) return;
      activeOverlay.closing = true;
      document.removeEventListener('keydown', onOverlayKeydown, true);
      scrim.remove();
      wrap.remove();
      activeOverlay = null;
      onClose?.();
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus({ preventScroll: true });
      }
    };

    const onOverlayKeydown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = [
        ...modal.querySelectorAll(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => element.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    activeOverlay = { close, wrap, scrim };
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', onOverlayKeydown, true);
    requestAnimationFrame(() => {
      const focusTarget = modal.querySelector('[data-autofocus]') || modal.querySelector('button');
      focusTarget?.focus({ preventScroll: true });
    });
  }

  function closeOverlay() {
    activeOverlay?.close?.();
  }

  function modalHeader(eyebrow, title, subtitle) {
    const head = document.createElement('div');
    head.className = 'modal-head';
    head.innerHTML = `
      <div>
        <p class="eyebrow">${eyebrow}</p>
        <h3>${title}</h3>
        ${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ''}
      </div>
      <button class="icon-button" type="button" data-close aria-label="Close dialog">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
        </svg>
      </button>
    `;
    return head;
  }

  function openHelp() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'help-title');

    const header = modalHeader('Guide', 'Make it yours', 'A quick map of the studio and its shortcuts.');
    header.querySelector('h3').id = 'help-title';
    modal.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'help-grid';
    const rows = [
      ['Orbit the tree', ['Drag']],
      ['Pan the view', ['Right-drag']],
      ['Zoom in / out', ['Scroll']],
      ['Regenerate same seed', ['R']],
      ['New seed', ['S']],
      ['Frame the tree', ['F']],
      ['Hide the interface', ['H']],
      ['Customize panel', ['N']],
      ['Looks rail', ['M']],
      ['Hide leaves', ['L']],
      ['Hide branches', ['B']],
      ['Gray shading', ['G']],
      ['Wireframe', ['W']],
      ['Switch looks (0 for tenth)', ['1', '–', '9', '0']],
      ['Turntable', ['T']],
      ['Seed history', ['Alt', '← / →']],
    ];
    for (const [label, keys] of rows) {
      const row = document.createElement('div');
      row.className = 'help-row';
      const text = document.createElement('span');
      text.textContent = label;
      const keyWrap = document.createElement('span');
      keyWrap.className = 'keys';
      for (const key of keys) {
        const kbd = document.createElement('kbd');
        kbd.textContent = key;
        keyWrap.appendChild(kbd);
      }
      row.append(text, keyWrap);
      grid.appendChild(row);
    }
    modal.appendChild(grid);

    const note = document.createElement('div');
    note.className = 'help-note';
    note.textContent =
      `Explore ${PRESETS.length} presets across ${SPECIES.length} families above the Looks rail. Try Deadwood → Moss Hollow, then adjust Limbs → Breakage or add Leaf buds under Leaves. The same seed and settings reproduce your tree. Share copies a link; Export downloads a PNG or GLB. Hidden branches, hidden leaves, preview shading and the voxel grid stay out of exports.`;
    modal.appendChild(note);

    const links = document.createElement('div');
    links.className = 'help-links';
    links.innerHTML = `
      <a class="soft-button help-link" href="https://github.com/SleakDev/CanopyTree" target="_blank" rel="noreferrer noopener">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.2c-5.4 0-9.8 4.4-9.8 9.8 0 4.3 2.8 8 6.7 9.3.5.1.7-.2.7-.5v-1.7c-2.7.6-3.3-1.2-3.3-1.2-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 0 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.5-1.1-4.5-4.9 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.3 9.3 0 0 1 4.9 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.8-2.3 4.6-4.5 4.9.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5a9.8 9.8 0 0 0 6.7-9.3c0-5.4-4.4-9.8-9.8-9.8Z" fill="currentColor"/>
        </svg>
        <span>Source on GitHub</span>
      </a>
    `;
    modal.appendChild(links);

    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) closeOverlay();
    });

    openOverlay(modal);
  }

  // Website links may suggest formats but never trigger a download on load.
  function openDownloads(options) {
    const modal = document.createElement('div');
    modal.className = 'modal modal-compact';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'downloads-title');
    const header = modalHeader('CanopyTree MCP', 'Your tree is ready', 'Choose a file to download or close this dialog to edit the tree.');
    header.querySelector('h3').id = 'downloads-title';
    modal.append(header);
    const labels = {
      png: `PNG · ${options.width} × ${options.height}${options.transparent ? ' · transparent' : ''}`,
      glb: `GLB · ${options.animated ? '12 s wind loop' : 'static model'}`,
      json: 'JSON · editable preset',
    };
    for (const format of options.formats) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `${format === options.formats[0] ? 'primary-button' : 'soft-button'} wide-button`;
      button.textContent = labels[format];
      button.addEventListener('click', async () => {
        const params = getParams();
        const name = `canopytree-${params.seed}`;
        for (const item of modal.querySelectorAll('.wide-button')) item.disabled = true;
        button.textContent = 'Preparing…';
        try {
          if (format === 'json') {
            const data = serializePresets([{ name: params.seed, params }]);
            downloadBlob(new Blob([data], { type: 'application/json' }), `${name}.canopytree.json`);
          } else {
            const file = await onExport(format, { ...options, center: true });
            if (format === 'png') downloadDataUrl(file, `${name}.png`);
            else downloadBlob(file, `${name}.glb`);
          }
        } catch (error) {
          showToast(error.message || 'Export failed', true);
        } finally {
          button.textContent = labels[format];
          for (const item of modal.querySelectorAll('.wide-button')) item.disabled = false;
        }
      });
      modal.append(button);
    }
    modal.querySelector('[data-close]').addEventListener('click', closeOverlay);
    openOverlay(modal);
  }

  function openExport() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'export-title');

    const header = modalHeader('Export', 'Take it with you', 'Rendered from the current camera angle, or centered on the tree.');
    header.querySelector('h3').id = 'export-title';
    modal.appendChild(header);

    let format = 'png';
    let orientation = 'square';
    let framing = 'current';
    let sizeIndex = 1;
    let transparent = false;
    let windAnimation = false;
    let busy = false;

    const formatBlock = document.createElement('div');
    formatBlock.className = 'segmented export-format';
    formatBlock.innerHTML = `
      <button type="button" data-format="png" class="is-active">PNG image</button>
      <button type="button" data-format="glb">3D model</button>
    `;
    modal.appendChild(formatBlock);

    const pngBlock = document.createElement('div');
    pngBlock.dataset.section = 'png';
    pngBlock.innerHTML = `
      <div class="option-block">
        <div class="option-label"><span>Shape</span><span class="small-note">Fixed output</span></div>
        <div class="segmented" data-orientation-group>
          <button type="button" data-orientation="view">Match view</button>
          <button type="button" data-orientation="square" class="is-active">Square</button>
          <button type="button" data-orientation="wide">16:9</button>
        </div>
      </div>
      <div class="option-block">
        <div class="option-label"><span>Framing</span><span class="small-note">PNG only</span></div>
        <div class="segmented" data-framing-group>
          <button type="button" data-framing="current" class="is-active">Current view</button>
          <button type="button" data-framing="center">Center tree</button>
        </div>
      </div>
      <div class="option-block">
        <div class="option-label"><span>Resolution</span><span class="small-note" data-size-note></span></div>
        <div class="segmented" data-size-group>
          <button type="button" data-size="0">1K</button>
          <button type="button" data-size="1" class="is-active">2K</button>
          <button type="button" data-size="2">4K</button>
        </div>
      </div>
      <div class="option-block">
        <div class="option-label">
          <span>Transparent background</span>
          <button class="switch" type="button" role="switch" aria-checked="false" aria-label="Transparent background"></button>
        </div>
      </div>
    `;
    modal.appendChild(pngBlock);

    const glbBlock = document.createElement('div');
    glbBlock.dataset.section = 'glb';
    glbBlock.hidden = true;
    glbBlock.innerHTML = `
      <div class="option-block">
        <div class="option-label"><span>Geometry</span><span class="small-note">${stats.snow ? 'Snow mesh included' : stats.leaves ? 'Leaf instances baked' : 'Wood only'}</span></div>
        <p class="modal-sub" style="margin-top:0">Textured wood${stats.leaves ? ' and foliage' : ''} for Blender, Unity, or three.js.${stats.blossoms ? ` Includes ${numberFormat.format(stats.blossoms)} blossoms and their stems. Falling petals are omitted.` : ''}</p>
      </div>
      <div class="option-block">
        <div class="option-label">
          <span>Wind animation</span>
          <button class="switch" type="button" role="switch" aria-checked="false" aria-label="Wind animation"></button>
        </div>
        <p class="modal-sub" data-wind-note style="margin-top:0">Off by default: the model stays static. Turning it on adds a skinned 12 s loop and several megabytes, roughly 8 MB on a dense tree.</p>
      </div>
    `;
    modal.appendChild(glbBlock);

    const summary = document.createElement('div');
    summary.className = 'export-summary';
    modal.appendChild(summary);

    const progress = document.createElement('div');
    progress.className = 'export-progress';
    progress.innerHTML = '<span></span>';
    modal.appendChild(progress);

    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'primary-button wide-button';
    action.dataset.autofocus = '';
    action.textContent = 'Download PNG';
    modal.appendChild(action);

    const fine = document.createElement('p');
    fine.className = 'fine-print';
    fine.textContent = 'PNG renders at a fixed pixel size. Square and 16:9 keep the tree vertically framed; Match view uses the current viewport aspect. Center tree frames the tree like the F key, then restores your live view. Exports freeze the wind at rest, so the same seed always renders the same image. GLB contains the tree only, not the studio floor; wind animation is an optional skinned loop.';
    modal.appendChild(fine);

    const viewportSize = () => {
      const viewport = document.getElementById('viewport');
      return {
        width: Math.max(1, viewport.clientWidth),
        height: Math.max(1, viewport.clientHeight),
      };
    };

    const viewWidths = [1024, 2048, 4096];
    const squareSizes = [1024, 2048, 4096];
    const wideSizes = [[1920, 1080], [2560, 1440], [3840, 2160]];

    const outputSize = () => {
      if (orientation === 'view') {
        const viewport = viewportSize();
        const width = viewWidths[sizeIndex];
        return {
          width,
          height: Math.max(1, Math.round((width * viewport.height) / viewport.width)),
        };
      }
      if (orientation === 'wide') {
        const [width, height] = wideSizes[sizeIndex];
        return { width, height };
      }
      const width = squareSizes[sizeIndex];
      return { width, height: width };
    };

    const sizeLabels = () => (orientation === 'wide' ? ['1080p', '1440p', '4K'] : ['1K', '2K', '4K']);

    const updateSummary = () => {
      if (format === 'png') {
        const { width, height } = outputSize();
        summary.innerHTML = `<span>Output</span><strong>${numberFormat.format(width)} × ${numberFormat.format(height)} px${framing === 'center' ? ' · centered' : ''}</strong>`;
      } else {
        const windLabel = windAnimation ? 'animated 12 s loop' : 'static pose';
        const branchLabel = stats.foliageLabel === 'fronds' ? 'single trunk' : `${numberFormat.format(stats.branches)} limbs`;
        const model = stats.stems ? stemLabel(stats.stems) : `${numberFormat.format(stats.leaves)} ${stats.foliageLabel} · ${branchLabel}`;
        summary.innerHTML = `<span>Model</span><strong>${model} · ${windLabel}</strong>`;
      }
    };

    const updatePngControls = () => {
      const labels = sizeLabels();
      for (const button of pngBlock.querySelectorAll('[data-orientation]')) {
        button.classList.toggle('is-active', button.dataset.orientation === orientation);
      }
      for (const button of pngBlock.querySelectorAll('[data-framing]')) {
        button.classList.toggle('is-active', button.dataset.framing === framing);
      }
      for (const button of pngBlock.querySelectorAll('[data-size]')) {
        const index = Number(button.dataset.size);
        button.textContent = labels[index];
        button.classList.toggle('is-active', index === sizeIndex);
      }
      const note = pngBlock.querySelector('[data-size-note]');
      if (note) {
        note.textContent = orientation === 'view' ? 'View aspect' : orientation === 'wide' ? '16:9' : '1:1';
      }
      updateSummary();
    };

    const updateFormat = () => {
      pngBlock.hidden = format !== 'png';
      glbBlock.hidden = format !== 'glb';
      for (const button of formatBlock.querySelectorAll('[data-format]')) {
        button.classList.toggle('is-active', button.dataset.format === format);
      }
      action.textContent = format === 'png' ? 'Download PNG' : 'Download 3D model';
      updateSummary();
    };

    formatBlock.addEventListener('click', (event) => {
      const button = event.target.closest('[data-format]');
      if (!button || busy) return;
      format = button.dataset.format;
      updateFormat();
    });

    pngBlock.querySelector('[data-orientation-group]').addEventListener('click', (event) => {
      const button = event.target.closest('[data-orientation]');
      if (!button || busy) return;
      orientation = button.dataset.orientation;
      updatePngControls();
    });

    pngBlock.querySelector('[data-framing-group]').addEventListener('click', (event) => {
      const button = event.target.closest('[data-framing]');
      if (!button || busy) return;
      framing = button.dataset.framing;
      updatePngControls();
    });

    pngBlock.querySelector('[data-size-group]').addEventListener('click', (event) => {
      const button = event.target.closest('[data-size]');
      if (!button || busy) return;
      sizeIndex = Number(button.dataset.size);
      updatePngControls();
    });

    const transparentSwitch = pngBlock.querySelector('.switch');
    transparentSwitch.addEventListener('click', () => {
      if (busy) return;
      transparent = !transparent;
      transparentSwitch.classList.toggle('is-on', transparent);
      transparentSwitch.setAttribute('aria-checked', transparent ? 'true' : 'false');
    });

    const windSwitch = glbBlock.querySelector('.switch');
    const windNote = glbBlock.querySelector('[data-wind-note]');
    const windStrength = Number(getParams().wind) || 0;
    if (windStrength <= 0) {
      windSwitch.disabled = true;
      windSwitch.setAttribute('aria-disabled', 'true');
      windNote.textContent = 'Wind is at zero. Raise it in the Scene tab to animate the model.';
    } else {
      windSwitch.addEventListener('click', () => {
        if (busy) return;
        windAnimation = !windAnimation;
        windSwitch.classList.toggle('is-on', windAnimation);
        windSwitch.setAttribute('aria-checked', windAnimation ? 'true' : 'false');
        updateSummary();
      });
    }

    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) closeOverlay();
    });

    action.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      action.disabled = true;
      action.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.8v10.4m0 0 4-4m-4 4-4-4M5 16.5v2.2A1.8 1.8 0 0 0 6.8 20.5h10.4a1.8 1.8 0 0 0 1.8-1.8v-2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Preparing…</span>';
      progress.classList.add('is-visible');
      try {
        const seed = sanitizeSeed(getParams().seed);
        const stamp = new Date().toISOString().slice(0, 10);
        if (format === 'png') {
          const dimensions = outputSize();
          const dataUrl = await onExport('png', {
            width: dimensions.width,
            height: dimensions.height,
            transparent,
            center: framing === 'center',
          });
          const filename = `canopytree-${seed}-${stamp}.png`;
          downloadDataUrl(dataUrl, filename);
          showToast(`PNG saved · ${dimensions.width} × ${dimensions.height}`);
        } else {
          const blob = await onExport('glb', { animated: windAnimation });
          const filename = `canopytree-${seed}-${stamp}.glb`;
          downloadBlob(blob, filename);
          showToast(windAnimation ? 'Animated 3D model saved' : '3D model saved');
        }
      } catch (error) {
        console.error(error);
        showToast(error?.message || 'Export failed', true);
      } finally {
        busy = false;
        action.disabled = false;
        action.innerHTML = format === 'png' ? 'Download PNG' : 'Download 3D model';
        progress.classList.remove('is-visible');
      }
    });

    updatePngControls();
    openOverlay(modal);
  }

  /* ---------------------------------------------------------- preset tools */

  function defaultPresetName() {
    const seed = getParams()?.seed ?? '';
    const words = seed.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!words) return 'My look';
    return words.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()).slice(0, 42);
  }

  function openSavePreset() {
    const modal = document.createElement('div');
    modal.className = 'modal modal-compact';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'save-preset-title');

    const header = modalHeader(
      'Preset',
      'Save this look',
      'Keeps the seed, shape, foliage, and scene settings together.',
    );
    header.querySelector('h3').id = 'save-preset-title';
    modal.appendChild(header);

    const form = document.createElement('form');
    form.className = 'preset-form';
    form.innerHTML = `
      <label class="preset-field">
        <span>Name</span>
        <input type="text" name="preset-name" maxlength="42" autocomplete="off" spellcheck="false" data-autofocus />
      </label>
      <p class="preset-hint">Stored in this browser. Download the JSON to move it to another device or share it.</p>
      <p class="preset-error" role="alert" hidden></p>
      <div class="preset-actions">
        <button class="soft-button" type="button" data-download>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M12 3.8v10.6m0 0 4-4m-4 4-4-4M5 16.6v2.1a1.8 1.8 0 0 0 1.8 1.8h10.4a1.8 1.8 0 0 0 1.8-1.8v-2.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>Download JSON</span>
        </button>
        <button class="primary-button" type="submit">Save preset</button>
      </div>
    `;
    modal.appendChild(form);

    const input = form.querySelector('input');
    const error = form.querySelector('.preset-error');
    const saveButton = form.querySelector('[type="submit"]');
    const downloadButton = form.querySelector('[data-download]');
    input.value = defaultPresetName();
    let busy = false;

    const submit = async (download) => {
      if (busy) return;
      const name = input.value.trim();
      if (!name) {
        error.textContent = 'Give the look a name first.';
        error.hidden = false;
        input.focus();
        return;
      }
      busy = true;
      saveButton.disabled = true;
      downloadButton.disabled = true;
      try {
        if (!onSavePreset) throw new Error('Saving is unavailable right now.');
        await onSavePreset(name, { download });
        closeOverlay();
        dismissHint();
        showToast(download ? 'Preset saved and downloaded' : 'Preset saved');
      } catch (err) {
        error.textContent = err?.message || 'Could not save the preset.';
        error.hidden = false;
        busy = false;
        saveButton.disabled = false;
        downloadButton.disabled = false;
      }
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submit(false);
    });
    downloadButton.addEventListener('click', () => submit(true));
    input.addEventListener('input', () => {
      error.hidden = true;
    });
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) closeOverlay();
    });

    openOverlay(modal);
    requestAnimationFrame(() => input.select());
  }

  function requestDeletePreset(preset) {
    const modal = document.createElement('div');
    modal.className = 'modal modal-compact';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'delete-preset-title');

    const header = modalHeader(
      'Library',
      'Delete this look?',
      `“${preset.name}” will be removed from this browser. A downloaded JSON copy will still import back.`,
    );
    header.querySelector('h3').id = 'delete-preset-title';
    modal.appendChild(header);

    const actions = document.createElement('div');
    actions.className = 'preset-actions';
    actions.innerHTML = `
      <button class="soft-button" type="button" data-cancel>Cancel</button>
      <button class="danger-button" type="button" data-confirm>Delete preset</button>
    `;
    modal.appendChild(actions);

    actions.querySelector('[data-cancel]').addEventListener('click', closeOverlay);
    actions.querySelector('[data-confirm]').addEventListener('click', () => {
      onDeletePreset?.(preset.id);
      closeOverlay();
      showToast(`Deleted “${preset.name}”`);
    });
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-close]')) closeOverlay();
    });

    openOverlay(modal);
  }

  async function handlePresetFile() {
    const file = dom.presetFileInput?.files?.[0];
    if (dom.presetFileInput) dom.presetFileInput.value = '';
    if (!file || !onImportPresets) return;
    if (dom.importPresetButton) dom.importPresetButton.disabled = true;
    try {
      const added = await onImportPresets(file);
      const count = Array.isArray(added) ? added.length : 0;
      dismissHint();
      if (!count) {
        showToast('No presets were found in that file', true);
      } else if (count === 1) {
        showToast(`Imported “${added[0].name}”`);
      } else {
        showToast(`Imported ${count} presets`);
      }
    } catch (error) {
      showToast(error?.message || 'Could not import that file', true);
    } finally {
      if (dom.importPresetButton) dom.importPresetButton.disabled = false;
    }
  }

  /* ---------------------------------------------------------------- toasts */

  function showToast(message, isError = false) {
    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' is-error' : ''}`;
    toast.innerHTML = isError
      ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.5v5.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19.5 6.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const text = document.createElement('span');
    text.textContent = message;
    toast.appendChild(text);
    dom.toastRoot.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 260);
    }, 2400);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
  }

  function downloadDataUrl(dataUrl, filename) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Large GLBs can take a while to stream; revoking too early can abort the
    // download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* ----------------------------------------------------------------- state */

  function syncSeasonControls({ season }) {
    document.querySelector('[data-control-key="seasonProgress"]').hidden = season === 'original';
    document.querySelector('[data-control-key="snowCover"]').hidden = season !== 'winter';
  }

  function syncPotControls({ species, planter }) {
    const panel = document.getElementById('panel-details');
    for (const key of ['potShape', 'potHue', 'potDepth']) {
      panel.querySelector(`[data-control-key="${key}"]`).hidden = species !== 'bonsai' || !planter;
    }
    paintLocks(panel);
  }

  function syncParams(params, presetId) {
    for (const key of Object.keys(PARAM_META)) {
      updateState(key, params[key]);
    }
    for (const group of PARAM_GROUPS) {
      const panel = document.getElementById(`panel-${group.id}`);
      const keys = controlsForSpecies(group, params.species, params);
      const tab = document.getElementById(`tab-${group.id}`);
      tab.hidden = keys.length === 0;
      if (tab.hidden && activeTab === group.id) selectTab('trunk');
      for (const control of panel.querySelectorAll('.control')) {
        control.hidden = !keys.includes(control.dataset.controlKey);
      }
      if (group.randomizable) paintLocks(panel);
    }
    syncSeasonControls(params);
    syncPotControls(params);
    for (const link of dom.paramPanel.querySelectorAll('[data-detail-link]')) {
      link.hidden = !PARAM_GROUPS.some(group => controlsForSpecies(group, params.species).includes(link.dataset.detailLink));
    }
    paintViewControls();
    dom.seedInput.value = params.seed;
    if (seedHistory[seedIndex] !== params.seed) {
      seedHistory = seedHistory.slice(0, seedIndex + 1);
      seedHistory.push(params.seed);
      seedIndex = seedHistory.length - 1;
    }
    setActiveSpecies(params.species);
    setActivePreset(presetId);
  }

  function setBusy(busy, overlay = busy) {
    dom.foot?.classList.toggle('is-busy', busy);
    dom.loadingVeil?.classList.toggle('is-busy', overlay);
    dom.loadingVeil?.setAttribute('aria-hidden', overlay ? 'false' : 'true');
    if (busy) {
      const params = getParams();
      const growth = params.species === 'deadwood' ? 'Shaping wood…' : params.species === 'palm' ? 'Growing fronds…' : 'Growing leaves…';
      const label = params.voxelize ? 'Voxelizing wood…' : overlay ? growth : 'Refining wood…';
      dom.stats.textContent = label;
      dom.time.textContent = '';
      if (dom.loadingLabel) dom.loadingLabel.textContent = label;
    } else if (lastStats) {
      renderStats(lastStats);
    }
  }

  function stemLabel(n) {
    return `${n} ${n === 1 ? 'stem' : 'stems'}`;
  }

  function renderStats(nextStats) {
    const count = nextStats.stems ? stemLabel(nextStats.stems)
      : nextStats.leaves ? `${numberFormat.format(nextStats.leaves)} ${nextStats.foliageLabel}` : `${nextStats.branches} limbs`;
    dom.stats.textContent = `${count} · ${numberFormat.format(nextStats.triangles)} tris`;
    dom.time.textContent = `${Math.round(nextStats.ms)} ms`;
  }

  function setStats(nextStats) {
    stats = { ...stats, ...nextStats };
    lastStats = stats;
    dom.foot?.classList.remove('is-busy');
    dom.loadingVeil?.classList.remove('is-busy');
    dom.loadingVeil?.setAttribute('aria-hidden', 'true');
    renderStats(stats);
  }

  function setSeed(seed) {
    dom.seedInput.value = seed;
    if (seedHistory[seedIndex] !== seed) {
      seedHistory = seedHistory.slice(0, seedIndex + 1);
      seedHistory.push(seed);
      seedIndex = seedHistory.length - 1;
    }
  }

  /* --------------------------------------------------------------- keyboard */

  function isTyping(target) {
    return Boolean(target?.closest?.('input, textarea, select, [contenteditable="true"]'));
  }

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey) return;

    if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      if (isTyping(event.target)) return;
      event.preventDefault();
      stepSeed(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }

    if (isTyping(event.target)) return;

    if (event.key === 'Escape') {
      if (activeOverlay) {
        closeOverlay();
      } else if (document.body.classList.contains('panel-open')) {
        closeMobilePanel();
      }
      return;
    }

    if (activeOverlay) return;

    const key = event.key.toLowerCase();
    if (key === 'r') {
      onRegenerate();
    } else if (key === 's') {
      requestSeed(randomSeed());
    } else if (key === 'f') {
      fitTree();
    } else if (key === 'h') {
      setUIHidden(!uiHidden);
    } else if (key === 'n') {
      togglePanel();
    } else if (key === 'm') {
      toggleLooksRail();
    } else if (key === 't') {
      toggleTurntable();
    } else if (event.key === '?') {
      openHelp();
    } else if (/^[0-9]$/.test(event.key)) {
      const visible = presetsForSpecies(activeSpecies);
      const preset = visible[event.key === '0' ? 9 : Number(event.key) - 1];
      if (preset) onPresetSelect(preset.id);
    } else if (key === 'e') {
      openExport();
    } else if (key === 'l') {
      setView({ hideLeaves: !viewState.hideLeaves });
      showToast(viewState.hideLeaves ? 'Leaves hidden' : 'Leaves shown');
    } else if (key === 'b') {
      setView({ hideBranches: !viewState.hideBranches });
      showToast(viewState.hideBranches ? 'Branches hidden' : 'Branches shown');
    } else if (key === 'g') {
      setView({ shading: viewState.shading === 'gray' ? 'natural' : 'gray' });
      showToast(viewState.shading === 'gray' ? 'Gray shading' : 'Natural shading');
    } else if (key === 'w') {
      setView({ shading: viewState.shading === 'wire' ? 'natural' : 'wire' });
      showToast(viewState.shading === 'wire' ? 'Wireframe on' : 'Wireframe off');
    }
  });

  function registerFrameHandler(handler) {
    frameHandler = handler;
  }

  window.addEventListener('resize', () => {
    if (sidePanelQuery.matches) closeMobilePanel();
  });

  setTheme(theme, { notify: false });

  return {
    syncParams,
    setBusy,
    setStats,
    setSeed,
    setActivePreset,
    setPresetThumbnail,
    setCustomPresets,
    setView,
    setLooksCollapsed,
    setTheme,
    setUIHidden,
    showToast,
    dismissHint,
    registerFrameHandler,
    openHelp,
    openExport,
    openDownloads,
    closeOverlay,
  };
}
