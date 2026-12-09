(function (global) {
  "use strict";

  const API_BASE = 'https://api.calmchessgames.com';
  let showSegmentIdsOnRing = false;
  let centerLogoUrl = 'chess.html';

  // Non-persistent Segment IDs for Admin Reference:
  // Detects show_segment_ids parameter in URL or temp storage keys, enables IDs for the current view,
  // then immediately purges storage and removes query param via history.replaceState so that
  // any page reload (refresh) immediately causes the segment IDs to disappear.
  function checkOneTimeSegmentIds() {
      let shouldShow = false;
      try {
          const urlParams = new URLSearchParams(window.location.search);
          if (urlParams.get('show_segment_ids') === '1' || urlParams.get('show_segment_ids') === 'true') {
              shouldShow = true;
          }
      } catch (e) {}

      try {
          if (sessionStorage.getItem('calmchess_temp_show_segment_ids') === '1' ||
              localStorage.getItem('calmchess_temp_show_segment_ids') === '1') {
              shouldShow = true;
          }
      } catch (e) {}

      if (shouldShow) {
          showSegmentIdsOnRing = true;

          // Immediately clear storage so IDs are strictly non-persistent
          try {
              sessionStorage.removeItem('calmchess_temp_show_segment_ids');
              localStorage.removeItem('calmchess_temp_show_segment_ids');
          } catch (e) {}

          // Remove query param from browser address bar without page reload
          try {
              const url = new URL(window.location.href);
              if (url.searchParams.has('show_segment_ids')) {
                  url.searchParams.delete('show_segment_ids');
                  const newSearch = url.searchParams.toString();
                  const cleanUrl = url.pathname + (newSearch ? '?' + newSearch : '') + url.hash;
                  window.history.replaceState({}, document.title, cleanUrl);
              }
          } catch (e) {}
      }
  }

  checkOneTimeSegmentIds();

  // Ensure HTTPS transport encryption immediately
  if (typeof CryptoTransport !== 'undefined' && CryptoTransport.ensureHttps) {
      CryptoTransport.ensureHttps();
  }

  const SEGMENTS_CACHE_KEY = 'calmchess_segments_v2';
  const CENTER_LOGO_CACHE_KEY = 'calmchess_center_logo_url_v2';

  // Purge legacy stale localStorage cache keys from older builds
  try {
      localStorage.removeItem('calmchess_segments');
      localStorage.removeItem('calmchess_center_logo_url');
  } catch (e) {}

  let currentSegments = [
      { ring_type: 'inner', segment_index: 0, title: 'Theater', url: 'theater.html', description: 'WebXR Theater', is_active: 1 },
      { ring_type: 'inner', segment_index: 1, title: '', url: '', description: '', is_active: 1 },
      { ring_type: 'inner', segment_index: 2, title: '', url: '', description: '', is_active: 1 },
      { ring_type: 'inner', segment_index: 3, title: 'Store Clerk', url: 'store_clerk/addy4.html', description: 'Addy Works At Walmart As A Store Clerk', is_active: 1 },
      { ring_type: 'outer', segment_index: 0, title: 'WormHole XR', url: 'wormhole0/wormhole0.html', description: 'XR Sci-fi Game', is_active: 1 },
      { ring_type: 'outer', segment_index: 1, title: 'Night Shift', url: 'work/work_tonight.html', description: "Addyson's Job At Target", is_active: 1 },
      { ring_type: 'outer', segment_index: 2, title: 'About Us', url: '#about', description: 'Company history and mission', is_active: 1 },
      { ring_type: 'outer', segment_index: 3, title: 'Contact', url: 'contact.html', description: 'Get in touch with support', is_active: 1 },
      { ring_type: 'outer', segment_index: 4, title: 'Clickers', url: 'clicker_game/clicker_game.html', description: "Addyson's Clicker Game", is_active: 1 },
      { ring_type: 'outer', segment_index: 5, title: 'Chess', url: 'chess.html', description: 'Chess Against StockFish With Gemini AI Couching.', is_active: 1 }
  ];

  async function fetchJsonWithTimeout(url, timeoutMs = 6000) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
          const response = await fetch(url, {
              method: 'GET',
              cache: 'no-store',
              headers: { 'Accept': 'application/json' },
              signal: controller.signal
          });
          if (!response.ok) return null;
          return await response.json();
      } finally {
          clearTimeout(timeoutId);
      }
  }

  async function fetchSegments() {
      let loadedFromApi = false;
      const cacheBust = `t=${Date.now()}`;

      try {
          const candidateUrls = [
              `${API_BASE}/get_segments.php?${cacheBust}`
          ];
          const host = (window.location.hostname || '').toLowerCase();
          if (host && host !== 'calmchessgames.com' && host !== 'www.calmchessgames.com' && window.location.protocol !== 'file:') {
              candidateUrls.push(`./get_segments.php?${cacheBust}`);
              candidateUrls.push(`/get_segments.php?${cacheBust}`);
          }
          const uniqueUrls = [...new Set(candidateUrls)];

          let data = null;
          for (const url of uniqueUrls) {
              try {
                  const candidateData = await fetchJsonWithTimeout(url, 6000);
                  if (candidateData && candidateData.success) {
                      data = candidateData;
                      break;
                  }
              } catch (e) {}
          }

          if (data && data.success) {
              if (data.center_logo_url !== undefined && data.center_logo_url !== null && data.center_logo_url !== '') {
                  centerLogoUrl = data.center_logo_url;
                  try { localStorage.setItem(CENTER_LOGO_CACHE_KEY, centerLogoUrl); } catch (e) {}
              } else if (data.data && data.data.center_logo_url !== undefined && data.data.center_logo_url !== '') {
                  centerLogoUrl = data.data.center_logo_url;
                  try { localStorage.setItem(CENTER_LOGO_CACHE_KEY, centerLogoUrl); } catch (e) {}
              }

              const apiSegments = data.segments || (data.data && data.data.segments);
              if (Array.isArray(apiSegments) && apiSegments.length > 0) {
                  const centerSeg = apiSegments.find(s => s.ring_type === 'center');
                  if (centerSeg && centerSeg.url) {
                      centerLogoUrl = centerSeg.url;
                      try { localStorage.setItem(CENTER_LOGO_CACHE_KEY, centerLogoUrl); } catch (e) {}
                  }

                  const ringItems = apiSegments.filter(s => s.ring_type === 'inner' || s.ring_type === 'outer');
                  if (ringItems.length > 0) {
                      currentSegments = ringItems.map(apiSeg => ({
                          ring_type: apiSeg.ring_type,
                          segment_index: parseInt(apiSeg.segment_index, 10),
                          title: apiSeg.title !== undefined && apiSeg.title !== null ? String(apiSeg.title) : '',
                          url: apiSeg.url !== undefined && apiSeg.url !== null ? String(apiSeg.url) : '',
                          description: apiSeg.description !== undefined && apiSeg.description !== null ? String(apiSeg.description) : '',
                          is_active: apiSeg.is_active !== undefined ? parseInt(apiSeg.is_active, 10) : 1
                      }));
                      try { localStorage.setItem(SEGMENTS_CACHE_KEY, JSON.stringify(currentSegments)); } catch (e) {}
                      loadedFromApi = true;
                  }
              }
          }
      } catch (err) {
          console.warn('Error fetching live segments from API:', err);
      }

      // Only fall back to cached segments if the live backend API could not be reached
      if (!loadedFromApi) {
          try {
              const cachedSegments = localStorage.getItem(SEGMENTS_CACHE_KEY);
              if (cachedSegments) {
                  const parsed = JSON.parse(cachedSegments);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                      currentSegments = parsed.filter(s => s.ring_type === 'inner' || s.ring_type === 'outer');
                  }
              }
              const cachedLogoUrl = localStorage.getItem(CENTER_LOGO_CACHE_KEY);
              if (cachedLogoUrl !== null && cachedLogoUrl !== '') {
                  centerLogoUrl = cachedLogoUrl;
              }
          } catch (e) {
              console.warn('Error reading cached segments:', e);
          }
      }

      renderRings();
      renderGamesGrid();
  }

  function describeArc(x, y, innerRadius, outerRadius, startAngle, endAngle) {
      const startOuter = polarToCartesian(x, y, outerRadius, endAngle);
      const endOuter = polarToCartesian(x, y, outerRadius, startAngle);
      const startInner = polarToCartesian(x, y, innerRadius, endAngle);
      const endInner = polarToCartesian(x, y, innerRadius, startAngle);
      const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
      return [
          "M", startOuter.x, startOuter.y,
          "A", outerRadius, outerRadius, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
          "L", endInner.x, endInner.y,
          "A", innerRadius, innerRadius, 0, largeArcFlag, 1, startInner.x, startInner.y,
          "Z"
      ].join(" ");
  }

  function polarToCartesian(centerX, centerY, radius, angleInDegrees) {
      const angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
      return {
          x: centerX + (radius * Math.cos(angleInRadians)),
          y: centerY + (radius * Math.sin(angleInRadians))
      };
  }

  function describeTextPath(cx, cy, radius, startAngle, endAngle, sweepClockwise) {
      const pStart = polarToCartesian(cx, cy, radius, sweepClockwise ? startAngle : endAngle);
      const pEnd = polarToCartesian(cx, cy, radius, sweepClockwise ? endAngle : startAngle);
      const largeArcFlag = Math.abs(endAngle - startAngle) <= 180 ? "0" : "1";
      const sweepFlag = sweepClockwise ? "1" : "0";
      return `M ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 ${largeArcFlag} ${sweepFlag} ${pEnd.x} ${pEnd.y}`;
  }

  let laserAudioCtx = null;
  function playSciFiLaser() {
      try {
          const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtxClass) return;
          if (!laserAudioCtx) laserAudioCtx = new AudioCtxClass();
          if (laserAudioCtx.state === 'suspended') laserAudioCtx.resume();

          const now = laserAudioCtx.currentTime;
          const oscPrimary = laserAudioCtx.createOscillator();
          oscPrimary.type = 'sawtooth';
          oscPrimary.frequency.setValueAtTime(1550, now);
          oscPrimary.frequency.exponentialRampToValueAtTime(70, now + 0.17);

          const oscSecondary = laserAudioCtx.createOscillator();
          oscSecondary.type = 'sine';
          oscSecondary.frequency.setValueAtTime(900, now);
          oscSecondary.frequency.exponentialRampToValueAtTime(110, now + 0.14);

          const biquadFilter = laserAudioCtx.createBiquadFilter();
          biquadFilter.type = 'bandpass';
          biquadFilter.Q.setValueAtTime(3.8, now);
          biquadFilter.frequency.setValueAtTime(2400, now);
          biquadFilter.frequency.exponentialRampToValueAtTime(240, now + 0.17);

          const gainEnvelope = laserAudioCtx.createGain();
          gainEnvelope.gain.setValueAtTime(0.35, now);
          gainEnvelope.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

          oscPrimary.connect(biquadFilter);
          oscSecondary.connect(biquadFilter);
          biquadFilter.connect(gainEnvelope);
          gainEnvelope.connect(laserAudioCtx.destination);

          oscPrimary.start(now);
          oscSecondary.start(now);
          oscPrimary.stop(now + 0.2);
          oscSecondary.stop(now + 0.2);
      } catch (err) {
          console.warn('Laser sound synthesis error:', err);
      }
  }

  function appendCacheBusterToGameUrl(url) {
      if (!url || typeof url !== 'string') return url;
      const trimmed = url.trim();
      if (!trimmed || trimmed.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(trimmed)) {
          return trimmed;
      }
      if (/wormhole0\/wormhole0\.html/i.test(trimmed)) {
          const sep = trimmed.includes('?') ? '&' : '?';
          return `${trimmed}${sep}_cb=${Date.now()}`;
      }
      return trimmed;
  }

  function handleRingSegmentPress(url) {
      playSciFiLaser();
      if (!url) return;
      if (url.startsWith('#')) {
          window.location.href = url;
      } else {
          const targetUrl = appendCacheBusterToGameUrl(url);
          setTimeout(() => { window.location.href = targetUrl; }, 130);
      }
  }

  function handleCenterLogoRedirect(url) {
      if (!url || typeof url !== 'string') return;
      const targetUrl = appendCacheBusterToGameUrl(url.trim());
      if (!targetUrl) return;

      playSciFiLaser();
      if (targetUrl.startsWith('#')) {
          window.location.href = targetUrl;
      } else {
          setTimeout(() => { window.location.href = targetUrl; }, 130);
      }
  }

  function renderRings() {
      const svg = document.getElementById('ringSvg');
      if (!svg) return;
      svg.innerHTML = '';
      const cx = 250, cy = 250;

      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      svg.appendChild(defs);

      const innerSegments = currentSegments.filter(s => s.ring_type === 'inner');
      const outerSegments = currentSegments.filter(s => s.ring_type === 'outer');

      if (innerSegments.length > 0) {
          const angleStep = 360 / innerSegments.length;
          innerSegments.forEach((seg, i) => {
              const startAngle = i * angleStep;
              const endAngle = (i + 1) * angleStep;
              const midAngle = startAngle + (angleStep / 2);
              const pathData = describeArc(cx, cy, 75, 125, startAngle + 1.5, endAngle - 1.5);

              const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
              path.setAttribute('d', pathData);
              path.setAttribute('fill', '#ffd700');
              path.setAttribute('class', 'ring-segment');
              path.setAttribute('role', 'button');
              path.setAttribute('tabindex', '0');
              path.setAttribute('aria-label', seg.title);
              path.onpointerdown = () => playSciFiLaser();
              path.onclick = (e) => { e.preventDefault(); handleRingSegmentPress(seg.url); };
              path.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleRingSegmentPress(seg.url); } };
              svg.appendChild(path);

              const textRadius = 100;
              const sweepClockwise = !(midAngle > 90 && midAngle < 270);
              const textPathId = `inner-textpath-${i}`;

              const textArc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
              textArc.setAttribute('id', textPathId);
              textArc.setAttribute('d', describeTextPath(cx, cy, textRadius, startAngle + 2, endAngle - 2, sweepClockwise));
              textArc.setAttribute('fill', 'none');
              defs.appendChild(textArc);

              const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
              text.setAttribute('class', 'ring-text');
              text.setAttribute('dominant-baseline', 'central');

              const textPath = document.createElementNS('http://www.w3.org/2000/svg', 'textPath');
              textPath.setAttribute('href', '#' + textPathId);
              textPath.setAttribute('startOffset', '50%');
              textPath.setAttribute('text-anchor', 'middle');
              textPath.textContent = seg.title;

              text.appendChild(textPath);
              svg.appendChild(text);

              if (showSegmentIdsOnRing) {
                  const idPos = polarToCartesian(cx, cy, 115, midAngle);
                  let idText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                  idText.setAttribute('x', idPos.x);
                  idText.setAttribute('y', idPos.y);
                  idText.setAttribute('class', 'ring-id-label');
                  idText.setAttribute('text-anchor', 'middle');
                  idText.setAttribute('dominant-baseline', 'middle');
                  idText.textContent = `inner-${i}`;
                  svg.appendChild(idText);
              }
          });
      }

      if (outerSegments.length > 0) {
          const angleStep = 360 / outerSegments.length;
          outerSegments.forEach((seg, i) => {
              const startAngle = i * angleStep;
              const endAngle = (i + 1) * angleStep;
              const midAngle = startAngle + (angleStep / 2);
              const pathData = describeArc(cx, cy, 135, 215, startAngle + 1.5, endAngle - 1.5);

              const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
              path.setAttribute('d', pathData);
              path.setAttribute('fill', '#ffe066');
              path.setAttribute('class', 'ring-segment');
              path.setAttribute('role', 'button');
              path.setAttribute('tabindex', '0');
              path.setAttribute('aria-label', seg.title);
              path.onpointerdown = () => playSciFiLaser();
              path.onclick = (e) => { e.preventDefault(); handleRingSegmentPress(seg.url); };
              path.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleRingSegmentPress(seg.url); } };
              svg.appendChild(path);

              const textRadius = 175;
              const sweepClockwise = !(midAngle > 100 && midAngle < 250);
              const textPathId = `outer-textpath-${i}`;

              const textArc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
              textArc.setAttribute('id', textPathId);
              textArc.setAttribute('d', describeTextPath(cx, cy, textRadius, startAngle + 2, endAngle - 2, sweepClockwise));
              textArc.setAttribute('fill', 'none');
              defs.appendChild(textArc);

              const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
              text.setAttribute('class', 'ring-text');
              text.setAttribute('dominant-baseline', 'central');

              const textPath = document.createElementNS('http://www.w3.org/2000/svg', 'textPath');
              textPath.setAttribute('href', '#' + textPathId);
              textPath.setAttribute('startOffset', '50%');
              textPath.setAttribute('text-anchor', 'middle');
              textPath.textContent = seg.title;

              text.appendChild(textPath);
              svg.appendChild(text);

              if (showSegmentIdsOnRing) {
                  const idPos = polarToCartesian(cx, cy, 203, midAngle);
                  let idText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                  idText.setAttribute('x', idPos.x);
                  idText.setAttribute('y', idPos.y);
                  idText.setAttribute('class', 'ring-id-label');
                  idText.setAttribute('text-anchor', 'middle');
                  idText.setAttribute('dominant-baseline', 'middle');
                  idText.textContent = `outer-${i}`;
                  svg.appendChild(idText);
              }
          });
      }
  }

  function renderGamesGrid() {
      const grid = document.getElementById('gamesGrid');
      if (!grid) return;
      grid.innerHTML = '';
      currentSegments
          .filter(s => s.ring_type !== 'center' && ((s.title && s.title.trim() !== '') || (s.url && s.url.trim() !== '')))
          .forEach(seg => {
              const card = document.createElement('div');
              card.className = 'game-card';
              card.innerHTML = `
                  <div>
                      <h3>${seg.title}</h3>
                      <p>${seg.description || 'Explore interactive features and games.'}</p>
                  </div>
                  <a href="${appendCacheBusterToGameUrl(seg.url) || '#'}" class="btn" style="display:inline-block; margin-top:15px; text-align:center;">Launch Page</a>
              `;
              grid.appendChild(card);
          });
  }

  function toggleSegmentIds(isChecked) {
      showSegmentIdsOnRing = isChecked;
      renderRings();
  }

  const centerLogo = document.getElementById('centerLogo');

  if (centerLogo) {
      centerLogo.addEventListener('click', (e) => {
          e.stopPropagation();
          if (centerLogoUrl && centerLogoUrl.trim() !== '') {
              handleCenterLogoRedirect(centerLogoUrl);
          }
      });

      centerLogo.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (centerLogoUrl && centerLogoUrl.trim() !== '') {
                  handleCenterLogoRedirect(centerLogoUrl);
              }
          }
      });
  }

  // Header click listener linking to calmchessgames.com
  const siteHeader = document.getElementById('siteHeader') || document.querySelector('header');
  if (siteHeader) {
      siteHeader.addEventListener('click', function (e) {
          if (!e.target.closest('nav') && !e.target.closest('a') && !e.target.closest('button')) {
              window.location.href = 'https://calmchessgames.com';
          }
      });
  }

  // Standalone admin portal redirect fallback if invoked programmatically
  function promptAdminPassword() {
      window.location.href = 'https://api.calmchessgames.com/admin/';
  }

  function openAdminModal() {
      window.location.href = 'https://api.calmchessgames.com/admin/';
  }

  // Explicit Global Scope Binding
  global.handleCenterLogoRedirect = handleCenterLogoRedirect;
  global.handleRingSegmentPress = handleRingSegmentPress;
  global.toggleSegmentIds = toggleSegmentIds;
  global.promptAdminPassword = promptAdminPassword;
  global.openAdminModal = openAdminModal;
  global.renderRings = renderRings;
  global.renderGamesGrid = renderGamesGrid;
  global.fetchSegments = fetchSegments;

  renderRings();
  renderGamesGrid();
  if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', fetchSegments);
  } else {
      fetchSegments();
  }

})(window);