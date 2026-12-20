---
name: threejs
description: Enforces a modular, token-efficient 4-mode WebXR Three.js ES module architecture inside any directory containing "three_js" in its path under C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend. Automatically scaffolds 4-mode input (Desktop, Mobile, VR with thumbstick locomotion/snap-turn, AR), DeviceHUD capability detection, per-device level directories (levels/desktop, levels/mobile, levels/vr, levels/arcore), SpatialAudioPool 3D sound emitters, separate graphics/character object pools parked at y=-10000 with FOV frustum culling, cached GLB/Draco AssetLoader with pooled AnimationMixer support, start_webxr_test.ps1 Chrome launcher, .geminiignore context protection, clean module wiring on create/edit/delete, and automatic git commit + force-push for frontend and backend repos upon task completion.
---

# Modular 4-Mode WebXR & Object-Pooled Three.js Skill

## Target Scope
Apply these rules whenever creating, initializing, editing, refactoring, or deleting files inside any directory containing `three_js` in its name under:
`C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend\`

## 1. Directory & File Architecture
Maintain a strict, zero-build-step ES module layout so projects deploy directly to static web hosting without bundlers:

- `C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend\start_webxr_test.ps1` — Reusable PowerShell local server & Chrome WebXR emulator DevTools launcher
- `<project_three_js>/`
  - `.geminiignore` — Excludes binary 3D/audio/image assets from AI context scanning without blocking `git push`
  - `index.html` — Smart boilerplate shell: mobile safe-area viewport, `modulepreload`, `#hud-status` overlay, WebGL fallback guard, and `<script type="importmap">`
  - `main.js` — Scene, Camera, Renderer (`alpha: true`), `DeviceHUD`, `SpatialAudioPool`, frustum update, and `setAnimationLoop` ONLY
  - `levels/` — Separate per-device level configurations so each device type can be tuned independently without touching shared systems:
    - `desktop/level1.js`, `level2.js`, ...
    - `mobile/level1.js`, `level2.js`, ...
    - `vr/level1.js`, `level2.js`, ...
    - `arcore/level1.js`, `level2.js`, ...
  - `systems/` — Input modes, level streaming manager, and gameplay controllers (max ~150 lines each)
    - `DesktopInput.js` — WASD + mouse/OrbitControls for desktop browsers
    - `MobileInput.js` — Touch drag / tap controls for phones & tablets
    - `VRInput.js` — WebXR VR controllers, pointer rays, left-stick smooth locomotion, and right-stick snap-turn
    - `ARPlacement.js` — WebXR AR hit-test reticle & passthrough handling
    - `LevelManager.js` — Dynamically imports `levels/<deviceMode>/level<N>.js`, swaps level configs when switching between Desktop/Mobile/VR/ARCore, and streams pooled objects by radius
  - `pools/` — Dedicated object pools (parked at `y = -10000` when inactive)
    - `BasePool.js` — Shared pre-allocation, `y = -10000` parking, and FOV frustum culling
    - `GraphicsPool.js` — Pre-allocated static/environment/prop meshes & projectiles
    - `CharacterPool.js` — Pre-allocated NPC/enemy/character entities
  - `entities/` — Individual entity behaviors (only updated when active in pool)
  - `utils/` — `AssetLoader.js`, `DeviceHUD.js`, and `SpatialAudioPool.js`
  - `assets/` — Binary media (`.glb`, `.fbx`, textures, audio) — NEVER read into context

## 2. Token-Efficiency & Context Rules
* **Target Single Files:** Read and edit only the specific module or device level file requested (e.g., `levels/vr/level2.js`) plus `main.js` (only when wiring changes). Never scan `assets/` or unrelated modules.
* **Line Budget:** Keep every `.js` file under **150–200 lines**. Split large systems into focused submodules.
* **Optional LOD:** Do NOT generate `THREE.LOD` boilerplate by default. Only add mobile/desktop LOD levels when explicitly requested in the user's prompt.
* **Prefer External Models Over Procedural Geometry:** Load `.glb`/`.gltf` meshes via `utils/AssetLoader.js` instead of writing verbose procedural `BufferGeometry` code unless explicitly requested.
* **No Allocations in Render Loop:** Never instantiate `new THREE.Vector3()`, `new THREE.Quaternion()`, `new THREE.Frustum()`, `new THREE.Matrix4()`, or new meshes/sounds inside `update()` or `setAnimationLoop()`. Reuse pre-allocated scratch variables and pooled emitters.
* **File Naming Convention:** Name all new entity/procedural scripts, 3D models, and assets using lowercase `snake_case` (words separated by underscores, no capitals) with optional device tags (`_mobile_`, `_vr_`, `_desktop_`, `_ar_core`) and a version suffix (`_0`, `_1`, etc.) appended immediately before the extension (e.g., `plasma_turret_0.js`, `plasma_turret_vr_0.glb`). For video files, use spaces between title words before the device tag and version suffix (e.g., `neon catcher_vr_0.mp4`).

