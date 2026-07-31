import * as THREE from 'three';
import navPointerUrl from './nav-pointer.svg';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe7edf7);

const frustumSize = 16;
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera(
  (-frustumSize * aspect) / 2,
  (frustumSize * aspect) / 2,
  frustumSize / 2,
  -frustumSize / 2,
  0.1,
  100,
);
camera.position.set(0, 15, 0.01);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('app').appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 1));

const mapGroup = new THREE.Group();
scene.add(mapGroup);

const MAP_WIDTH = 18;
const MAP_HEIGHT = 18;
const TILE_GRID = 3;
const TILE_SIZE_PX = 256;
const MAP_ZOOM = 15;
const MAP_CENTER = { lat: 13.0868, lon: 80.2804 };

const START = { lat: 13.0815, lon: 80.2745 };
const DESTINATION = { lat: 13.0908, lon: 80.2862 };
const VIA_CANDIDATES = [
  { name: 'Broadway', lat: 13.0867, lon: 80.2826 },
  { name: 'Muthuswamy Bridge', lat: 13.0809, lon: 80.2813 },
  { name: 'North Fort Road', lat: 13.0865, lon: 80.2866 },
  { name: 'Flower Bazaar', lat: 13.0881, lon: 80.2797 },
];

const hud = document.getElementById('hud');
const sub = document.getElementById('sub');

function project(lat, lon) {
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const x = ((lon + 180) / 360) * 256 * 2 ** MAP_ZOOM;
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * 256 * 2 ** MAP_ZOOM;
  return { x, y };
}

const centerPx = project(MAP_CENTER.lat, MAP_CENTER.lon);
const centerTileX = Math.floor(centerPx.x / TILE_SIZE_PX);
const centerTileY = Math.floor(centerPx.y / TILE_SIZE_PX);
const minTileX = centerTileX - Math.floor(TILE_GRID / 2);
const minTileY = centerTileY - Math.floor(TILE_GRID / 2);
const mapSpanPx = TILE_GRID * TILE_SIZE_PX;

function latLonToWorld(lat, lon, y = 0.08) {
  const pointPx = project(lat, lon);
  const xInMap = pointPx.x - minTileX * TILE_SIZE_PX;
  const yInMap = pointPx.y - minTileY * TILE_SIZE_PX;

  const xNorm = xInMap / mapSpanPx;
  const zNorm = yInMap / mapSpanPx;

  return new THREE.Vector3((xNorm - 0.5) * MAP_WIDTH, y, (zNorm - 0.5) * MAP_HEIGHT);
}

const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');

function addFallbackMap() {
  const fallback = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_WIDTH, MAP_HEIGHT),
    new THREE.MeshBasicMaterial({ color: 0xc8d3df }),
  );
  fallback.rotation.x = -Math.PI / 2;
  mapGroup.add(fallback);
}

let loadedTiles = 0;
let failedTiles = 0;
const totalTiles = TILE_GRID * TILE_GRID;

for (let dx = 0; dx < TILE_GRID; dx += 1) {
  for (let dy = 0; dy < TILE_GRID; dy += 1) {
    const tileX = minTileX + dx;
    const tileY = minTileY + dy;
    const tileUrl = `https://tile.openstreetmap.org/${MAP_ZOOM}/${tileX}/${tileY}.png`;
    textureLoader.load(
      tileUrl,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        const tileSizeWorld = MAP_WIDTH / TILE_GRID;
        const worldX = ((dx + 0.5) / TILE_GRID - 0.5) * MAP_WIDTH;
        const worldZ = ((dy + 0.5) / TILE_GRID - 0.5) * MAP_HEIGHT;

        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(tileSizeWorld, tileSizeWorld),
          new THREE.MeshBasicMaterial({ map: texture }),
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(worldX, 0, worldZ);
        mapGroup.add(tile);

        loadedTiles += 1;
        if (loadedTiles === 1 && hud) {
          hud.textContent = 'MAP READY | SCANNING ROUTES';
        }
      },
      undefined,
      () => {
        failedTiles += 1;
        if (failedTiles === totalTiles) {
          addFallbackMap();
          if (hud) {
            hud.textContent = 'FALLBACK MAP | SCANNING ROUTES';
          }
        }
      },
    );
  }
}

