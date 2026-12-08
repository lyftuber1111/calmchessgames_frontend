/**
 * Calm Chess Computers & Games — WebXR Grand Cinema Theater (js/theater_xr.js)
 *
 * Modular WebXR (VR + AR + Desktop 3D + 2D fallback) cinema theater architecture:
 *  - Loads ALL 3D graphics objects (Meshy modular .glb models & procedural .js modules
 *    in theater/images/) through TheaterObjectPool (js/theater_pool.js)
 *  - Uses THREE.PMREMGenerator + RoomEnvironment for physically based IBL (`scene.environment`)
 *  - Renders repeated modular assets via GPU InstancedMesh pools (< 60 total draw calls)
 *  - Restricts shadow casting strictly to hero landmarks (vintage_35mm_cinema_projector)
 *  - Grounds every prop via Box3 bounds + exact floor/riser elevation queries
 *  - Matches THREE.FogExp2 seamlessly to scene.background horizon
 *  - Discovers movies stored in videos/ (plus optional backend movies_api.php & movies/)
 *  - Preserves top & bottom sliding pull-tab control drawers with click & drag-to-slide
 */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TheaterObjectPool } from './theater_pool.js';

(function initWebXRTheater() {
  'use strict';

  // ---------------------------------------------------------------------------
  // Path Resolution (works seamlessly from both theater.html and theater/theater_1.html)
  // ---------------------------------------------------------------------------
  const rootDataset = document.documentElement ? document.documentElement.dataset : {};
  const ASSET_ROOT = typeof rootDataset.assetRoot === 'string' ? rootDataset.assetRoot : '';
  const IMAGES_BASE =
    typeof rootDataset.imagesBase === 'string' && rootDataset.imagesBase.length > 0
      ? rootDataset.imagesBase.replace(/\/?$/, '/')
      : `${ASSET_ROOT}theater/images/`;
  const VIDEOS_BASE =
    typeof rootDataset.videosBase === 'string' && rootDataset.videosBase.length > 0
      ? rootDataset.videosBase.replace(/\/?$/, '/')
      : `${ASSET_ROOT}videos/`;
  const MOVIES_BASE = `${ASSET_ROOT}movies/`;

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('xrTheaterCanvas');
  const stageEl = document.getElementById('theaterStage');
  const video = document.getElementById('theaterVideo');
  const videoFrame2d = document.querySelector('.video-frame-2d');
  const featureOverlay = document.getElementById('featureOverlay');
  const toastEl = document.getElementById('cinemaToast');

  const marqueeTitleEl = document.getElementById('marqueeTitle');
  const featureBadgeEl = document.getElementById('featureBadge');
  const featureHeadingEl = document.getElementById('featureHeading');

  const xrStatusPill = document.getElementById('xrStatusPill');
  const xrStatusText = document.getElementById('xrStatusText');
  const moviePickerBtn = document.getElementById('moviePickerBtn');
  const movieCountBadge = document.getElementById('movieCountBadge');
  const overlayMoviesBtn = document.getElementById('overlayMoviesBtn');
  const movieSelect = document.getElementById('movieSelect');
  const movieLibraryDialog = document.getElementById('movieLibraryDialog');
  const closeMovieDialogBtn = document.getElementById('closeMovieDialogBtn');
  const refreshMoviesBtn = document.getElementById('refreshMoviesBtn');
  const movieSearchInput = document.getElementById('movieSearchInput');
  const movieLibraryStatus = document.getElementById('movieLibraryStatus');
  const movieLibraryList = document.getElementById('movieLibraryList');

  const enterVrBtn = document.getElementById('enterVrBtn');
  const enterArBtn = document.getElementById('enterArBtn');
  const overlayVrBtn = document.getElementById('overlayVrBtn');
  const overlay2dBtn = document.getElementById('overlay2dBtn');
  const toggle2dBtn = document.getElementById('toggle2dBtn');
  const toggle2dLabel = document.getElementById('toggle2dLabel');

  const bigPlayBtn = document.getElementById('bigPlayBtn');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const playPauseText = document.getElementById('playPauseText');
  const rewindBtn = document.getElementById('rewindBtn');
  const forwardBtn = document.getElementById('forwardBtn');
  const muteBtn = document.getElementById('muteBtn');
  const volOnIcon = document.getElementById('volOnIcon');
  const volOffIcon = document.getElementById('volOffIcon');
  const volumeSlider = document.getElementById('volumeSlider');
  const loopBtn = document.getElementById('loopBtn');
  const speedSelect = document.getElementById('speedSelect');
  const seekSlider = document.getElementById('seekSlider');
  const currentTimeLabel = document.getElementById('currentTimeLabel');
  const durationLabel = document.getElementById('durationLabel');

  const seatSelect = document.getElementById('seatSelect');
  const qualitySelect = document.getElementById('qualitySelect');
  const lightsBtn = document.getElementById('lightsBtn');
  const lightsLabel = document.getElementById('lightsLabel');
  const curtainsBtn = document.getElementById('curtainsBtn');
  const recenterBtn = document.getElementById('recenterBtn');
  const fullscreenBtn = document.getElementById('fullscreenBtn');
  const helpDialogBtn = document.getElementById('helpDialogBtn');
  const closeHelpDialogBtn = document.getElementById('closeHelpDialogBtn');
  const helpDialog = document.getElementById('theaterHelpDialog');

  const theaterDockWrap = document.getElementById('theaterDockWrap');
  const theaterDockTray = document.getElementById('theaterDockTray');
  const theaterDock = document.getElementById('theaterDock');
  const controlsTabBtn = document.getElementById('controlsTabBtn');

  const theaterHeaderWrap = document.getElementById('theaterHeaderWrap');
  const theaterHeaderTray = document.getElementById('theaterHeaderTray');
  const theaterHeader = document.getElementById('theaterHeader');
  const topTabBtn = document.getElementById('topTabBtn');

  if (!canvas || !video) return;

  // ---------------------------------------------------------------------------
  // State & Seating Presets
  // ---------------------------------------------------------------------------
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SEATS = {
    prime: {
      label: 'Prime Row D',
      pos: new THREE.Vector3(0, 2.38, 0.85),
      vrFloorPos: new THREE.Vector3(0, 0.92, 0.85),
      lookAt: new THREE.Vector3(0, 3.85, -9.4)
    },
    front: {
      label: 'Front Row A',
      pos: new THREE.Vector3(0, 1.56, -3.55),
      vrFloorPos: new THREE.Vector3(0, 0.16, -3.55),
      lookAt: new THREE.Vector3(0, 3.92, -9.4)
    },
    balcony: {
      label: 'VIP Balcony',
      pos: new THREE.Vector3(0, 5.45, 5.85),
      vrFloorPos: new THREE.Vector3(0, 4.06, 5.85),
      lookAt: new THREE.Vector3(0, 3.65, -9.4)
    },
    booth: {
      label: 'Projection View',
      pos: new THREE.Vector3(0, 6.45, 8.65),
      vrFloorPos: new THREE.Vector3(0, 4.74, 8.65),
      lookAt: new THREE.Vector3(0, 3.45, -9.4)
    }
  };
  const SEAT_KEYS = Object.keys(SEATS);

  const LIGHT_MODES = ['auto', 'dim', 'bright'];
  let currentLightModeIdx = 0;
  let currentSeatKey = 'prime';
  let curtainsOpenTarget = 0.24;
  let curtainsManualOverride = null;
  let curtainsCurrent = 0.24;
  let houseLightsCurrent = 0.78;
  let is2DMode = false;
  let isControlsOpen = false;
  let isTopMenuOpen = false;
  let isSeeking = false;
  let hasStartedOnce = false;
  let hudIdleTimer = null;
  let toastTimer = null;
  let isInXR = false;
  let xrModeType = null;
  let activeXrSession = null;

  // Movie Library Catalog State (stored primarily in videos/)
  const BACKEND_MOVIES_API_URL = 'https://api.calmchessgames.com/movies_api.php';
  const GITHUB_VIDEOS_API_URL =
    'https://api.github.com/repos/lyftuber1111/calmchessgames_frontend/contents/videos';
  const GITHUB_MOVIES_API_URL =
    'https://api.github.com/repos/lyftuber1111/calmchessgames_frontend/contents/movies';
  const VIDEOS_MANIFEST_URL = `${VIDEOS_BASE}manifest.json`;
  const FRONTEND_MOVIES_MANIFEST_URL = `${MOVIES_BASE}manifest.json`;

  const VIDEO_EXT_MIME = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    webm: 'video/webm',
    ogv: 'video/ogg',
    mov: 'video/quicktime'
  };
  const POSTER_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp']);

  const DEFAULT_MOVIE = {
    id: 'builtin-luma-short',
    slug: 'luma-short',
    title: 'Luma Short',
    filename: 'luma_short.mp4',
    url: `${VIDEOS_BASE}luma_short.mp4`,
    poster: `${VIDEOS_BASE}luma_short_poster.jpg`,
    captions: null,
    mime: 'video/mp4',
    format: 'MP4',
    sizeBytes: 0,
    source: 'videos',
    sourceLabel: 'Videos'
  };

  let movieCatalog = [DEFAULT_MOVIE];
  let currentMovie = DEFAULT_MOVIE;
  let currentAspectLabel = '2.40:1 Scope';
  let isLoadingMovies = false;
  let movieSelectionToken = 0;

  let onMovieChanged3D = null;
  let onVideoAspect3D = null;

  video.loop = true;
  video.volume = 0.9;
  video.muted = false;
  video.playsInline = true;

  // ---------------------------------------------------------------------------
  // Formatting & UI Helpers
  // ---------------------------------------------------------------------------
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2400);
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes >= 1024 * 1024 * 1024) {
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatMovieTitleFromFilename(name) {
    const cleanName = String(name || '').split('/').pop().split('?')[0];
    const stem = cleanName.replace(/\.[^.]+$/, '');
    const spaced = stem.replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!spaced) return 'Untitled Feature';
    return spaced.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function slugifyMovieName(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'movie';
  }

  function describeAspectRatio(width, height) {
    if (!width || !height) return 'Cinema Feature';
    const ratio = width / height;
    if (Math.abs(ratio - 2.4) < 0.08 || Math.abs(ratio - 2.39) < 0.08) return '2.40:1 Scope';
    if (Math.abs(ratio - 2.35) < 0.06) return '2.35:1 Scope';
    if (Math.abs(ratio - 1.85) < 0.06) return '1.85:1 Flat';
    if (Math.abs(ratio - 16 / 9) < 0.06) return '16:9 Widescreen';
    if (Math.abs(ratio - 4 / 3) < 0.06) return '4:3 Classic';
    if (ratio < 0.9) return `${ratio.toFixed(2)}:1 Vertical`;
    return `${ratio.toFixed(2)}:1`;
  }

  function getFileExtension(pathOrName) {
    const clean = String(pathOrName || '').split('?')[0].split('#')[0];
    const dot = clean.lastIndexOf('.');
    return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : '';
  }

  function getFileStemLower(pathOrName) {
    const clean = String(pathOrName || '').split('/').pop().split('?')[0].split('#')[0];
    const dot = clean.lastIndexOf('.');
    return (dot >= 0 ? clean.slice(0, dot) : clean).toLowerCase();
  }

  function normalizeMediaUrl(rawPath, defaultBase) {
    const trimmed = String(rawPath || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) return trimmed;
    if (trimmed.startsWith('videos/')) return `${ASSET_ROOT}${trimmed}`;
    if (trimmed.startsWith('movies/')) return `${ASSET_ROOT}${trimmed}`;
    if (trimmed.startsWith('../')) return trimmed;
    return `${defaultBase}${trimmed.replace(/^\.?\//, '')}`;
  }

  function isAnyModalOpen() {
    return Boolean((helpDialog && helpDialog.open) || (movieLibraryDialog && movieLibraryDialog.open));
  }

  function wakeHud() {
    document.body.classList.remove('hud-idle');
    clearTimeout(hudIdleTimer);
    if (!video.paused && !is2DMode && !isInXR && !isAnyModalOpen()) {
      hudIdleTimer = setTimeout(() => {
        if (!video.paused && !is2DMode && !isSeeking && !isAnyModalOpen()) {
          document.body.classList.add('hud-idle');
        }
      }, 3600);
    }
  }

  // Sliding Bottom Controls Drawer State
  function setControlsOpen(open, announce = false) {
    isControlsOpen = Boolean(open);
    if (theaterDockWrap) theaterDockWrap.classList.toggle('is-open', isControlsOpen);
    if (theaterDock) theaterDock.inert = !isControlsOpen;
    if (controlsTabBtn) controlsTabBtn.setAttribute('aria-expanded', String(isControlsOpen));
    if (isControlsOpen) wakeHud();
    if (announce) showToast(isControlsOpen ? 'Controls Opened' : 'Controls Hidden');
  }

  function toggleControlsDrawer(announce = false) {
    setControlsOpen(!isControlsOpen, announce);
  }

  // Sliding Top Controls Drawer State
  function setTopMenuOpen(open, announce = false) {
    isTopMenuOpen = Boolean(open);
    if (theaterHeaderWrap) theaterHeaderWrap.classList.toggle('is-open', isTopMenuOpen);
    if (theaterHeader) theaterHeader.inert = !isTopMenuOpen;
    if (topTabBtn) topTabBtn.setAttribute('aria-expanded', String(isTopMenuOpen));
    if (isTopMenuOpen) wakeHud();
    if (announce) showToast(isTopMenuOpen ? 'Top Menu Opened' : 'Top Menu Hidden');
  }

  function toggleTopMenu(announce = false) {
    setTopMenuOpen(!isTopMenuOpen, announce);
  }

  setControlsOpen(false, false);
  setTopMenuOpen(false, false);

  function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
    if (typeof AbortController === 'undefined') return fetch(url, options);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
  }

  // ---------------------------------------------------------------------------
  // Movie Discovery (Primary: videos/ directory + Secondary: movies/ & backend API)
  // ---------------------------------------------------------------------------
  function pairDirectoryFilesToMovies(entries, basePrefix, source, sourceLabel) {
    const posters = new Map();
    const captions = new Map();
    const videos = [];

    for (const item of entries) {
      const name = item.name;
      if (!name || name.startsWith('.')) continue;
      const ext = getFileExtension(name);
      const stem = getFileStemLower(name);
      if (VIDEO_EXT_MIME[ext]) videos.push(item);
      else if (POSTER_EXTS.has(ext)) posters.set(stem, name);
      else if (ext === 'vtt') captions.set(stem, name);
    }

    return videos.map((vf) => {
      const ext = getFileExtension(vf.name);
      const stem = getFileStemLower(vf.name);
      const posterName =
        posters.get(`${stem}_poster`) ||
        posters.get(`${stem}-poster`) ||
        posters.get(stem) ||
        null;
      const captionName = captions.get(stem) || captions.get(`${stem}.en`) || null;
      const encodedName = encodeURIComponent(vf.name);
      return {
        id: stem === 'luma_short' ? DEFAULT_MOVIE.id : `${source}-${slugifyMovieName(vf.name)}`,
        slug: slugifyMovieName(vf.name),
        title: formatMovieTitleFromFilename(vf.name),
        filename: vf.name,
        url: `${basePrefix}${encodedName}`,
        poster: posterName ? `${basePrefix}${encodeURIComponent(posterName)}` : null,
        captions: captionName ? `${basePrefix}${encodeURIComponent(captionName)}` : null,
        mime: VIDEO_EXT_MIME[ext] || 'video/mp4',
        format: ext.toUpperCase(),
        sizeBytes: Number(vf.size || 0),
        source,
        sourceLabel
      };
    });
  }

  async function fetchManifestMovies(manifestUrl, defaultBase, source, sourceLabel) {
    try {
      const res = await fetchWithTimeout(manifestUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!res.ok) return [];
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : Array.isArray(data && data.movies) ? data.movies : [];
      const results = [];
      for (const entry of rawList) {
        if (typeof entry === 'string') {
          const url = normalizeMediaUrl(entry, defaultBase);
          const ext = getFileExtension(url);
          if (!VIDEO_EXT_MIME[ext]) continue;
          const filename = url.split('/').pop();
          results.push({
            id: `${source}-${slugifyMovieName(filename)}`,
            slug: slugifyMovieName(filename),
            title: formatMovieTitleFromFilename(filename),
            filename,
            url,
            poster: null,
            captions: null,
            mime: VIDEO_EXT_MIME[ext],
            format: ext.toUpperCase(),
            sizeBytes: 0,
            source,
            sourceLabel
          });
        } else if (entry && typeof entry === 'object') {
          const rawUrl = entry.url || entry.file || entry.src || entry.filename;
          if (!rawUrl) continue;
          const url = normalizeMediaUrl(rawUrl, defaultBase);
          const ext = getFileExtension(url) || 'mp4';
          const filename = entry.filename || url.split('/').pop();
          results.push({
            id: entry.id || `${source}-${slugifyMovieName(filename || entry.title)}`,
            slug: entry.slug || slugifyMovieName(filename || entry.title),
            title: entry.title || formatMovieTitleFromFilename(filename),
            filename,
            url,
            poster: entry.poster ? normalizeMediaUrl(entry.poster, defaultBase) : null,
            captions: entry.captions ? normalizeMediaUrl(entry.captions, defaultBase) : null,
            mime: entry.mime || VIDEO_EXT_MIME[ext] || 'video/mp4',
            format: (entry.format || ext).toUpperCase(),
            sizeBytes: Number(entry.size_bytes || entry.sizeBytes || 0),
            source,
            sourceLabel: entry.sourceLabel || sourceLabel
          });
        }
      }
      return results;
    } catch (_) {
      return [];
    }
  }

  async function fetchGitHubDirectoryMovies(apiUrl, basePrefix, source, sourceLabel) {
    try {
      const res = await fetchWithTimeout(apiUrl, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store'
      });
      if (!res.ok) return [];
      const items = await res.json();
      if (!Array.isArray(items)) return [];
      const files = items
        .filter((it) => it && it.type === 'file' && typeof it.name === 'string')
        .map((it) => ({ name: it.name, size: Number(it.size || 0) }));
      return pairDirectoryFilesToMovies(files, basePrefix, source, sourceLabel);
    } catch (_) {
      return [];
    }
  }

  async function fetchLocalDirectoryMovies(dirUrl, source, sourceLabel) {
    const host = (window.location.hostname || '').toLowerCase();
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      /^192\.168\.|^10\.|^100\./.test(host);
    if (!isLocal || window.location.protocol === 'file:') return [];

    try {
      const res = await fetch(dirUrl, { method: 'GET', cache: 'no-store' });
      if (!res.ok) return [];
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('html')) return [];
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const links = Array.from(doc.querySelectorAll('a[href]'));
      const files = [];
      for (const a of links) {
        const href = (a.getAttribute('href') || '').split('?')[0].split('#')[0];
        if (!href || href.endsWith('/') || href.startsWith('..') || href.startsWith('/')) continue;
        let decoded = href;
        try { decoded = decodeURIComponent(href); } catch (_) {}
        files.push({ name: decoded, size: 0 });
      }
      return pairDirectoryFilesToMovies(files, dirUrl, source, sourceLabel);
    } catch (_) {
      return [];
    }
  }

  async function fetchBackendMovies() {
    const collected = [];
    try {
      const res = await fetchWithTimeout(BACKEND_MOVIES_API_URL, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!res.ok) return [];
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('json')) return [];
      const payload = await res.json();
      if (!payload || !Array.isArray(payload.movies)) return [];
      for (const item of payload.movies) {
        if (!item || !item.url) continue;
        collected.push({
          id: item.id || `backend-${slugifyMovieName(item.filename || item.title)}`,
          slug: item.slug || slugifyMovieName(item.filename || item.title),
          title: item.title || formatMovieTitleFromFilename(item.filename || item.url),
          filename: item.filename || String(item.url).split('/').pop(),
          url: item.url,
          poster: item.poster || null,
          captions: item.captions || null,
          mime: item.mime || VIDEO_EXT_MIME[getFileExtension(item.filename || item.url)] || 'video/mp4',
          format: item.format || getFileExtension(item.filename || item.url).toUpperCase() || 'MP4',
          sizeBytes: Number(item.size_bytes || item.sizeBytes || 0),
          source: 'backend',
          sourceLabel: 'Videos Server'
        });
      }
    } catch (_) {}
    return collected;
  }

  function mergeMovieCatalogs(discoveredLists) {
    const byKey = new Map();
    const result = [];

    const addOrMerge = (movie) => {
      if (!movie || !movie.url) return;
      const key = String(movie.filename || movie.url).toLowerCase();
      if (byKey.has(key)) {
        const existing = byKey.get(key);
        if (!existing.poster && movie.poster) existing.poster = movie.poster;
        if (!existing.captions && movie.captions) existing.captions = movie.captions;
        if (!existing.sizeBytes && movie.sizeBytes) existing.sizeBytes = movie.sizeBytes;
        return;
      }
      const copy = { ...movie };
      byKey.set(key, copy);
      result.push(copy);
    };

    addOrMerge(DEFAULT_MOVIE);
    for (const list of discoveredLists) {
      if (!Array.isArray(list)) continue;
      for (const m of list) addOrMerge(m);
    }

    const featured = result.filter((m) => m.id === DEFAULT_MOVIE.id);
    const others = result
      .filter((m) => m.id !== DEFAULT_MOVIE.id)
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
    return [...featured, ...others];
  }

  function updateMovieBadgeAndSelect() {
    if (movieCountBadge) movieCountBadge.textContent = String(movieCatalog.length);
    if (movieSelect) {
      movieSelect.innerHTML = '';
      for (const m of movieCatalog) {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.title;
        if (m.id === currentMovie.id) opt.selected = true;
        movieSelect.appendChild(opt);
      }
    }
  }

  function renderMovieLibraryList() {
    if (!movieLibraryList) return;
    const query = movieSearchInput ? movieSearchInput.value.trim().toLowerCase() : '';
    const filtered = movieCatalog.filter((m) => {
      if (!query) return true;
      return (
        m.title.toLowerCase().includes(query) ||
        (m.filename && m.filename.toLowerCase().includes(query)) ||
        (m.sourceLabel && m.sourceLabel.toLowerCase().includes(query))
      );
    });

    if (movieLibraryStatus) {
      if (isLoadingMovies) {
        movieLibraryStatus.textContent = 'Scanning videos directory…';
      } else {
        const total = movieCatalog.length;
        const showing = filtered.length;
        movieLibraryStatus.textContent =
          query && showing !== total
            ? `Showing ${showing} of ${total} movie${total === 1 ? '' : 's'}`
            : `${total} movie${total === 1 ? '' : 's'} available in videos/`;
      }
    }

    movieLibraryList.innerHTML = '';
    if (filtered.length === 0) {
      const li = document.createElement('li');
      li.className = 'movie-empty-state';
      li.textContent = query
        ? `No movies matched "${movieSearchInput.value.trim()}".`
        : 'No movies found yet. Add video files to the videos/ directory and click Refresh.';
      movieLibraryList.appendChild(li);
      return;
    }

    for (const m of filtered) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'movie-card-btn';
      const isCurrent = m.id === currentMovie.id;
      if (isCurrent) btn.setAttribute('aria-current', 'true');

      const thumb = document.createElement('span');
      thumb.className = 'movie-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      if (m.poster) {
        const img = document.createElement('img');
        img.src = m.poster;
        img.alt = '';
        img.loading = 'lazy';
        img.width = 92;
        img.height = 56;
        thumb.appendChild(img);
      } else {
        thumb.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16"/><path d="M17 4v16"/><path d="M2 12h20"/></svg>';
      }

      const info = document.createElement('span');
      info.className = 'movie-card-info';

      const titleEl = document.createElement('span');
      titleEl.className = 'movie-card-title';
      titleEl.textContent = m.title;

      const metaEl = document.createElement('span');
      metaEl.className = 'movie-card-meta';

      if (isCurrent) {
        const playingPill = document.createElement('span');
        playingPill.className = 'movie-pill is-playing';
        playingPill.textContent = 'Now Playing';
        metaEl.appendChild(playingPill);
      }

      const srcPill = document.createElement('span');
      srcPill.className = 'movie-pill';
      srcPill.textContent = m.sourceLabel || 'Videos';
      metaEl.appendChild(srcPill);

      const details = [m.format, formatFileSize(m.sizeBytes)].filter(Boolean).join(' • ');
      if (details) {
        const detSpan = document.createElement('span');
        detSpan.textContent = details;
        metaEl.appendChild(detSpan);
      }

      info.appendChild(titleEl);
      info.appendChild(metaEl);
      btn.appendChild(thumb);
      btn.appendChild(info);

      btn.addEventListener('click', () => {
        selectMovie(m.id, { autoplay: true, announce: true });
        if (movieLibraryDialog && movieLibraryDialog.open) movieLibraryDialog.close();
      });

      li.appendChild(btn);
      movieLibraryList.appendChild(li);
    }
  }

  function updateMovieChromeText(movie, aspectLabel) {
    currentAspectLabel = aspectLabel || 'Cinema Feature';
    document.title = `${movie.title} — WebXR Grand Theater | Calm Chess Computers & Games`;
    if (marqueeTitleEl) marqueeTitleEl.textContent = movie.title;
    if (featureHeadingEl) featureHeadingEl.textContent = movie.title;
    if (featureBadgeEl) featureBadgeEl.textContent = `Now Showing • ${currentAspectLabel}`;
    if (canvas) {
      canvas.setAttribute(
        'aria-label',
        `Interactive 3D WebXR cinema theater displaying ${movie.title} on a curved screen`
      );
    }
    video.setAttribute('aria-label', `${movie.title} cinema video player`);
  }

  function findMovieByQuery(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    return (
      movieCatalog.find((m) => m.id.toLowerCase() === q) ||
      movieCatalog.find((m) => m.slug && m.slug.toLowerCase() === q) ||
      movieCatalog.find((m) => m.filename && m.filename.toLowerCase() === q) ||
      movieCatalog.find((m) => m.title.toLowerCase() === q) ||
      null
    );
  }

  function updateUrlMovieParam(movie) {
    try {
      const url = new URL(window.location.href);
      if (movie.id === DEFAULT_MOVIE.id) url.searchParams.delete('movie');
      else url.searchParams.set('movie', movie.slug || movie.filename || movie.id);
      window.history.replaceState(null, '', url.toString());
    } catch (_) {}
  }

  function selectMovie(movieIdOrQuery, { autoplay = true, announce = true, updateUrl = true } = {}) {
    const movie = findMovieByQuery(movieIdOrQuery);
    if (!movie) return false;

    const isSameMovie = movie.id === currentMovie.id && video.currentSrc;
    currentMovie = movie;
    movieSelectionToken += 1;
    const token = movieSelectionToken;

    updateMovieChromeText(movie, movie.id === DEFAULT_MOVIE.id ? '2.40:1 Scope' : 'Cinema Feature');
    updateMovieBadgeAndSelect();
    renderMovieLibraryList();
    if (updateUrl) updateUrlMovieParam(movie);

    if (!isSameMovie) {
      video.pause();
      video.crossOrigin = 'anonymous';
      video.poster = movie.poster || '';

      while (video.firstChild) video.removeChild(video.firstChild);
      const sourceEl = document.createElement('source');
      sourceEl.src = movie.url;
      sourceEl.type = movie.mime || 'video/mp4';
      video.appendChild(sourceEl);

      if (movie.captions) {
        const trackEl = document.createElement('track');
        trackEl.kind = 'captions';
        trackEl.srclang = 'en';
        trackEl.label = 'English';
        trackEl.src = movie.captions;
        video.appendChild(trackEl);
      }

      video.src = movie.url;
      video.load();
    }

    if (typeof onMovieChanged3D === 'function') onMovieChanged3D(movie, token);

    if (autoplay) {
      if (typeof playVideo === 'function') playVideo();
      else video.play().catch(() => {});
    }

    if (announce) showToast(`Now Showing: ${movie.title}`);
    return true;
  }

  function switchMovieRelative(delta) {
    if (movieCatalog.length <= 1) {
      showToast('Add more videos to the videos/ directory to switch movies');
      return;
    }
    const idx = movieCatalog.findIndex((m) => m.id === currentMovie.id);
    const nextIdx = (Math.max(idx, 0) + delta + movieCatalog.length) % movieCatalog.length;
    selectMovie(movieCatalog[nextIdx].id, { autoplay: true, announce: true });
  }

  async function refreshMovieCatalog({ silent = true, applyUrlParam = false } = {}) {
    isLoadingMovies = true;
    renderMovieLibraryList();

    const settled = await Promise.allSettled([
      fetchManifestMovies(VIDEOS_MANIFEST_URL, VIDEOS_BASE, 'videos', 'Videos'),
      fetchGitHubDirectoryMovies(GITHUB_VIDEOS_API_URL, VIDEOS_BASE, 'videos', 'Videos'),
      fetchLocalDirectoryMovies(VIDEOS_BASE, 'videos', 'Videos'),
      fetchManifestMovies(FRONTEND_MOVIES_MANIFEST_URL, MOVIES_BASE, 'movies', 'Movies'),
      fetchGitHubDirectoryMovies(GITHUB_MOVIES_API_URL, MOVIES_BASE, 'movies', 'Movies'),
      fetchBackendMovies()
    ]);

    const discoveredLists = settled
      .filter((r) => r.status === 'fulfilled' && Array.isArray(r.value))
      .map((r) => r.value);

    movieCatalog = mergeMovieCatalogs(discoveredLists);
    isLoadingMovies = false;

    const refreshedCurrent = movieCatalog.find((m) => m.id === currentMovie.id);
    if (refreshedCurrent) currentMovie = refreshedCurrent;

    updateMovieBadgeAndSelect();
    renderMovieLibraryList();

    if (applyUrlParam) {
      try {
        const requested = new URLSearchParams(window.location.search).get('movie');
        if (requested) {
          const matched = findMovieByQuery(requested);
          if (matched && matched.id !== currentMovie.id) {
            selectMovie(matched.id, { autoplay: false, announce: true, updateUrl: false });
          }
        }
      } catch (_) {}
    }

    if (!silent) {
      showToast(`Movie Library refreshed (${movieCatalog.length} movie${movieCatalog.length === 1 ? '' : 's'})`);
    }
    return movieCatalog;
  }

  // Modern Web Guidance: Safari fallback for <dialog closedby="any">
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutsideDialog(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutsideDialog(e, dialog)) dialog.close();
      });
    }
  }

  // Modern Web Guidance: Toolbar roving-tabindex fallback when native focusgroup is unsupported
  if (!('focusGroup' in HTMLElement.prototype)) {
    for (const bar of document.querySelectorAll('[role="toolbar"][focusgroup]')) {
      const items = Array.from(bar.querySelectorAll('button, select, input'));
      if (items.length === 0) continue;
      items.forEach((el, i) => { el.tabIndex = i === 0 ? 0 : -1; });
      bar.addEventListener('focusin', ({ target }) => {
        if (items.includes(target)) {
          items.forEach((el) => { el.tabIndex = el === target ? 0 : -1; });
        }
      });
      bar.addEventListener('keydown', (e) => {
        const idx = items.indexOf(document.activeElement);
        if (idx < 0) return;
        const tag = document.activeElement.tagName.toLowerCase();
        if (tag === 'select' || tag === 'input') return;
        const rtl = getComputedStyle(bar).direction === 'rtl';
        let next = -1;
        if (e.key === 'ArrowRight') next = (idx + (rtl ? -1 : 1) + items.length) % items.length;
        else if (e.key === 'ArrowLeft') next = (idx + (rtl ? 1 : -1) + items.length) % items.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = items.length - 1;
        if (next >= 0) {
          e.preventDefault();
          items[next].focus();
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Device Tier Detection & Cross-Device Quality Profiles (Mobile / Tablet / Desktop)
  // ---------------------------------------------------------------------------
  const QUALITY_STORAGE_KEY = 'calmchess_theater_quality_pref';
  const LOW_END_GPU_RE =
    /adreno\s*\(tm\)\s*(3|4|5\d\d|610|612|616|618|619|620)|mali-(g51|g52|g57|g68|t\d+|4\d\d)|powervr|sgx|swiftshader|llvmpipe|virgl/i;

  function buildQualityProfile(tier) {
    const rawDpr = window.devicePixelRatio || 1;
    if (tier === 'mobile') {
      return {
        tier: 'mobile',
        label: 'Mobile',
        antialias: false,
        precision: 'mediump',
        powerPreference: 'default',
        maxDpr: Math.min(rawDpr, 1.0),
        minDpr: 0.7,
        adaptiveDpr: true,
        enableShadows: false,
        shadowMapSize: 0,
        shadowType: THREE.BasicShadowMap,
        enablePMREM: false,
        toneMapping: THREE.NoToneMapping,
        materialMode: 'lambert',
        maxAnisotropy: 1,
        dracoWorkerLimit: 1,
        loadConcurrency: 2,
        useMobileGlbAll: true,
        useMobileGlbHeavy: true,
        pointLightBudget: 'mobile',
        videoSampleIntervalMs: 0,
        videoSampleW: 8,
        videoSampleH: 4,
        targetIdleFps: 4
      };
    }
    if (tier === 'tablet') {
      return {
        tier: 'tablet',
        label: 'Tablet',
        antialias: rawDpr <= 1.5,
        precision: 'mediump',
        powerPreference: 'high-performance',
        maxDpr: Math.min(rawDpr, 1.35),
        minDpr: 0.85,
        adaptiveDpr: true,
        enableShadows: true,
        shadowMapSize: 512,
        shadowType: THREE.PCFShadowMap,
        enablePMREM: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        materialMode: 'standard_lite',
        maxAnisotropy: 2,
        dracoWorkerLimit: 2,
        loadConcurrency: 3,
        useMobileGlbAll: false,
        useMobileGlbHeavy: true,
        pointLightBudget: 'tablet',
        videoSampleIntervalMs: 320,
        videoSampleW: 8,
        videoSampleH: 4,
        targetIdleFps: 8
      };
    }
    return {
      tier: 'desktop',
      label: 'Desktop',
      antialias: true,
      precision: 'highp',
      powerPreference: 'high-performance',
      maxDpr: Math.min(rawDpr, 1.75),
      minDpr: 1.0,
      adaptiveDpr: true,
      enableShadows: true,
      shadowMapSize: 1024,
      shadowType: THREE.PCFSoftShadowMap,
      enablePMREM: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      materialMode: 'pbr',
      maxAnisotropy: 4,
      dracoWorkerLimit: 4,
      loadConcurrency: 6,
      useMobileGlbAll: false,
      useMobileGlbHeavy: false,
      pointLightBudget: 'desktop',
      videoSampleIntervalMs: 140,
      videoSampleW: 16,
      videoSampleH: 8,
      targetIdleFps: 15
    };
  }

  function getSavedQualityPreference() {
    try {
      const urlQ = new URLSearchParams(window.location.search).get('quality');
      if (urlQ && ['auto', 'mobile', 'tablet', 'desktop'].includes(urlQ.toLowerCase())) {
        return urlQ.toLowerCase();
      }
      const saved = window.localStorage.getItem(QUALITY_STORAGE_KEY);
      if (saved && ['auto', 'mobile', 'tablet', 'desktop'].includes(saved)) {
        return saved;
      }
    } catch (_) {}
    return 'auto';
  }

  function detectInitialDeviceTier() {
    const pref = getSavedQualityPreference();
    if (pref !== 'auto') return { tier: pref, pref };

    const ua = navigator.userAgent || '';
    const isQuestOrHeadset = /OculusBrowser|Quest|Pico|Vive|Mobile VR/i.test(ua);
    if (isQuestOrHeadset) return { tier: 'tablet', pref: 'auto' };

    const isCoarsePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const minDim = Math.min(window.screen ? window.screen.width : window.innerWidth, window.screen ? window.screen.height : window.innerHeight);
    const maxDim = Math.max(window.screen ? window.screen.width : window.innerWidth, window.screen ? window.screen.height : window.innerHeight);
    const mem = Number(navigator.deviceMemory || 0);
    const cores = Number(navigator.hardwareConcurrency || 0);

    const isPhoneUA = /Android.*Mobile|iPhone|iPod|Windows Phone|Moto G|SM-A\d|Redmi/i.test(ua);
    const isTabletUA = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    if (isPhoneUA || (isCoarsePointer && minDim <= 540)) {
      // Flagship high-RAM phones can run tablet tier if >= 8GB RAM and large screen; Moto G Play 2024 (4GB) hits mobile
      if (!/Moto G|SM-A[012]|Redmi|Pixel 4a/i.test(ua) && mem >= 8 && cores >= 8 && minDim >= 412) {
        return { tier: 'tablet', pref: 'auto' };
      }
      return { tier: 'mobile', pref: 'auto' };
    }
    if (isTabletUA || (isCoarsePointer && maxDim <= 1400)) {
      if (mem > 0 && mem <= 4) return { tier: 'mobile', pref: 'auto' };
      return { tier: 'tablet', pref: 'auto' };
    }
    if ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 4)) {
      return { tier: 'tablet', pref: 'auto' };
    }
    return { tier: 'desktop', pref: 'auto' };
  }

  const initialDetection = detectInitialDeviceTier();
  let qualityPreference = initialDetection.pref;
  let qualityProfile = buildQualityProfile(initialDetection.tier);
  let detectedGpuRenderer = 'unknown';

  function applyTierBodyClass(tier) {
    document.body.classList.remove('tier-mobile', 'tier-tablet', 'tier-desktop');
    document.body.classList.add(`tier-${tier}`);
  }
  applyTierBodyClass(qualityProfile.tier);

  if (qualitySelect) {
    qualitySelect.value = qualityPreference;
  }

  // ---------------------------------------------------------------------------
  // WebGL Renderer & 2D Fallback
  // ---------------------------------------------------------------------------
  let renderer = null;
  const xrApiPresent = typeof navigator !== 'undefined' && 'xr' in navigator;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: qualityProfile.antialias,
      alpha: xrApiPresent,
      precision: qualityProfile.precision,
      powerPreference: qualityProfile.powerPreference,
      stencil: false,
      depth: true
    });
  } catch (err) {
    console.warn('[TheaterXR] WebGL unavailable; activating 2D theater player fallback.', err);
  }

  // Refine automatic tier using actual WebGL GPU string (catches Adreno 610 / Mali-G52 / SwiftShader even in desktop mode)
  if (renderer && qualityPreference === 'auto') {
    try {
      const gl = renderer.getContext();
      const debugExt = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (debugExt) {
        detectedGpuRenderer = String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || '');
      }
      if (detectedGpuRenderer && LOW_END_GPU_RE.test(detectedGpuRenderer) && qualityProfile.tier !== 'mobile') {
        qualityProfile = buildQualityProfile('mobile');
        applyTierBodyClass('mobile');
      }
    } catch (_) {}
  }

  let isStageVisible = true;
  let needsRenderWake = true;
  function wakeRenderer() {
    needsRenderWake = true;
  }

  function apply2DMode(enable, announce = false) {
    is2DMode = Boolean(enable);
    document.body.classList.toggle('mode-2d', is2DMode);
    if (is2DMode) {
      video.controls = true;
      video.removeAttribute('tabindex');
      video.removeAttribute('aria-hidden');
      document.body.classList.remove('hud-idle');
      if (featureOverlay) featureOverlay.classList.add('is-hidden');
    } else {
      video.controls = false;
      video.setAttribute('tabindex', '-1');
      video.setAttribute('aria-hidden', 'true');
      if (!hasStartedOnce && video.paused && featureOverlay) {
        featureOverlay.classList.remove('is-hidden');
      }
      wakeHud();
      wakeRenderer();
    }
    if (toggle2dBtn) {
      toggle2dBtn.setAttribute('aria-pressed', String(is2DMode));
      toggle2dBtn.classList.toggle('is-active', is2DMode);
    }
    if (toggle2dLabel) toggle2dLabel.textContent = is2DMode ? '3D Theater' : '2D Player';
    if (announce) {
      showToast(is2DMode ? 'Switched to 2D Cinema Player' : 'Returned to 3D WebXR Theater');
    }
  }

  video.controls = false;
  video.setAttribute('tabindex', '-1');
  video.setAttribute('aria-hidden', 'true');

  let lookYaw = 0;
  let lookPitch = 0;
  let targetLookYaw = 0;
  let targetLookPitch = 0;

  // Shared 3D controller handles populated once TheaterObjectPool resolves
  let screenController = null;
  let auditoriumController = null;
  let beamFxController = null;
  let vrConsoleController = null;
  let vrHudRoot = null;
  let vrInteractiveMeshes = [];
  let hoveredVrButtonId = null;

  if (!renderer) {
    if (xrStatusText) xrStatusText.textContent = '2D Cinema Mode';
    apply2DMode(true, false);
    bindCommonControls(false);
    refreshMovieCatalog({ silent: true, applyUrlParam: true });
    return;
  }

  let currentDpr = qualityProfile.maxDpr;
  let adaptiveScaleCount = 0;
  renderer.setPixelRatio(currentDpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = qualityProfile.toneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = Boolean(qualityProfile.enableShadows);
  renderer.shadowMap.type = qualityProfile.shadowType;
  // Static shadow baking: hero projector never moves, so render shadow map ONCE after spawn!
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = Boolean(qualityProfile.enableShadows);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');

  // ---------------------------------------------------------------------------
  // Scene, Color-Matched Atmosphere (FogExp2), IBL (PMREM RoomEnvironment) & Camera Rig
  // ---------------------------------------------------------------------------
  const THEATER_HORIZON_COLOR = 0x06040a;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(THEATER_HORIZON_COLOR);
  scene.fog = new THREE.FogExp2(THEATER_HORIZON_COLOR, 0.016);

  // Image-Based Lighting via PMREMGenerator + RoomEnvironment (tablet & desktop; skipped on mobile Lambert tier)
  let envRT = null;
  if (qualityProfile.enablePMREM) {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment(renderer);
    envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();
  }

  const hasSceneEnvIntensity = 'environmentIntensity' in scene;
  const pbrEnvMaterials = new Set();
  let lastEnvIntensity = -1;
  function registerEnvMaterials(root) {
    if (!root || hasSceneEnvIntensity || !qualityProfile.enablePMREM) return;
    root.traverse((node) => {
      if (!node.isMesh || !node.material) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) {
          pbrEnvMaterials.add(m);
        }
      }
    });
  }
  function setSceneEnvIntensity(val) {
    if (!qualityProfile.enablePMREM) return;
    if (Math.abs(val - lastEnvIntensity) < 0.004) return;
    lastEnvIntensity = val;
    if (hasSceneEnvIntensity) {
      scene.environmentIntensity = val;
    } else {
      for (const m of pbrEnvMaterials) {
        m.envMapIntensity = val;
      }
    }
  }

  const camera = new THREE.PerspectiveCamera(
    54,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.08,
    90
  );

  const cameraRig = new THREE.Group();
  cameraRig.name = 'TheaterCameraRig';
  cameraRig.add(camera);
  scene.add(cameraRig);

  const currentCamPos = SEATS[currentSeatKey].pos.clone();
  const currentLookTarget = SEATS[currentSeatKey].lookAt.clone();
  function updateResponsiveCameraFov() {
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    camera.aspect = aspect;
    if (aspect < 1.25) {
      const targetHalfW = 7.4;
      const dist = 10.6;
      const hFovRad = 2 * Math.atan(targetHalfW / dist);
      const vFovRad = 2 * Math.atan(Math.tan(hFovRad * 0.5) / Math.max(aspect, 0.42));
      camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFovRad), 54, 92);
    } else {
      camera.fov = 54;
    }
    camera.updateProjectionMatrix();
  }
  updateResponsiveCameraFov();
  camera.position.copy(currentCamPos);
  camera.lookAt(currentLookTarget);

  // Root groups so AR mode can cleanly toggle the room shell while keeping the curved screen
  const auditoriumShellGroup = new THREE.Group();
  auditoriumShellGroup.name = 'AuditoriumShell';
  scene.add(auditoriumShellGroup);

  const screenAssemblyGroup = new THREE.Group();
  screenAssemblyGroup.name = 'ScreenAssembly';
  scene.add(screenAssemblyGroup);

  const xrUiGroup = new THREE.Group();
  xrUiGroup.name = 'XRUIGroup';
  scene.add(xrUiGroup);

  // ---------------------------------------------------------------------------
  // Theater Lighting Rig: Tier-Budgeted for Mobile (3 lights), Tablet (5 lights), Desktop (9 lights)
  // ---------------------------------------------------------------------------
  const lightBudget = qualityProfile.pointLightBudget;
  const ambientLight = new THREE.HemisphereLight(
    0xffe1b8,
    0x1a0b16,
    lightBudget === 'mobile' ? 0.72 : 0.48
  );
  scene.add(ambientLight);

  // Mobile uses a single warm DirectionalLight instead of 4 house PointLights + shadow SpotLight
  let mobileHouseKey = null;
  let heroKeySpot = null;
  let houseLightLeft = null;
  let houseLightRight = null;
  let houseLightRear = null;
  let stageUplight = null;

  if (lightBudget === 'mobile') {
    mobileHouseKey = new THREE.DirectionalLight(0xffcb84, 1.35);
    mobileHouseKey.position.set(2.5, 8.8, 3.2);
    auditoriumShellGroup.add(mobileHouseKey);
  } else {
    // Static shadow-casting key spotlight dedicated to the Hero 35mm Projector landmark
    heroKeySpot = new THREE.SpotLight(0xffe4b5, 22, 18, Math.PI * 0.28, 0.55, 1.3);
    heroKeySpot.position.set(1.8, 8.6, 8.1);
    heroKeySpot.target.position.set(0, 4.8, 9.45);
    heroKeySpot.castShadow = Boolean(qualityProfile.enableShadows);
    if (heroKeySpot.castShadow) {
      const sz = qualityProfile.shadowMapSize || 1024;
      heroKeySpot.shadow.mapSize.set(sz, sz);
      heroKeySpot.shadow.camera.near = 1.0;
      heroKeySpot.shadow.camera.far = 16.0;
      heroKeySpot.shadow.bias = -0.0005;
    }
    auditoriumShellGroup.add(heroKeySpot, heroKeySpot.target);

    houseLightLeft = new THREE.PointLight(0xffb562, 16, 20, 1.4);
    houseLightLeft.position.set(-7.6, 5.2, -1.2);
    auditoriumShellGroup.add(houseLightLeft);

    houseLightRight = new THREE.PointLight(0xffb562, 16, 20, 1.4);
    houseLightRight.position.set(7.6, 5.2, -1.2);
    auditoriumShellGroup.add(houseLightRight);

    if (lightBudget === 'desktop') {
      houseLightRear = new THREE.PointLight(0xffaa52, 14, 18, 1.4);
      houseLightRear.position.set(0, 7.6, 6.2);
      auditoriumShellGroup.add(houseLightRear);

      stageUplight = new THREE.PointLight(0xffcc70, 9, 14, 1.5);
      stageUplight.position.set(0, 1.5, -6.7);
      auditoriumShellGroup.add(stageUplight);
    }
  }

  // Dynamic Screen Bounce Lights (1 center light on mobile/tablet, 3-zone on desktop)
  const SCREEN_CENTER_Y = 3.85;
  const SCREEN_Z = -9.25;

  const screenBounceCenter = new THREE.PointLight(
    0x9fc8ff,
    lightBudget === 'mobile' ? 14 : 12,
    26,
    1.25
  );
  screenBounceCenter.position.set(0, SCREEN_CENTER_Y, SCREEN_Z + 2.4);
  screenAssemblyGroup.add(screenBounceCenter);

  let screenBounceLeft = null;
  let screenBounceRight = null;
  if (lightBudget === 'desktop') {
    screenBounceLeft = new THREE.PointLight(0x88b4f0, 7, 16, 1.4);
    screenBounceLeft.position.set(-4.4, SCREEN_CENTER_Y, SCREEN_Z + 1.8);
    screenAssemblyGroup.add(screenBounceLeft);

    screenBounceRight = new THREE.PointLight(0xffc987, 7, 16, 1.4);
    screenBounceRight.position.set(4.4, SCREEN_CENTER_Y, SCREEN_Z + 1.8);
    screenAssemblyGroup.add(screenBounceRight);
  }

  // Offscreen color sampler for live screen bounce lighting (disabled on mobile to avoid GPU readback stalls!)
  const sampleW = qualityProfile.videoSampleW || 16;
  const sampleH = qualityProfile.videoSampleH || 8;
  const sampleCanvas = qualityProfile.videoSampleIntervalMs > 0 ? document.createElement('canvas') : null;
  if (sampleCanvas) {
    sampleCanvas.width = sampleW;
    sampleCanvas.height = sampleH;
  }
  const sampleCtx = sampleCanvas ? sampleCanvas.getContext('2d', { willReadFrequently: true }) : null;
  const targetBounceLeft = new THREE.Color(0x7caae6);
  const targetBounceCenter = new THREE.Color(0xb2d2ff);
  const targetBounceRight = new THREE.Color(0xf2c27c);
  let targetBounceLum = 0.45;
  let lastSampleTime = 0;

  function sampleVideoBounceColor(nowMs) {
    const interval = qualityProfile.videoSampleIntervalMs || 0;
    if (interval <= 0 || !sampleCtx) {
      // Zero GPU readback on mobile: gently modulate cinema bounce luminance smoothly
      targetBounceLum = 0.52 + Math.sin(nowMs * 0.0012) * 0.1;
      return;
    }
    if (nowMs - lastSampleTime < interval) return;
    lastSampleTime = nowMs;
    if (video.readyState < 2 || video.paused) return;

    try {
      sampleCtx.drawImage(video, 0, 0, sampleW, sampleH);
      const data = sampleCtx.getImageData(0, 0, sampleW, sampleH).data;
      let lr = 0, lg = 0, lb = 0, lc = 0;
      let cr = 0, cg = 0, cb = 0, cc = 0;
      let rr = 0, rg = 0, rb = 0, rc = 0;
      const leftCut = Math.floor(sampleW * 0.32);
      const rightCut = Math.floor(sampleW * 0.68);

      for (let y = 0; y < sampleH; y++) {
        for (let x = 0; x < sampleW; x++) {
          const i = (y * sampleW + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          if (x < leftCut) { lr += r; lg += g; lb += b; lc++; }
          else if (x >= rightCut) { rr += r; rg += g; rb += b; rc++; }
          else { cr += r; cg += g; cb += b; cc++; }
        }
      }

      if (lc > 0) targetBounceLeft.setRGB(lr / (lc * 255), lg / (lc * 255), lb / (lc * 255));
      if (cc > 0) targetBounceCenter.setRGB(cr / (cc * 255), cg / (cc * 255), cb / (cc * 255));
      if (rc > 0) targetBounceRight.setRGB(rr / (rc * 255), rg / (rc * 255), rb / (rc * 255));
      targetBounceLum =
        targetBounceCenter.r * 0.299 + targetBounceCenter.g * 0.587 + targetBounceCenter.b * 0.114;
    } catch (_) {}
  }

  // ---------------------------------------------------------------------------
  // Universal Theater Object Pool Loading & Grounded Modular Assembly
  // ---------------------------------------------------------------------------
  let sconceAnchorsCache = [];

  const theaterPool = new TheaterObjectPool(scene, {
    auditoriumGroup: auditoriumShellGroup,
    screenGroup: screenAssemblyGroup,
    uiGroup: xrUiGroup,
    imagesBasePath: IMAGES_BASE,
    qualityProfile,
    proceduralOptions: {
      cinema_screen_assembly: () => ({
        video,
        defaultPosterUrl: DEFAULT_MOVIE.poster,
        initialTitle: currentMovie.title,
        initialAspectLabel: currentAspectLabel
      }),
      projector_beam_fx: () => ({
        beamStart: new THREE.Vector3(0, 7.12, 10.95),
        beamEnd: new THREE.Vector3(0, SCREEN_CENTER_Y, SCREEN_Z + 0.15),
        sconceAnchors: sconceAnchorsCache
      }),
      vr_spatial_console: () => ({
        formatTime
      })
    }
  });

  // Expose pool globally just like wormhole0
  window.TheaterObjectPool = TheaterObjectPool;
  window.theaterObjectPool = theaterPool;

  let poolReady = false;

  async function assemblePooledTheater() {
    await theaterPool.loadProceduralPools();

    // 1. Spawn Auditorium Shell first so we can query exact floor/riser/anchor geometry
    const auditoriumRoot = theaterPool.spawnProcedural('auditorium_shell');
    auditoriumController = auditoriumRoot && auditoriumRoot.userData.controller;
    const anchors = auditoriumController ? auditoriumController.getArchitecturalAnchors() : null;
    const seatLayout = auditoriumController ? auditoriumController.getSeatLayout() : [];
    sconceAnchorsCache = anchors ? anchors.sconces : [];

    // 2. Spawn Curved Screen, Proscenium & Motorized Velvet Curtains
    const screenRoot = theaterPool.spawnProcedural('cinema_screen_assembly');
    screenController = screenRoot && screenRoot.userData.controller;
    if (screenController) {
      screenController.updateCurtains(curtainsCurrent);
    }

    // 3. Spawn Volumetric Projector Beam, Dust Motes & Instanced Sconce Glow Halos
    const beamRoot = theaterPool.spawnProcedural('projector_beam_fx');
    beamFxController = beamRoot && beamRoot.userData.controller;
    if (beamFxController && anchors && typeof beamFxController.setSconceAnchors === 'function') {
      beamFxController.setSconceAnchors(anchors.sconces);
    }

    // 4. Spawn Floating VR Spatial Console
    vrHudRoot = theaterPool.spawnProcedural('vr_spatial_console');
    if (vrHudRoot) {
      vrHudRoot.visible = false;
      vrConsoleController = vrHudRoot.userData.controller;
    }

    vrInteractiveMeshes = [];
    if (vrConsoleController && vrConsoleController.panelMesh) {
      vrInteractiveMeshes.push(vrConsoleController.panelMesh);
    }
    if (screenController && screenController.screenMesh) {
      vrInteractiveMeshes.push(screenController.screenMesh);
    }

    // 5. Load & Spawn All Modular Meshy GLB Assets via InstancedAssetPool & Hero MeshPool
    await theaterPool.loadModularGlbPools();

    // Grounded Plush Cinema Armchairs (InstancedMesh pool — 76 chairs, 1-2 draw calls!)
    for (const st of seatLayout) {
      const surfaceY = auditoriumController
        ? auditoriumController.getFloorElevationAt(st.x, st.z, st.tier)
        : st.y;
      theaterPool.spawnInstancedAsset('art_deco_cinema_armchair', st.x, surfaceY, st.z, st.yaw, 1.0);
    }

    if (anchors) {
      // Grounded Art-Deco Wall Pilasters (InstancedMesh pool, grounded on exact riser/balcony elevation)
      for (const p of anchors.pilasters) {
        const level = p.z >= 5.0 ? 'balcony' : 'main';
        const baseY = auditoriumController
          ? auditoriumController.getFloorElevationAt(p.x, p.z, level)
          : p.y;
        const availHeight = Math.max(2.0, 9.6 - baseY);
        const scaleY = Math.min(1.0, availHeight / 8.6);
        theaterPool.spawnInstancedAsset('art_deco_wall_pilaster', p.x, baseY, p.z, p.yaw, {
          x: 0.42,
          y: scaleY,
          z: 0.24
        });
      }
      // Art-Deco Wall Sconces (InstancedMesh pool, mounted cleanly on pilaster face)
      for (const s of anchors.sconces) {
        theaterPool.spawnInstancedAsset('art_deco_wall_sconce', s.x, s.y, s.z, s.yaw, 1.0);
      }
      // Velvet Barrier Stanchions (InstancedMesh pool, flush on front floor y = 0)
      for (const st of anchors.stanchions) {
        const floorY = auditoriumController
          ? auditoriumController.getFloorElevationAt(st.x, st.z, 'main')
          : st.y;
        theaterPool.spawnInstancedAsset('art_deco_velvet_stanchion', st.x, floorY, st.z, st.yaw, 1.0);
      }
      // Art-Deco Stage Speaker Cabinets (InstancedMesh pool, flush on stage deck & floor)
      for (const sp of anchors.speakers) {
        const level = sp.y > 0.5 ? 'stage' : 'main';
        const surfaceY = auditoriumController
          ? auditoriumController.getFloorElevationAt(sp.x, sp.z, level)
          : sp.y;
        theaterPool.spawnInstancedAsset('art_deco_stage_speaker_cabinet', sp.x, surfaceY, sp.z, sp.yaw, 1.0);
      }
      // Hero Landmark: Vintage 35mm Cinema Projector (MeshPool with castShadow = true, flush on plinth)
      if (anchors.projector) {
        const proj = anchors.projector;
        theaterPool.spawnHeroAsset(
          'vintage_35mm_cinema_projector',
          proj.x,
          proj.y,
          proj.z,
          proj.yaw,
          1.0
        );
      }
    }

    theaterPool.commitInstancedPools();
    registerEnvMaterials(scene);
    setSceneEnvIntensity(0.65);
    if (qualityProfile.enableShadows) {
      renderer.shadowMap.needsUpdate = true;
    }
    poolReady = true;
    wakeRenderer();

    // Sync any already-selected movie or live video metadata
    if (video.readyState >= 2 && !video.paused && screenController) {
      screenController.activateLiveVideoTexture();
    }
    if (video.videoWidth > 0 && video.videoHeight > 0 && screenController) {
      screenController.setVideoAspect(video.videoWidth, video.videoHeight, currentMovie.title, currentAspectLabel);
    }
  }

  onVideoAspect3D = (videoW, videoH, aspectLabel) => {
    if (screenController) screenController.setVideoAspect(videoW, videoH, currentMovie.title, aspectLabel);
    if (isInXR) redrawVrConsole();
    wakeRenderer();
  };

  onMovieChanged3D = (movie, token) => {
    if (screenController) screenController.setMovie(movie, currentAspectLabel, token);
    if (isInXR) redrawVrConsole();
    wakeRenderer();
  };

  // ---------------------------------------------------------------------------
  // VR Spatial Console Helpers & WebXR Laser Controllers
  // ---------------------------------------------------------------------------
  function redrawVrConsole() {
    if (!vrConsoleController) return;
    const movieIdx = Math.max(0, movieCatalog.findIndex((m) => m.id === currentMovie.id));
    const movieCounter = movieCatalog.length > 1 ? ` (${movieIdx + 1}/${movieCatalog.length})` : '';
    vrConsoleController.draw({
      paused: video.paused,
      muted: video.muted,
      currentTime: video.currentTime,
      duration: video.duration,
      hoveredButtonId: hoveredVrButtonId,
      headerText: `${currentMovie.title.toUpperCase().slice(0, 26)}${movieCounter}  •  ${SEATS[currentSeatKey].label}`
    });
  }

  function handleVrPanelClickAtUv(uv) {
    if (!vrConsoleController) return;
    const hit = vrConsoleController.hitTestUv(uv);
    if (!hit) return;

    if (hit.type === 'seek') {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
      video.currentTime = hit.frac * dur;
      redrawVrConsole();
      return;
    }

    switch (hit.id) {
      case 'play': togglePlayPause(); break;
      case 'rew': seekRelative(-10); break;
      case 'fwd': seekRelative(10); break;
      case 'movie': switchMovieRelative(1); break;
      case 'mute': toggleMute(); break;
      case 'seat': {
        const nextIdx = (SEAT_KEYS.indexOf(currentSeatKey) + 1) % SEAT_KEYS.length;
        setSeat(SEAT_KEYS[nextIdx], true);
        break;
      }
      case 'lights': cycleHouseLights(); break;
      case 'exit':
        if (activeXrSession) activeXrSession.end().catch(() => {});
        break;
    }
    redrawVrConsole();
  }

  const xrRaycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();
  const xrControllers = [];

  function buildXrController(index) {
    const controller = renderer.xr.getController(index);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -10)
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.72 });
    const laser = new THREE.Line(lineGeo, lineMat);
    laser.name = 'XRLaser';
    laser.visible = false;
    controller.add(laser);

    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.015, 0.032, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide })
    );
    reticle.visible = false;
    scene.add(reticle);

    controller.addEventListener('connected', () => { laser.visible = true; });
    controller.addEventListener('disconnected', () => {
      laser.visible = false;
      reticle.visible = false;
    });

    controller.addEventListener('selectstart', () => {
      if (vrInteractiveMeshes.length === 0) return;
      tempMatrix.identity().extractRotation(controller.matrixWorld);
      xrRaycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
      xrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
      const hits = xrRaycaster.intersectObjects(vrInteractiveMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        if (vrConsoleController && hit.object === vrConsoleController.panelMesh && hit.uv) {
          handleVrPanelClickAtUv(hit.uv);
        } else if (screenController && hit.object === screenController.screenMesh) {
          togglePlayPause();
        }
      }
    });

    cameraRig.add(controller);
    xrControllers.push({ controller, laser, reticle });
  }

  buildXrController(0);
  buildXrController(1);

  // ---------------------------------------------------------------------------
  // Playback, Seating, Lighting & Curtain Controls
  // ---------------------------------------------------------------------------
  function activateLiveVideoTexture() {
    if (screenController) screenController.activateLiveVideoTexture();
  }

  function syncPlayUi() {
    const playing = !video.paused && !video.ended;
    if (playIcon) playIcon.toggleAttribute('hidden', playing);
    if (pauseIcon) pauseIcon.toggleAttribute('hidden', !playing);
    if (playPauseText) playPauseText.textContent = playing ? 'Pause' : 'Play';
    if (playPauseBtn) {
      playPauseBtn.setAttribute('aria-pressed', String(playing));
      playPauseBtn.setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
    }
    if (playing) {
      hasStartedOnce = true;
      if (featureOverlay) featureOverlay.classList.add('is-hidden');
      if (curtainsManualOverride === null) curtainsOpenTarget = 1.0;
      wakeHud();
    } else {
      document.body.classList.remove('hud-idle');
      clearTimeout(hudIdleTimer);
    }
    if (isInXR) redrawVrConsole();
    wakeRenderer();
  }

  function syncAudioUi() {
    const muted = video.muted || video.volume === 0;
    if (volOnIcon) volOnIcon.toggleAttribute('hidden', muted);
    if (volOffIcon) volOffIcon.toggleAttribute('hidden', !muted);
    if (muteBtn) {
      muteBtn.setAttribute('aria-pressed', String(muted));
      muteBtn.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
    }
    if (volumeSlider) {
      const val = video.muted ? 0 : video.volume;
      volumeSlider.value = String(val);
      volumeSlider.style.setProperty('--progress', `${val * 100}%`);
    }
  }

  function syncTimelineUi() {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
    const cur = video.currentTime || 0;
    if (durationLabel) durationLabel.textContent = formatTime(dur);
    if (currentTimeLabel) currentTimeLabel.textContent = formatTime(cur);
    if (seekSlider && !isSeeking) {
      seekSlider.max = String(dur);
      seekSlider.value = String(cur);
      const pct = THREE.MathUtils.clamp((cur / dur) * 100, 0, 100);
      seekSlider.style.setProperty('--progress', `${pct}%`);
    }
    if (seekSlider && video.buffered && video.buffered.length > 0) {
      const bufEnd = video.buffered.end(video.buffered.length - 1);
      const bufPct = THREE.MathUtils.clamp((bufEnd / dur) * 100, 0, 100);
      seekSlider.style.setProperty('--buffered', `${bufPct}%`);
    }
  }

  function playVideo() {
    activateLiveVideoTexture();
    const p = video.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        activateLiveVideoTexture();
        syncPlayUi();
      }).catch((err) => {
        console.warn('[TheaterXR] Playback requires user gesture:', err);
        showToast('Click Play again to start audio playback');
      });
    }
  }

  function togglePlayPause() {
    if (video.paused || video.ended) playVideo();
    else {
      video.pause();
      syncPlayUi();
    }
  }

  function seekRelative(deltaSec) {
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
    video.currentTime = THREE.MathUtils.clamp(video.currentTime + deltaSec, 0, dur);
    syncTimelineUi();
    showToast(`${deltaSec > 0 ? '+' : ''}${deltaSec}s (${formatTime(video.currentTime)})`);
  }

  function toggleMute() {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.7;
    syncAudioUi();
    showToast(video.muted ? 'Audio Muted' : `Volume ${Math.round(video.volume * 100)}%`);
  }

  function setSeat(seatKey, announce = true) {
    if (!SEATS[seatKey]) return;
    currentSeatKey = seatKey;
    targetLookYaw = 0;
    targetLookPitch = 0;
    if (seatSelect) seatSelect.value = seatKey;
    if (isInXR && xrModeType === 'vr') {
      cameraRig.position.copy(SEATS[seatKey].vrFloorPos);
      positionVrHudForSeat();
    }
    if (announce) showToast(`Seat: ${SEATS[seatKey].label}`);
    wakeRenderer();
  }

  function cycleHouseLights() {
    currentLightModeIdx = (currentLightModeIdx + 1) % LIGHT_MODES.length;
    const mode = LIGHT_MODES[currentLightModeIdx];
    const labelMap = { auto: 'Lights: Auto', dim: 'Lights: Cinema', bright: 'Lights: House' };
    if (lightsLabel) lightsLabel.textContent = labelMap[mode];
    showToast(labelMap[mode]);
    wakeRenderer();
  }

  function toggleCurtains() {
    const isCurrentlyOpen = curtainsOpenTarget > 0.6;
    curtainsManualOverride = !isCurrentlyOpen;
    curtainsOpenTarget = curtainsManualOverride ? 1.0 : 0.0;
    if (curtainsBtn) curtainsBtn.setAttribute('aria-pressed', String(curtainsManualOverride));
    showToast(curtainsManualOverride ? 'Opening Velvet Curtains' : 'Closing Velvet Curtains');
    wakeRenderer();
  }

  function recenterView() {
    targetLookYaw = 0;
    targetLookPitch = 0;
    showToast('View Centered on Screen');
    wakeRenderer();
  }

  function positionVrHudForSeat() {
    if (!vrHudRoot) return;
    if (xrModeType === 'ar') {
      vrHudRoot.position.set(0, 0.92, -2.55);
      vrHudRoot.scale.setScalar(0.55);
      vrHudRoot.rotation.set(-0.22, 0, 0);
    } else {
      const seatFloor = SEATS[currentSeatKey].vrFloorPos;
      vrHudRoot.position.set(0, seatFloor.y + 0.85, seatFloor.z - 2.95);
      vrHudRoot.scale.setScalar(0.72);
      vrHudRoot.rotation.set(-0.26, 0, 0);
    }
  }

  // ---------------------------------------------------------------------------
  // Native WebXR Session Management (Immersive VR & AR)
  // ---------------------------------------------------------------------------
  async function startXRSession(mode) {
    if (!navigator.xr) {
      showToast('WebXR is not available in this browser');
      return;
    }
    if (activeXrSession) {
      await activeXrSession.end().catch(() => {});
      return;
    }
    try {
      const session = await navigator.xr.requestSession(mode, {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
      });
      activeXrSession = session;
      isInXR = true;
      xrModeType = mode === 'immersive-ar' ? 'ar' : 'vr';
      apply2DMode(false, false);

      if (xrModeType === 'ar') {
        auditoriumShellGroup.visible = false;
        scene.background = null;
        scene.fog = null;
        renderer.setClearAlpha(0);
        screenAssemblyGroup.position.set(0, -0.55, 4.9);
        screenAssemblyGroup.scale.setScalar(0.42);
        cameraRig.position.set(0, 0, 0);
      } else {
        auditoriumShellGroup.visible = true;
        scene.background = new THREE.Color(THEATER_HORIZON_COLOR);
        scene.fog = new THREE.FogExp2(THEATER_HORIZON_COLOR, 0.016);
        renderer.setClearAlpha(1);
        screenAssemblyGroup.position.set(0, 0, 0);
        screenAssemblyGroup.scale.setScalar(1);
        cameraRig.position.copy(SEATS[currentSeatKey].vrFloorPos);
      }

      if (vrHudRoot) vrHudRoot.visible = true;
      theaterPool.resetFrustumCulling();
      positionVrHudForSeat();
      redrawVrConsole();

      session.addEventListener('end', () => {
        activeXrSession = null;
        isInXR = false;
        xrModeType = null;
        if (vrHudRoot) vrHudRoot.visible = false;
        auditoriumShellGroup.visible = true;
        scene.background = new THREE.Color(THEATER_HORIZON_COLOR);
        scene.fog = new THREE.FogExp2(THEATER_HORIZON_COLOR, 0.016);
        renderer.setClearAlpha(1);
        screenAssemblyGroup.position.set(0, 0, 0);
        screenAssemblyGroup.scale.setScalar(1);
        cameraRig.position.set(0, 0, 0);
        camera.position.copy(SEATS[currentSeatKey].pos);
        camera.lookAt(SEATS[currentSeatKey].lookAt);
        wakeHud();
      });

      await renderer.xr.setSession(session);
      if (video.paused) playVideo();
    } catch (err) {
      console.warn(`[TheaterXR] Could not start ${mode} session:`, err);
      showToast(`Unable to start ${mode === 'immersive-ar' ? 'AR' : 'VR'} session`);
    }
  }

  async function detectWebXRSupport() {
    let vrOk = false;
    let arOk = false;
    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      [vrOk, arOk] = await Promise.all([
        navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
        navigator.xr.isSessionSupported('immersive-ar').catch(() => false)
      ]);
    }
    if (enterVrBtn) enterVrBtn.hidden = !vrOk;
    if (overlayVrBtn) overlayVrBtn.hidden = !vrOk;
    if (enterArBtn) enterArBtn.hidden = !arOk;

    if (xrStatusPill && xrStatusText) {
      if (vrOk || arOk) {
        xrStatusPill.classList.add('is-ready');
        xrStatusText.textContent = vrOk && arOk ? 'WebXR VR & AR Ready' : vrOk ? 'WebXR VR Ready' : 'WebXR AR Ready';
      } else {
        xrStatusText.textContent = `3D Cinema • ${qualityProfile.label}`;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Pointer Look-Around & Click-to-Play on the 3D Cinema Screen
  // ---------------------------------------------------------------------------
  const pointerRaycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = 0;
  let dragStartYaw = 0;
  let dragStartPitch = 0;

  canvas.addEventListener('pointerdown', (e) => {
    if (isInXR || is2DMode) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragMoved = 0;
    dragStartYaw = targetLookYaw;
    dragStartPitch = targetLookPitch;
    canvas.setPointerCapture(e.pointerId);
    wakeHud();
    wakeRenderer();
  });

  canvas.addEventListener('pointermove', (e) => {
    wakeHud();
    if (!isDragging || isInXR || is2DMode) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    dragMoved = Math.max(dragMoved, Math.hypot(dx, dy));
    targetLookYaw = THREE.MathUtils.clamp(dragStartYaw + dx * 0.0032, -0.92, 0.92);
    targetLookPitch = THREE.MathUtils.clamp(dragStartPitch + dy * 0.0024, -0.32, 0.52);
    wakeRenderer();
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}

    if (dragMoved < 7 && !isInXR && !is2DMode && screenController && screenController.screenMesh) {
      const rect = canvas.getBoundingClientRect();
      pointerNdc.set(
        ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1,
        -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1
      );
      pointerRaycaster.setFromCamera(pointerNdc, camera);
      const hits = pointerRaycaster.intersectObject(screenController.screenMesh, false);
      if (hits.length > 0) togglePlayPause();
    }
  });

  // ---------------------------------------------------------------------------
  // Event Binding (Video Events, Top/Bottom Pull-Tab Drawers, Keyboard Shortcuts)
  // ---------------------------------------------------------------------------
  function bindCommonControls(has3D) {
    video.addEventListener('loadedmetadata', () => {
      syncTimelineUi();
      activateLiveVideoTexture();
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        const aspectLabel = describeAspectRatio(video.videoWidth, video.videoHeight);
        updateMovieChromeText(currentMovie, aspectLabel);
        if (videoFrame2d) {
          videoFrame2d.style.setProperty('--video-aspect', `${video.videoWidth} / ${video.videoHeight}`);
        }
        if (typeof onVideoAspect3D === 'function') {
          onVideoAspect3D(video.videoWidth, video.videoHeight, aspectLabel);
        }
      }
    });
    video.addEventListener('error', () => showToast(`Unable to load "${currentMovie.title}"`));
    video.addEventListener('loadeddata', activateLiveVideoTexture);
    video.addEventListener('canplay', activateLiveVideoTexture);
    video.addEventListener('timeupdate', syncTimelineUi);
    video.addEventListener('progress', syncTimelineUi);
    video.addEventListener('play', syncPlayUi);
    video.addEventListener('pause', syncPlayUi);
    video.addEventListener('ended', syncPlayUi);
    video.addEventListener('volumechange', syncAudioUi);

    if (bigPlayBtn) bigPlayBtn.addEventListener('click', playVideo);
    if (playPauseBtn) playPauseBtn.addEventListener('click', togglePlayPause);
    if (rewindBtn) rewindBtn.addEventListener('click', () => seekRelative(-10));
    if (forwardBtn) forwardBtn.addEventListener('click', () => seekRelative(10));
    if (muteBtn) muteBtn.addEventListener('click', toggleMute);

    if (volumeSlider) {
      volumeSlider.addEventListener('input', () => {
        const v = Number(volumeSlider.value);
        video.volume = v;
        video.muted = v === 0;
        syncAudioUi();
      });
    }

    if (seekSlider) {
      seekSlider.addEventListener('pointerdown', () => { isSeeking = true; });
      seekSlider.addEventListener('input', () => {
        const val = Number(seekSlider.value);
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 32;
        if (currentTimeLabel) currentTimeLabel.textContent = formatTime(val);
        seekSlider.style.setProperty('--progress', `${(val / dur) * 100}%`);
      });
      seekSlider.addEventListener('change', () => {
        video.currentTime = Number(seekSlider.value);
        isSeeking = false;
        syncTimelineUi();
      });
    }

    if (loopBtn) {
      loopBtn.classList.toggle('is-active', video.loop);
      loopBtn.addEventListener('click', () => {
        video.loop = !video.loop;
        loopBtn.setAttribute('aria-pressed', String(video.loop));
        loopBtn.classList.toggle('is-active', video.loop);
        showToast(video.loop ? 'Loop Enabled' : 'Loop Disabled');
      });
    }

    if (speedSelect) {
      speedSelect.addEventListener('change', () => {
        const rate = Number(speedSelect.value) || 1;
        video.playbackRate = rate;
        showToast(`Speed: ${rate}x`);
      });
    }

    if (movieSelect) {
      movieSelect.addEventListener('change', () => {
        selectMovie(movieSelect.value, { autoplay: true, announce: true });
      });
    }

    const openMovieLibrary = () => {
      if (!movieLibraryDialog) return;
      document.body.classList.remove('hud-idle');
      renderMovieLibraryList();
      movieLibraryDialog.showModal();
    };

    if (moviePickerBtn) moviePickerBtn.addEventListener('click', openMovieLibrary);
    if (overlayMoviesBtn) overlayMoviesBtn.addEventListener('click', openMovieLibrary);
    if (closeMovieDialogBtn && movieLibraryDialog) {
      closeMovieDialogBtn.addEventListener('click', () => movieLibraryDialog.close());
    }
    if (refreshMoviesBtn) {
      refreshMoviesBtn.addEventListener('click', () => refreshMovieCatalog({ silent: false, applyUrlParam: false }));
    }
    if (movieSearchInput) {
      movieSearchInput.addEventListener('input', () => renderMovieLibraryList());
    }

    if (seatSelect) seatSelect.addEventListener('change', () => { setSeat(seatSelect.value, true); wakeRenderer(); });
    if (qualitySelect) {
      qualitySelect.addEventListener('change', () => {
        const nextPref = qualitySelect.value;
        try {
          if (nextPref === 'auto') window.localStorage.removeItem(QUALITY_STORAGE_KEY);
          else window.localStorage.setItem(QUALITY_STORAGE_KEY, nextPref);
        } catch (_) {}
        showToast(`Applying ${nextPref.toUpperCase()} graphics tier…`);
        setTimeout(() => {
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('quality');
            window.location.href = url.toString();
          } catch (_) {
            window.location.reload();
          }
        }, 220);
      });
    }
    if (lightsBtn) lightsBtn.addEventListener('click', () => { cycleHouseLights(); wakeRenderer(); });
    if (curtainsBtn) curtainsBtn.addEventListener('click', () => { toggleCurtains(); wakeRenderer(); });
    if (recenterBtn) recenterBtn.addEventListener('click', () => { recenterView(); wakeRenderer(); });

    if (toggle2dBtn) toggle2dBtn.addEventListener('click', () => apply2DMode(!is2DMode, true));
    if (overlay2dBtn) {
      overlay2dBtn.addEventListener('click', () => {
        apply2DMode(true, true);
        playVideo();
      });
    }

    if (enterVrBtn) enterVrBtn.addEventListener('click', () => startXRSession('immersive-vr'));
    if (overlayVrBtn) overlayVrBtn.addEventListener('click', () => startXRSession('immersive-vr'));
    if (enterArBtn) enterArBtn.addEventListener('click', () => startXRSession('immersive-ar'));

    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', () => {
        if (!document.fullscreenElement) {
          (document.documentElement.requestFullscreen || stageEl.requestFullscreen)
            .call(document.documentElement)
            .catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      });
      document.addEventListener('fullscreenchange', () => {
        const isFs = Boolean(document.fullscreenElement);
        fullscreenBtn.setAttribute('aria-pressed', String(isFs));
        fullscreenBtn.classList.toggle('is-active', isFs);
      });
    }

    if (helpDialogBtn && helpDialog) {
      helpDialogBtn.addEventListener('click', () => {
        document.body.classList.remove('hud-idle');
        helpDialog.showModal();
      });
    }
    if (closeHelpDialogBtn && helpDialog) {
      closeHelpDialogBtn.addEventListener('click', () => helpDialog.close());
    }

    // Bottom Controls Pull-Tab: Click Toggle + Vertical Swipe/Drag-to-Slide
    if (controlsTabBtn && theaterDockWrap && theaterDockTray && theaterDock) {
      let tabDragActive = false;
      let tabDragMoved = false;
      let suppressNextTabClick = false;
      let tabDragStartY = 0;
      let tabDragStartOffset = 0;
      let tabDragDockHeight = 140;

      controlsTabBtn.addEventListener('click', () => {
        if (suppressNextTabClick) { suppressNextTabClick = false; return; }
        toggleControlsDrawer(false);
      });

      controlsTabBtn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        tabDragActive = true;
        tabDragMoved = false;
        tabDragStartY = e.clientY;
        tabDragDockHeight = Math.max(theaterDock.getBoundingClientRect().height || 140, 48);
        tabDragStartOffset = isControlsOpen ? 0 : tabDragDockHeight;
        try { controlsTabBtn.setPointerCapture(e.pointerId); } catch (_) {}
      });

      controlsTabBtn.addEventListener('pointermove', (e) => {
        if (!tabDragActive) return;
        const dy = e.clientY - tabDragStartY;
        if (!tabDragMoved && Math.abs(dy) > 6) {
          tabDragMoved = true;
          theaterDockWrap.classList.add('is-dragging');
          theaterDock.inert = false;
        }
        if (tabDragMoved) {
          const nextOffset = THREE.MathUtils.clamp(tabDragStartOffset + dy, 0, tabDragDockHeight);
          theaterDockTray.style.transform = `translateY(${nextOffset}px)`;
        }
      });

      const finishTabDrag = (e) => {
        if (!tabDragActive) return;
        tabDragActive = false;
        try { controlsTabBtn.releasePointerCapture(e.pointerId); } catch (_) {}
        theaterDockWrap.classList.remove('is-dragging');
        theaterDockTray.style.transform = '';
        if (tabDragMoved) {
          suppressNextTabClick = true;
          setTimeout(() => { suppressNextTabClick = false; }, 0);
          const dy = e.clientY - tabDragStartY;
          const threshold = Math.min(tabDragDockHeight * 0.28, 42);
          setControlsOpen(isControlsOpen ? dy <= threshold : dy < -threshold, false);
        }
      };

      controlsTabBtn.addEventListener('pointerup', finishTabDrag);
      controlsTabBtn.addEventListener('pointercancel', finishTabDrag);
    }

    // Top Controls Pull-Tab: Click Toggle + Vertical Swipe/Drag-to-Slide
    if (topTabBtn && theaterHeaderWrap && theaterHeaderTray && theaterHeader) {
      let topDragActive = false;
      let topDragMoved = false;
      let suppressNextTopClick = false;
      let topDragStartY = 0;
      let topDragStartOffset = 0;
      let topDragHeaderHeight = 76;

      topTabBtn.addEventListener('click', () => {
        if (suppressNextTopClick) { suppressNextTopClick = false; return; }
        toggleTopMenu(false);
      });

      topTabBtn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        topDragActive = true;
        topDragMoved = false;
        topDragStartY = e.clientY;
        topDragHeaderHeight = Math.max(theaterHeader.getBoundingClientRect().height || 76, 48);
        topDragStartOffset = isTopMenuOpen ? 0 : -topDragHeaderHeight;
        try { topTabBtn.setPointerCapture(e.pointerId); } catch (_) {}
      });

      topTabBtn.addEventListener('pointermove', (e) => {
        if (!topDragActive) return;
        const dy = e.clientY - topDragStartY;
        if (!topDragMoved && Math.abs(dy) > 6) {
          topDragMoved = true;
          theaterHeaderWrap.classList.add('is-dragging');
          theaterHeader.inert = false;
        }
        if (topDragMoved) {
          const nextY = THREE.MathUtils.clamp(topDragStartOffset + dy, -topDragHeaderHeight, 0);
          theaterHeaderTray.style.transform = `translateY(${nextY}px)`;
        }
      });

      const finishTopDrag = (e) => {
        if (!topDragActive) return;
        topDragActive = false;
        try { topTabBtn.releasePointerCapture(e.pointerId); } catch (_) {}
        theaterHeaderWrap.classList.remove('is-dragging');
        theaterHeaderTray.style.transform = '';
        if (topDragMoved) {
          suppressNextTopClick = true;
          setTimeout(() => { suppressNextTopClick = false; }, 0);
          const dy = e.clientY - topDragStartY;
          const threshold = Math.min(topDragHeaderHeight * 0.28, 36);
          setTopMenuOpen(isTopMenuOpen ? dy >= -threshold : dy > threshold, false);
        }
      };

      topTabBtn.addEventListener('pointerup', finishTopDrag);
      topTabBtn.addEventListener('pointercancel', finishTopDrag);
    }

    document.addEventListener('keydown', (e) => {
      if (isAnyModalOpen()) return;
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

      wakeHud();
      switch (e.key.toLowerCase()) {
        case 'u': e.preventDefault(); toggleTopMenu(true); break;
        case 't': e.preventDefault(); toggleControlsDrawer(true); break;
        case 'escape':
          if (isControlsOpen || isTopMenuOpen) {
            e.preventDefault();
            const hadControlsOpen = isControlsOpen;
            if (isControlsOpen) {
              setControlsOpen(false, false);
              if (controlsTabBtn) controlsTabBtn.focus();
            }
            if (isTopMenuOpen) {
              setTopMenuOpen(false, false);
              if (!hadControlsOpen && topTabBtn) topTabBtn.focus();
            }
          }
          break;
        case 'o':
          if (movieLibraryDialog) {
            e.preventDefault();
            document.body.classList.remove('hud-idle');
            renderMovieLibraryList();
            movieLibraryDialog.showModal();
          }
          break;
        case '[': e.preventDefault(); switchMovieRelative(-1); break;
        case ']': e.preventDefault(); switchMovieRelative(1); break;
        case ' ':
        case 'k': e.preventDefault(); togglePlayPause(); break;
        case 'arrowleft': e.preventDefault(); seekRelative(-5); break;
        case 'arrowright': e.preventDefault(); seekRelative(5); break;
        case 'j': seekRelative(-10); break;
        case 'l': seekRelative(10); break;
        case 'm': toggleMute(); break;
        case 'h': cycleHouseLights(); break;
        case 'c': toggleCurtains(); break;
        case 'f': if (fullscreenBtn) fullscreenBtn.click(); break;
        case 'r': recenterView(); break;
        case '1': setSeat('prime', true); break;
        case '2': setSeat('front', true); break;
        case '3': setSeat('balcony', true); break;
        case '4': setSeat('booth', true); break;
      }
    });

    window.addEventListener('mousemove', wakeHud, { passive: true });
    window.addEventListener('touchstart', wakeHud, { passive: true });

    if (has3D) {
      let resizeRaf = 0;
      window.addEventListener('resize', () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          updateResponsiveCameraFov();
          renderer.setPixelRatio(currentDpr);
          renderer.setSize(window.innerWidth, window.innerHeight, false);
          wakeRenderer();
        });
      });

      // Efficient background processing: pause WebGL rendering when hidden or skipped by content-visibility
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          clock.getDelta();
          wakeRenderer();
        }
      });

      if (stageEl) {
        if ('contentVisibility' in document.documentElement.style) {
          stageEl.addEventListener('contentvisibilityautostatechange', (event) => {
            isStageVisible = !event.skipped;
            if (isStageVisible) {
              clock.getDelta();
              wakeRenderer();
            }
          });
        } else if (typeof IntersectionObserver !== 'undefined') {
          const stageObserver = new IntersectionObserver((entries) => {
            for (const entry of entries) {
              isStageVisible = entry.isIntersecting;
              if (isStageVisible) wakeRenderer();
            }
          }, { rootMargin: '150px' });
          stageObserver.observe(stageEl);
        }
      }
    }

    syncAudioUi();
    syncTimelineUi();
    syncPlayUi();
  }

  bindCommonControls(true);
  detectWebXRSupport();

  // Prioritize pooled 3D graphics startup first; defer secondary catalog scans slightly so mobile boots fast
  const scheduleCatalogRefresh = () => {
    refreshMovieCatalog({ silent: true, applyUrlParam: true });
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(scheduleCatalogRefresh, { timeout: 1400 });
  } else {
    setTimeout(scheduleCatalogRefresh, 650);
  }

  assemblePooledTheater().catch((err) => {
    console.error('[TheaterXR] Error assembling pooled WebXR theater:', err);
  });

  // ---------------------------------------------------------------------------
  // Main Render Loop (Adaptive DPR, Idle Frame Pacing, 2D/Hidden Pause, WebXR)
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const desiredLookPoint = new THREE.Vector3();
  const baseLookDir = new THREE.Vector3();
  const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  let lastVrHudRedraw = 0;
  let lastRenderMs = 0;
  let frameTimeAccum = 0;
  let frameTimeSamples = 0;
  let lastAdaptiveAdjustMs = 0;

  renderer.setAnimationLoop((timestamp) => {
    // Hard pause when tab is hidden, stage is skipped, or 2D Cinema Player is active
    if (!isInXR && (document.hidden || !isStageVisible || is2DMode)) {
      return;
    }

    const nowMs = typeof timestamp === 'number' ? timestamp : performance.now();
    const isPlayingVideo = !video.paused && !video.ended;

    // Check whether camera, curtains, and lights have settled to allow low-power idle pacing
    const seat = SEATS[currentSeatKey];
    const lightMode = LIGHT_MODES[currentLightModeIdx];
    const targetHouseLevel =
      lightMode === 'bright' ? 1.0 : lightMode === 'dim' ? 0.22 : video.paused ? 0.84 : 0.28;

    const animActive =
      isInXR ||
      isPlayingVideo ||
      isDragging ||
      needsRenderWake ||
      Math.abs(curtainsOpenTarget - curtainsCurrent) > 0.002 ||
      Math.abs(targetHouseLevel - houseLightsCurrent) > 0.003 ||
      Math.abs(targetLookYaw - lookYaw) > 0.001 ||
      Math.abs(targetLookPitch - lookPitch) > 0.001 ||
      currentCamPos.distanceToSquared(seat.pos) > 0.0004;

    if (!animActive) {
      const minIdleInterval = 1000 / Math.max(1, qualityProfile.targetIdleFps || 6);
      if (nowMs - lastRenderMs < minIdleInterval) {
        return;
      }
    }

    const rawFrameDeltaMs = lastRenderMs > 0 ? nowMs - lastRenderMs : 16.6;
    lastRenderMs = nowMs;
    needsRenderWake = false;

    // Dynamic Adaptive Resolution Scaling (keeps Moto G Play 2024 & mid-range tablets smooth)
    if (!isInXR && qualityProfile.adaptiveDpr && animActive && poolReady && rawFrameDeltaMs < 250) {
      frameTimeAccum += rawFrameDeltaMs;
      frameTimeSamples += 1;
      if (frameTimeSamples >= 45 && nowMs - lastAdaptiveAdjustMs > 1800) {
        const avgMs = frameTimeAccum / frameTimeSamples;
        frameTimeAccum = 0;
        frameTimeSamples = 0;
        if (avgMs > 28 && currentDpr > qualityProfile.minDpr + 0.01) {
          currentDpr = Math.max(qualityProfile.minDpr, Number((currentDpr - 0.12).toFixed(2)));
          renderer.setPixelRatio(currentDpr);
          renderer.setSize(window.innerWidth, window.innerHeight, false);
          adaptiveScaleCount += 1;
          lastAdaptiveAdjustMs = nowMs;
        } else if (avgMs < 15.5 && currentDpr < qualityProfile.maxDpr - 0.01) {
          currentDpr = Math.min(qualityProfile.maxDpr, Number((currentDpr + 0.08).toFixed(2)));
          renderer.setPixelRatio(currentDpr);
          renderer.setSize(window.innerWidth, window.innerHeight, false);
          adaptiveScaleCount += 1;
          lastAdaptiveAdjustMs = nowMs;
        }
      }
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    if (isPlayingVideo && video.readyState >= 2) {
      activateLiveVideoTexture();
      sampleVideoBounceColor(nowMs);
    }

    // Smooth curtain travel
    const curtainLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 2.6);
    curtainsCurrent += (curtainsOpenTarget - curtainsCurrent) * curtainLerp;
    if (screenController) screenController.updateCurtains(curtainsCurrent);

    // Smooth house lighting + IBL environment dimming
    houseLightsCurrent += (targetHouseLevel - houseLightsCurrent) * Math.min(1, dt * 2.2);

    if (lightBudget === 'mobile') {
      ambientLight.intensity = THREE.MathUtils.lerp(0.45, 1.15, houseLightsCurrent);
      if (mobileHouseKey) mobileHouseKey.intensity = THREE.MathUtils.lerp(0.5, 1.95, houseLightsCurrent);
    } else {
      ambientLight.intensity = THREE.MathUtils.lerp(0.24, 0.72, houseLightsCurrent);
      setSceneEnvIntensity(THREE.MathUtils.lerp(0.32, 0.82, houseLightsCurrent));
      if (heroKeySpot) heroKeySpot.intensity = THREE.MathUtils.lerp(8, 26, houseLightsCurrent);
      if (houseLightLeft) houseLightLeft.intensity = houseLightsCurrent * 20;
      if (houseLightRight) houseLightRight.intensity = houseLightsCurrent * 20;
      if (houseLightRear) houseLightRear.intensity = houseLightsCurrent * 16;
      if (stageUplight) stageUplight.intensity = houseLightsCurrent * 11;
    }

    // Live screen bounce lighting
    const playingFactor = video.paused ? 0.55 : 1.0;
    const bounceLerp = Math.min(1, dt * 4.5);
    screenBounceCenter.color.lerp(targetBounceCenter, bounceLerp);
    if (screenBounceLeft) screenBounceLeft.color.lerp(targetBounceLeft, bounceLerp);
    if (screenBounceRight) screenBounceRight.color.lerp(targetBounceRight, bounceLerp);

    const lumScale = (0.45 + targetBounceLum * 0.95) * playingFactor * (0.25 + curtainsCurrent * 0.75);
    screenBounceCenter.intensity = (lightBudget === 'mobile' ? 16 : 15) * lumScale;
    if (screenBounceLeft) screenBounceLeft.intensity = 9 * lumScale;
    if (screenBounceRight) screenBounceRight.intensity = 9 * lumScale;

    if (auditoriumController) {
      auditoriumController.update(elapsed, houseLightsCurrent, prefersReducedMotion);
    }
    if (beamFxController) {
      beamFxController.update(dt, elapsed, {
        bounceColor: screenBounceCenter.color,
        targetBounceLum,
        isPaused: video.paused,
        curtainsCurrent,
        houseLightsCurrent,
        prefersReducedMotion
      });
    }

    // Camera seating / WebXR controller lasers
    if (!isInXR) {
      const seatLerp = prefersReducedMotion ? 1 : Math.min(1, dt * 4.2);
      currentCamPos.lerp(seat.pos, seatLerp);
      currentLookTarget.lerp(seat.lookAt, seatLerp);

      lookYaw += (targetLookYaw - lookYaw) * Math.min(1, dt * 8.5);
      lookPitch += (targetLookPitch - lookPitch) * Math.min(1, dt * 8.5);

      camera.position.copy(currentCamPos);
      baseLookDir.subVectors(currentLookTarget, currentCamPos).normalize();
      lookEuler.set(lookPitch, lookYaw, 0, 'YXZ');
      baseLookDir.applyEuler(lookEuler);
      desiredLookPoint.copy(currentCamPos).add(baseLookDir);
      camera.lookAt(desiredLookPoint);
    } else {
      let nextHovered = null;
      for (const item of xrControllers) {
        if (!item.laser.visible || vrInteractiveMeshes.length === 0) continue;
        tempMatrix.identity().extractRotation(item.controller.matrixWorld);
        xrRaycaster.ray.origin.setFromMatrixPosition(item.controller.matrixWorld);
        xrRaycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        const hits = xrRaycaster.intersectObjects(vrInteractiveMeshes, false);
        if (hits.length > 0) {
          const hit = hits[0];
          item.reticle.visible = true;
          item.reticle.position.copy(hit.point);
          item.reticle.lookAt(camera.position);
          if (vrConsoleController && hit.object === vrConsoleController.panelMesh && hit.uv) {
            const res = vrConsoleController.hitTestUv(hit.uv);
            if (res && res.type === 'button') nextHovered = res.id;
          }
        } else {
          item.reticle.visible = false;
        }
      }

      if (nextHovered !== hoveredVrButtonId || nowMs - lastVrHudRedraw > 250) {
        hoveredVrButtonId = nextHovered;
        lastVrHudRedraw = nowMs;
        redrawVrConsole();
      }
    }

    if (poolReady && !isInXR) {
      theaterPool.updateFrustumCulling(camera);
    }

    renderer.render(scene, camera);
  });

  // Diagnostic & Control API
  window.CalmChessTheaterXR = {
    play: playVideo,
    pause: () => { video.pause(); syncPlayUi(); },
    togglePlayPause,
    setSeat,
    set2DMode: apply2DMode,
    cycleHouseLights,
    toggleCurtains,
    recenterView,
    setControlsOpen,
    toggleControlsDrawer,
    setTopMenuOpen,
    toggleTopMenu,
    getMovies: () => movieCatalog.map((m) => ({ ...m })),
    refreshMovies: () => refreshMovieCatalog({ silent: false, applyUrlParam: false }),
    selectMovie: (idOrQuery, opts) => selectMovie(idOrQuery, opts),
    nextMovie: () => switchMovieRelative(1),
    prevMovie: () => switchMovieRelative(-1),
    getPool: () => theaterPool,
    getPoolStats: () => theaterPool.getStats(),
    getQualityProfile: () => ({
      ...qualityProfile,
      preference: qualityPreference,
      effectiveDpr: currentDpr,
      adaptiveScaleCount,
      detectedGpuRenderer
    }),
    getRenderStats: () => ({
      qualityTier: qualityProfile.tier,
      materialMode: qualityProfile.materialMode,
      effectiveDpr: currentDpr,
      adaptiveScaleCount,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      poolReady
    }),
    getState: () => ({
      currentMovie: { ...currentMovie },
      movieCount: movieCatalog.length,
      controlsOpen: isControlsOpen,
      topMenuOpen: isTopMenuOpen,
      currentSeatKey,
      qualityTier: qualityProfile.tier,
      effectiveDpr: currentDpr,
      lightMode: LIGHT_MODES[currentLightModeIdx],
      curtainsOpenTarget,
      is2DMode,
      isInXR,
      xrModeType,
      poolReady,
      usingLiveVideoTex: screenController ? screenController.isUsingLiveVideoTexture() : false,
      paused: video.paused,
      currentTime: video.currentTime,
      duration: video.duration,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
      readyState: video.readyState
    })
  };
})();