## 3. Object Pool, Level Streaming & FOV Recycling Contract (`pools/*.js`, `levels/**/*.js`)
All pooled items in `GraphicsPool.js` and `CharacterPool.js` MUST obey these rules:
1. **Parked State (`y = -10000`):** Inactive items remain in the scene graph at `position.set(0, -10000, 0)` with `visible = false`, `userData.active = false`, `userData.physicsEnabled = false`, and `userData.movementEnabled = false`. Never call `scene.add()` or `scene.remove()` during active gameplay.
2. **Pull (`acquire(position, quaternion, config)`):** Moves the item from `y = -10000` to the spawn transform, sets `visible = true`, `userData.active = true`, enables `physicsEnabled` and `movementEnabled` flags as configured, sets a brief `spawnGraceTimer` (e.g., `0.5s`), and resets health/state via `onSpawn(config)`.
3. **Return (`release(item)`):** Runs `onDespawn()`, resets velocity/physics, sets `userData.active = false`, `userData.physicsEnabled = false`, `userData.movementEnabled = false`, `visible = false`, and moves it back to `position.set(0, -10000, 0)`.
4. **Auto-Recycle Conditions:** Inside the pool's `update(deltaTime, elapsedTime, frustum, cameraPos)`, only update items where `userData.active === true`. Automatically call `release(item)` if:
   * `item.userData.destroyed === true`, OR
   * After `spawnGraceTimer <= 0`, the item exceeds `maxCullDistance` OR (when `config.cullOnFovExit === true`, such as projectiles/transient spawns) exits the camera's Field of Vision (`!frustum.intersectsBox(boundingBox)`). Keep `cullOnFovExit: false` on persistent level props and characters so turning the camera does not erase them.
5. **Skeletal Animations (`THREE.AnimationMixer`):** When loading rigged `.glb` characters with `AssetLoader.loadModel(url, true)`, attach a `THREE.AnimationMixer` per pooled instance, store clips in `userData.actions`, call `mixer.update(deltaTime)` strictly inside `updateMovement(deltaTime)` (never while parked at `y = -10000`), and crossfade/reset actions in `onSpawn()`.
6. **Pooled 3D Audio (`utils/SpatialAudioPool.js`):** Play all 3D sound effects through `SpatialAudioPool.play(url, position, volume, playbackRate)` using pre-allocated `THREE.PositionalAudio` nodes parked at `y = -10000` when idle.
7. **Per-Device Level Modules & Spatial Streaming (`levels/<mode>/levelN.js` & `systems/LevelManager.js`):** Every level is defined separately inside `levels/desktop/levelN.js`, `levels/mobile/levelN.js`, `levels/vr/levelN.js`, and `levels/arcore/levelN.js` exporting `export const levelData = { id, mode, name, streamRadius, unstreamRadius, tuning, props, characters }`. `LevelManager` dynamically imports the active device mode's level file, switches seamlessly when `DeviceHUD` enters/exits VR or ARCore, streams items within `streamRadius`, and parks non-destroyed items back at `y = -10000` beyond `unstreamRadius`.