function createPin(color) {
  const pin = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.26, 10),
    new THREE.MeshBasicMaterial({ color: 0x2a2e35 }),
  );
  stem.position.y = 0.13;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 18, 18),
    new THREE.MeshBasicMaterial({ color }),
  );
  head.position.y = 0.3;

  pin.add(stem);
  pin.add(head);
  return pin;
}

const startPin = createPin(0x2f86ff);
startPin.position.copy(latLonToWorld(START.lat, START.lon));
mapGroup.add(startPin);

const destinationPin = createPin(0x1cb96f);
destinationPin.position.copy(latLonToWorld(DESTINATION.lat, DESTINATION.lon));
mapGroup.add(destinationPin);

const routeVisualGroup = new THREE.Group();
mapGroup.add(routeVisualGroup);

const selectedRouteLine = new THREE.Line(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: 0x2dd46a, linewidth: 4 }),
);
routeVisualGroup.add(selectedRouteLine);

const allRouteLines = [];
const routeStates = [];
const holograms = [];
const hologramMaterials = [];
const quantumPointers = [];
const quantumPointerMaterials = [];
const ROUTE_TARGET_COUNT = 4;

const mainArrowMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 1,
  side: THREE.DoubleSide,
});

const mainArrow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), mainArrowMaterial);
mainArrow.rotation.x = -Math.PI / 2;
mainArrow.position.copy(latLonToWorld(START.lat, START.lon, 0.1));
mainArrow.visible = false;
mapGroup.add(mainArrow);

let navPointerTexture = null;

textureLoader.load(navPointerUrl, (texture) => {
  texture.colorSpace = THREE.SRGBColorSpace;
  navPointerTexture = texture;
  mainArrowMaterial.map = texture;
  mainArrowMaterial.needsUpdate = true;

  hologramMaterials.forEach((material) => {
    material.map = texture;
    material.needsUpdate = true;
  });

  quantumPointerMaterials.forEach((material) => {
    material.map = texture;
    material.needsUpdate = true;
  });
});

function createHologram() {
  const material = new THREE.MeshBasicMaterial({
    color: 0x9feeff,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  if (navPointerTexture) {
    material.map = navPointerTexture;
  }
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), material);
  icon.rotation.x = -Math.PI / 2;
  icon.position.copy(latLonToWorld(START.lat, START.lon, 0.14));
  mapGroup.add(icon);
  hologramMaterials.push(material);
  return icon;
}

function createQuantumPointer(routeColor) {
  const material = new THREE.MeshBasicMaterial({
    color: routeColor,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  if (navPointerTexture) {
    material.map = navPointerTexture;
  }
  const pointer = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58), material);
  pointer.rotation.x = -Math.PI / 2;
  pointer.position.copy(latLonToWorld(START.lat, START.lon, 0.135));
  mapGroup.add(pointer);
  quantumPointerMaterials.push(material);
  return pointer;
}

async function fetchRouteAlternative(alternatives = false) {
  const routeUrl = `https://router.project-osrm.org/route/v1/driving/${START.lon},${START.lat};${DESTINATION.lon},${DESTINATION.lat}?overview=full&geometries=geojson&alternatives=${alternatives ? 'true' : 'false'}`;
  const response = await fetch(routeUrl);
  if (!response.ok) {
    throw new Error(`OSRM status ${response.status}`);
  }
  const payload = await response.json();
  const routes = payload?.routes;
  if (!Array.isArray(routes) || routes.length === 0) {
    throw new Error('No routes returned by OSRM');
  }
  return routes;
}

async function fetchRouteThroughPoints(vias = []) {
  const points = [
    `${START.lon},${START.lat}`,
    ...vias.map((via) => `${via.lon},${via.lat}`),
    `${DESTINATION.lon},${DESTINATION.lat}`,
  ].join(';');

  const routeUrl = `https://router.project-osrm.org/route/v1/driving/${points}?overview=full&geometries=geojson&alternatives=false`;
  const response = await fetch(routeUrl);
  if (!response.ok) {
    throw new Error(`OSRM status ${response.status}`);
  }
  const payload = await response.json();
  const route = payload?.routes?.[0];
  if (!route) {
    throw new Error('No route returned for via-path query');
  }
  return route;
}

async function loadRoutes() {
  let osrmRoutes = [];

  const routePlans = [
    { label: 'Direct', vias: [] },
    { label: 'Via Broadway', vias: [VIA_CANDIDATES[0]] },
    { label: 'Via Muthuswamy', vias: [VIA_CANDIDATES[1]] },
    { label: 'Via Fort-Bazaar', vias: [VIA_CANDIDATES[2], VIA_CANDIDATES[3]] },
  ];

  const settled = await Promise.allSettled(
    routePlans.map((plan) => fetchRouteThroughPoints(plan.vias)),
  );

  osrmRoutes = settled
    .filter((item) => item.status === 'fulfilled')
    .map((item) => item.value);

  // Fallback to provider alternatives if most forced-via paths fail.
  if (osrmRoutes.length < 2) {
    try {
      osrmRoutes = await fetchRouteAlternative(true);
    } catch {
      osrmRoutes = await fetchRouteAlternative(false);
    }
  }

  const capped = osrmRoutes.slice(0, ROUTE_TARGET_COUNT);
  const routeColors = [0x58b7ff, 0xb07cff, 0xf7a55a, 0x66d9cc];

  function createOffsetVariant(points, magnitude, frequency, phase = 0) {
    if (points.length < 3) {
      return points;
    }

    const variant = points.map((point, idx) => {
      if (idx === 0 || idx === points.length - 1) {
        return point.clone();
      }

      const prev = points[idx - 1];
      const next = points[idx + 1];
      const tangent = new THREE.Vector2(next.x - prev.x, next.z - prev.z).normalize();
      const normal = new THREE.Vector2(-tangent.y, tangent.x);
      const t = idx / (points.length - 1);
      const wobble = Math.sin(t * Math.PI * frequency + phase) * magnitude;

      return new THREE.Vector3(point.x + normal.x * wobble, point.y, point.z + normal.y * wobble);
    });

    return variant;
  }

  capped.forEach((route, index) => {
    const coords = route.geometry?.coordinates || [];
    if (!Array.isArray(coords) || coords.length < 2) {
      return;
    }

    const points = coords.map(([lon, lat]) => latLonToWorld(lat, lon, 0.085));
    const curve = new THREE.CatmullRomCurve3(points);

    routeStates.push({
      curve,
      points,
      duration: route.duration || 0,
      distance: route.distance || 0,
      score: route.distance * 0.6 + route.duration * 0.4,
      progress: Math.random() * 0.4,
    });

    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(280)),
      new THREE.LineBasicMaterial({ color: routeColors[index % routeColors.length], transparent: true, opacity: 0.6 }),
    );
    routeVisualGroup.add(line);
    allRouteLines.push(line);

    const holo = createHologram();
    holograms.push(holo);

    const probePointer = createQuantumPointer(routeColors[index % routeColors.length]);
    quantumPointers.push(probePointer);
  });

  // If OSRM returns fewer than 4 routes, generate additional variants around the best available route.
  if (routeStates.length > 0 && routeStates.length < ROUTE_TARGET_COUNT) {
    const seed = routeStates[0];
    const variantsNeeded = ROUTE_TARGET_COUNT - routeStates.length;

    for (let i = 0; i < variantsNeeded; i += 1) {
      const variantPoints = createOffsetVariant(
        seed.points,
        0.18 + i * 0.07,
        1.5 + i * 0.45,
        i * 0.9,
      );
      const curve = new THREE.CatmullRomCurve3(variantPoints);

      routeStates.push({
        curve,
        points: variantPoints,
        duration: seed.duration * (1.05 + i * 0.04),
        distance: seed.distance * (1.03 + i * 0.03),
        score: seed.score * (1.08 + i * 0.06),
        progress: Math.random() * 0.4,
      });

      const routeIndex = routeStates.length - 1;
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(280)),
        new THREE.LineBasicMaterial({
          color: routeColors[routeIndex % routeColors.length],
          transparent: true,
          opacity: 0.56,
        }),
      );
      routeVisualGroup.add(line);
      allRouteLines.push(line);

      const holo = createHologram();
      holograms.push(holo);

      const probePointer = createQuantumPointer(routeColors[routeIndex % routeColors.length]);
      quantumPointers.push(probePointer);
    }
  }

  if (routeStates.length === 0) {
    const direct = [latLonToWorld(START.lat, START.lon, 0.085), latLonToWorld(DESTINATION.lat, DESTINATION.lon, 0.085)];
    const curve = new THREE.CatmullRomCurve3(direct);
    routeStates.push({
      curve,
      points: direct,
      duration: 1,
      distance: 1,
      score: 1,
      progress: 0,
    });
    for (let i = 0; i < ROUTE_TARGET_COUNT; i += 1) {
      const variant = i === 0
        ? direct
        : createOffsetVariant(direct, 0.2 + i * 0.08, 1.3 + i * 0.35, i * 0.7);
      const vCurve = new THREE.CatmullRomCurve3(variant);
      routeStates.push({
        curve: vCurve,
        points: variant,
        duration: 1 + i * 0.08,
        distance: 1 + i * 0.06,
        score: 1 + i * 0.2,
        progress: Math.random() * 0.3,
      });

      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(vCurve.getPoints(120)),
        new THREE.LineBasicMaterial({
          color: routeColors[i % routeColors.length],
          transparent: true,
          opacity: 0.6,
        }),
      );
      allRouteLines.push(line);
      routeVisualGroup.add(line);
      holograms.push(createHologram());
      quantumPointers.push(createQuantumPointer(routeColors[i % routeColors.length]));
    }
  }
}