## 4. 4-Mode WebXR & DeviceHUD Contract (`utils/DeviceHUD.js` & `systems/*.js`)
* **Renderer Setup:** Initialize `WebGLRenderer({ antialias: true, alpha: true })` with `renderer.xr.enabled = true`. Omit `scene.background` (or set `scene.background = null` during AR sessions) so passthrough AR works seamlessly.
* **Capability Detection & Display (`utils/DeviceHUD.js`):** Probe **Desktop**, **Mobile Touch**, **VR** (`immersive-vr`), and **AR / ARCore** (`immersive-ar`). Render a non-overlapping bottom-centered flex HUD bar showing all supported modes, and listen to `renderer.xr` `sessionstart` and `sessionend` events (tracking the active session mode explicitly rather than relying on non-standard `session.mode`) and invoke `onModeChange(mode)` whenever the user enters or exits VR/AR so `LevelManager.setDeviceMode(mode)` loads that device's tailored level file.
* **VR Thumbstick Locomotion (`systems/VRInput.js`):** Map left thumbstick (`axes[2]`, `axes[3]`) to headset-forward smooth locomotion on `playerRig` and right thumbstick (`axes[2]`) to 30-degree snap-turning with cooldown.

## 5. Lifecycle Synchronization Rules (Initialize, Create, Edit, Delete)

### When INITIALIZING a new `<project_three_js>` folder:
If `index.html` or `main.js` do not exist yet in the target directory:
1. **Ensure `start_webxr_test.ps1` Exists:** Check if `C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend\start_webxr_test.ps1` exists. If missing, generate the PowerShell launcher script that lists `*_three_js` folders, opens Google Chrome (`chrome.exe`) with `--auto-open-devtools-for-tabs` for WebXR emulation, and runs `python -m http.server 8080`.
2. **Create `.geminiignore`:** Ensure `.geminiignore` exists (do NOT modify `.gitignore`) ignoring `**/assets/**`, `**/*.glb`, `**/*.gltf`, `**/*.fbx`, `**/*.bin`, `**/*.mp3`, `**/*.wav`, `**/*.png`, `**/*.jpg`, and `node_modules/`.
3. **Create Smart Boilerplate `index.html`:** Include mobile safe-area viewport tags, `overscroll-behavior: none`, `touch-action: none`, `<link rel="modulepreload">` for Three.js, `<div id="hud-status">` level/score banner, `<div id="webgl-fallback">` + `<noscript>` guard, `<script type="importmap">` pointing to `https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js` and `https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/`, and `<script type="module" src="./main.js"></script>`.
4. **Create Per-Device Level Directories:** Create `levels/desktop/`, `levels/mobile/`, `levels/vr/`, and `levels/arcore/` with matching `level1.js`, `level2.js`, etc. files tuned for each device's reach, speed, and viewport.
5. **Create Utils, Pools & Systems:** Create `utils/AssetLoader.js`, `utils/DeviceHUD.js`, `utils/SpatialAudioPool.js`, `pools/BasePool.js`, `pools/GraphicsPool.js`, `pools/CharacterPool.js`, `systems/DesktopInput.js`, `systems/MobileInput.js`, `systems/VRInput.js`, `systems/ARPlacement.js`, and `systems/LevelManager.js`.
6. **Create `main.js`:** Wire all modules cleanly inside `renderer.setAnimationLoop(...)`.

### When CREATING, EDITING, or DELETING a module or level:
* Keep exports and method signatures synchronized across `main.js` and `LevelManager.js`.
* When adding a new level number `N`, create `levelN.js` in all four device folders (`desktop`, `mobile`, `vr`, `arcore`) and update `totalLevels` in `main.js`.
* When deleting/renaming any file, remove all stale imports and references across the project.

## 6. WebXR & Hosting Guardrails
* **Relative Paths Only:** Always use relative `./` or `../` paths for ES module imports so projects work identically on `localhost`, GitHub Pages, and static web hosts.
* **WebXR Loop Compatibility:** Always use `renderer.setAnimationLoop(...)` instead of raw `window.requestAnimationFrame(...)`.
* **Keep `index.html` Minimal:** Keep `index.html` strictly limited to boilerplate shell markup/CSS and the import map—never write game logic inside `index.html`.

## 7. Post-Task Git Synchronization (Mandatory)
Every time a prompt/task creating, updating, or deleting files finishes, automatically run Git commit and force-push in **both** repositories below so all files stay synced and compatible with the desktop GitHub client:
1. `C:\Users\lyftu\gemini_3\updated_html_js_0\calmchessgames_frontend`
2. `C:\Users\lyftu\gemini_3\send_with_git_php_0\calmchessgames_backend_php`

For each repository directory:
- Run `git add -A`
- Check `git status --porcelain`; if there are staged changes, run `git commit -m "<concise summary of the update>"`
- Run `git push -f` (using the `-f` flag on every push)