const simState = {
  phase: 'scanning',
  selectedIndex: 0,
  selectedProgress: 0,
  selectedSpeed: 0.05,
  scanTime: 0,
  arrivalPause: 0,
};

const CLASSICAL_ROUTE_INDEX = 0;

function chooseBestRoute() {
  const classicalIndex = Math.min(CLASSICAL_ROUTE_INDEX, routeStates.length - 1);
  simState.selectedIndex = Math.max(0, classicalIndex);

  routeStates.forEach((route, index) => {
    const opacity = index === simState.selectedIndex ? 0.96 : 0.44;
    allRouteLines[index].material.opacity = opacity;
    allRouteLines[index].material.color.set(index === simState.selectedIndex ? 0x32e875 : allRouteLines[index].material.color);
  });

  const selectedCurve = routeStates[simState.selectedIndex].curve;
  selectedRouteLine.geometry.dispose();
  selectedRouteLine.geometry = new THREE.BufferGeometry().setFromPoints(selectedCurve.getPoints(300));

  mainArrow.visible = true;
  mainArrow.position.copy(selectedCurve.getPointAt(0));
  mainArrow.position.y = 0.1;

  if (hud) {
    hud.textContent = 'OPTIMIZED ROUTE LOCKED | GREEN PATH ACTIVE';
  }
  if (sub) {
    sub.textContent = 'Quantum pointer is now following the optimized route path.';
  }
}

const clock = new THREE.Clock();
const ARROW_HEADING_OFFSET = Math.PI;
const ARRIVAL_PAUSE_SECONDS = 1.6;

function restartSimulationLoop() {
  simState.phase = 'scanning';
  simState.scanTime = 0;
  simState.selectedProgress = 0;
  simState.arrivalPause = 0;

  routeStates.forEach((route, i) => {
    route.progress = (0.08 * i) % 1;
    if (allRouteLines[i]) {
      allRouteLines[i].material.opacity = 0.6;
    }
  });

  holograms.forEach((holo, i) => {
    holo.material.opacity = 0.34;
    holo.material.color.set(0x9feeff);
    holo.scale.set(1, 1, 1);

    const route = routeStates[i];
    if (route) {
      const p = route.curve.getPointAt(route.progress);
      holo.position.set(p.x, 0.14, p.z);
    }
  });

  quantumPointers.forEach((probe) => {
    probe.material.opacity = 0.62;
  });

  if (hud) {
    hud.textContent = 'SCANNING ROUTES';
  }
  if (sub) {
    sub.textContent = 'Hologram probes are evaluating all candidate paths...';
  }
}

function animate() {
  const dt = clock.getDelta();
  const t = clock.elapsedTime;

  if (routeStates.length === 0) {
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
    return;
  }

  if (simState.phase === 'scanning') {
    simState.scanTime += dt;

    routeStates.forEach((route, i) => {
      route.progress = (route.progress + dt * 0.14 * (1 + i * 0.1)) % 1;
      const p = route.curve.getPointAt(route.progress);
      holograms[i].position.set(p.x, 0.14, p.z);

      const tangent = route.curve.getTangentAt(Math.min(1, route.progress + 0.0001));
      holograms[i].rotation.z = Math.atan2(tangent.x, tangent.z) + ARROW_HEADING_OFFSET;

      const probe = quantumPointers[i];
      if (probe) {
        probe.position.set(p.x, 0.135, p.z);
        probe.rotation.z = holograms[i].rotation.z;
      }

      const pulse = 0.48 + Math.sin(t * 3.5 + i) * 0.1;
      holograms[i].material.opacity = Math.max(0.18, pulse);
    });

    if (simState.scanTime > 4.8) {
      simState.phase = 'navigate';
      chooseBestRoute();
      holograms.forEach((holo, idx) => {
        if (idx === simState.selectedIndex) {
          holo.material.opacity = 0.9;
          holo.material.color.set(0x56ffb0);
          holo.scale.set(0.8, 0.8, 0.8);
        } else {
          holo.material.opacity = 0.08;
        }
      });

      quantumPointers.forEach((probe, idx) => {
        probe.material.opacity = idx === simState.selectedIndex ? 0.78 : 0.5;
      });
    }
  } else if (simState.phase === 'navigate') {
    routeStates.forEach((route, i) => {
      route.progress = (route.progress + dt * 0.1 * (1 + i * 0.08)) % 1;
      const p = route.curve.getPointAt(route.progress);
      const tangent = route.curve.getTangentAt(Math.min(1, route.progress + 0.0001));
      const probe = quantumPointers[i];
      if (probe) {
        probe.position.set(p.x, 0.135, p.z);
        probe.rotation.z = Math.atan2(tangent.x, tangent.z) + ARROW_HEADING_OFFSET;
      }
    });

    const selectedRoute = routeStates[simState.selectedIndex];
    simState.selectedProgress = Math.min(1, simState.selectedProgress + simState.selectedSpeed * dt);

    const current = selectedRoute.curve.getPointAt(simState.selectedProgress);
    const tangent = selectedRoute.curve.getTangentAt(Math.min(1, simState.selectedProgress + 0.0001));

    mainArrow.position.set(current.x, 0.1, current.z);
    mainArrow.rotation.z = Math.atan2(tangent.x, tangent.z) + ARROW_HEADING_OFFSET;

    const selectedHolo = holograms[simState.selectedIndex];
    if (selectedHolo) {
      selectedHolo.position.set(current.x, 0.145, current.z);
      selectedHolo.rotation.z = mainArrow.rotation.z;
      selectedHolo.material.opacity = 0.76 + Math.abs(Math.sin(t * 5.2)) * 0.16;
    }

    if (simState.selectedProgress >= 1) {
      simState.phase = 'arrivalPause';
      simState.arrivalPause = ARRIVAL_PAUSE_SECONDS;
      if (hud) {
        hud.textContent = 'ARRIVED | DESTINATION REACHED';
      }
      if (sub) {
        sub.textContent = 'Restarting simulation...';
      }
    }
  } else if (simState.phase === 'arrivalPause') {
    simState.arrivalPause = Math.max(0, simState.arrivalPause - dt);
    if (simState.arrivalPause <= 0) {
      restartSimulationLoop();
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function onResize() {
  const nextAspect = window.innerWidth / window.innerHeight;
  camera.left = (-frustumSize * nextAspect) / 2;
  camera.right = (frustumSize * nextAspect) / 2;
  camera.top = frustumSize / 2;
  camera.bottom = -frustumSize / 2;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('resize', onResize);

loadRoutes()
  .then(() => {
    if (hud) {
      hud.textContent = 'SCANNING ROUTES';
    }
    if (sub) {
      sub.textContent = 'Hologram probes are evaluating all candidate paths...';
    }
    animate();
  })
  .catch((error) => {
    console.error(error);
    if (hud) {
      hud.textContent = 'ERROR | COULD NOT LOAD ROUTES';
    }
    if (sub) {
      sub.textContent = 'Please check network and reload.';
    }
    animate();
  });
