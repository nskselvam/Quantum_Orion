import * as THREE from 'three';
import navPointerUrl from './nav-pointer.svg';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9edf4);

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

const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
scene.add(ambientLight);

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
const CLASSICAL_ROUTE_VIAS = [
  // Force classical model to move via the Evening Bazaar yellow-road corridor.
  { name: 'Evening Bazaar', lat: 13.0847, lon: 80.2782 },
  { name: 'Broadway', lat: 13.0867, lon: 80.2826 },
];
const VIA_CANDIDATES = [
  { name: 'Broadway', lat: 13.0867, lon: 80.2826 },
  { name: 'Muthuswamy Bridge', lat: 13.0809, lon: 80.2813 },
  { name: 'North Fort Road', lat: 13.0865, lon: 80.2866 },
  { name: 'Flower Bazaar', lat: 13.0881, lon: 80.2797 },
];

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

function latLonToWorld(lat, lon) {
  const pointPx = project(lat, lon);
  const xInMap = pointPx.x - minTileX * TILE_SIZE_PX;
  const yInMap = pointPx.y - minTileY * TILE_SIZE_PX;

  const xNorm = xInMap / mapSpanPx;
  const zNorm = yInMap / mapSpanPx;

  return new THREE.Vector3((xNorm - 0.5) * MAP_WIDTH, 0.07, (zNorm - 0.5) * MAP_HEIGHT);
}

const routeState = {
  curve: null,
  points: [],
  ready: false,
};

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

let tilesLoaded = 0;
let tilesFailed = 0;
const totalTiles = TILE_GRID * TILE_GRID;
let mapLoadState = 'loading';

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

        tilesLoaded += 1;
        if (tilesLoaded === 1) {
          mapLoadState = 'loaded';
        }
      },
      undefined,
      () => {
        tilesFailed += 1;
        if (tilesFailed === totalTiles) {
          addFallbackMap();
          mapLoadState = 'fallback';
        }
      },
    );
  }
}

const fullRoute = new THREE.Line(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: 0x2f83ff, linewidth: 3 }),
);
mapGroup.add(fullRoute);

const CONGESTION_TARGET = { lat: 13.0847, lon: 80.2782 };
let congestedStartT = 0.63;
const congestedRoute = new THREE.Line(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: 0xd33a2c, linewidth: 4 }),
);
mapGroup.add(congestedRoute);

function createPin(color) {
  const pin = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.28, 12),
    new THREE.MeshBasicMaterial({ color: 0x32353b }),
  );
  stem.position.y = 0.14;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 20, 20),
    new THREE.MeshBasicMaterial({ color }),
  );
  head.position.y = 0.33;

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

const navArrowMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 1,
  side: THREE.DoubleSide,
});

const navArrow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.95, 0.95),
  navArrowMaterial,
);
navArrow.rotation.x = -Math.PI / 2;
navArrow.position.copy(latLonToWorld(START.lat, START.lon));
navArrow.position.y = 0.09;
mapGroup.add(navArrow);

textureLoader.load(
  navPointerUrl,
  (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    navArrowMaterial.map = texture;
    navArrowMaterial.needsUpdate = true;
  },
  undefined,
  () => {
    // Keep plain material if image fails to load.
  },
);

const pulsingCongestion = new THREE.Mesh(
  new THREE.CircleGeometry(0.48, 28),
  new THREE.MeshBasicMaterial({ color: 0xe02424, transparent: true, opacity: 0.35 }),
);
pulsingCongestion.rotation.x = -Math.PI / 2;
pulsingCongestion.position.copy(latLonToWorld(CONGESTION_TARGET.lat, CONGESTION_TARGET.lon));
pulsingCongestion.position.y = 0.065;
mapGroup.add(pulsingCongestion);

const statusNode = document.querySelector('.hud');
if (statusNode) {
  statusNode.textContent = 'REAL MAP VIEW | LOADING OSM TILES';
}

const clock = new THREE.Clock();
let progress = 0;
let speed = 0.055;
let halted = false;
const ARROW_HEADING_OFFSET = Math.PI;

function findNearestCurveT(curve, targetPoint, sampleCount = 450) {
  let bestT = 0;
  let bestDistanceSq = Number.POSITIVE_INFINITY;

  for (let i = 0; i <= sampleCount; i += 1) {
    const t = i / sampleCount;
    const p = curve.getPointAt(t);
    const dx = p.x - targetPoint.x;
    const dz = p.z - targetPoint.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistanceSq) {
      bestDistanceSq = dSq;
      bestT = t;
    }
  }

  return bestT;
}

async function fetchRoadRoute() {
  async function fetchOsrm(points, alternatives = false) {
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${points}?overview=full&geometries=geojson&alternatives=${alternatives ? 'true' : 'false'}`;
    const response = await fetch(routeUrl);
    if (!response.ok) {
      throw new Error(`OSRM status ${response.status}`);
    }
    const payload = await response.json();
    const routes = payload?.routes;
    if (!Array.isArray(routes) || routes.length === 0) {
      throw new Error('No route geometry returned from OSRM');
    }
    return routes;
  }

  function routePointsToWorld(route) {
    const coordinates = route?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      return [];
    }
    return coordinates.map(([lon, lat]) => latLonToWorld(lat, lon));
  }

  function computeRouteOverlapScore(candidateWorldPoints, quantumWorldRoutes) {
    if (!candidateWorldPoints.length || !quantumWorldRoutes.length) {
      return 0;
    }

    const thresholdSq = 0.2 * 0.2;
    let overlapHits = 0;
    let samples = 0;

    for (let i = 0; i < candidateWorldPoints.length; i += 4) {
      const p = candidateWorldPoints[i];
      let minSq = Number.POSITIVE_INFINITY;

      quantumWorldRoutes.forEach((qRoute) => {
        for (let j = 0; j < qRoute.length; j += 4) {
          const q = qRoute[j];
          const dx = p.x - q.x;
          const dz = p.z - q.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minSq) {
            minSq = dSq;
          }
        }
      });

      samples += 1;
      if (minSq <= thresholdSq) {
        overlapHits += 1;
      }
    }

    return samples > 0 ? overlapHits / samples : 0;
  }

  function pickLeastOverlappingClassicalRoute(candidates, quantumRefs) {
    const quantumWorldRoutes = quantumRefs
      .map((route) => routePointsToWorld(route))
      .filter((points) => points.length > 1);

    const scored = candidates
      .map((route) => {
        const worldPoints = routePointsToWorld(route);
        return {
          route,
          worldPoints,
          overlap: computeRouteOverlapScore(worldPoints, quantumWorldRoutes),
          duration: route.duration || Number.POSITIVE_INFINITY,
        };
      })
      .filter((item) => item.worldPoints.length > 1)
      .sort((a, b) => {
        if (a.overlap !== b.overlap) {
          return a.overlap - b.overlap;
        }
        return a.duration - b.duration;
      });

    return scored[0]?.route ?? candidates[0];
  }

  try {
    const classicalViaPoints = [
      `${START.lon},${START.lat}`,
      ...CLASSICAL_ROUTE_VIAS.map((via) => `${via.lon},${via.lat}`),
      `${DESTINATION.lon},${DESTINATION.lat}`,
    ].join(';');

    const selectedClassicalRoute = (await fetchOsrm(classicalViaPoints, false))[0];
    const coordinates = selectedClassicalRoute?.geometry?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      throw new Error('No route geometry returned from OSRM');
    }

    const worldPoints = coordinates.map(([lon, lat]) => latLonToWorld(lat, lon));
    routeState.points = worldPoints;
    routeState.curve = new THREE.CatmullRomCurve3(worldPoints);
    routeState.ready = true;

    const congestionTargetWorld = latLonToWorld(CONGESTION_TARGET.lat, CONGESTION_TARGET.lon);
    congestedStartT = findNearestCurveT(routeState.curve, congestionTargetWorld);
    congestedStartT = Math.min(0.95, Math.max(0.05, congestedStartT));

    fullRoute.geometry.dispose();
    fullRoute.geometry = new THREE.BufferGeometry().setFromPoints(routeState.curve.getPoints(450));

    congestedRoute.geometry.dispose();
    congestedRoute.geometry = new THREE.BufferGeometry().setFromPoints(
      routeState.curve.getPoints(450).slice(Math.floor(450 * congestedStartT)),
    );

    const congestionPoint = routeState.curve.getPointAt(congestedStartT);
    pulsingCongestion.position.copy(congestionPoint);
    pulsingCongestion.position.y = 0.065;

    navArrow.position.copy(worldPoints[0]);
    navArrow.position.y = 0.09;

    startPin.position.copy(worldPoints[0]);
    destinationPin.position.copy(worldPoints[worldPoints.length - 1]);

    if (statusNode) {
      statusNode.textContent = 'REAL MAP VIEW | CLASSICAL VIA EVENING BAZAAR (YELLOW ROAD)';
    }
  } catch (error) {
    routeState.points = [latLonToWorld(START.lat, START.lon), latLonToWorld(DESTINATION.lat, DESTINATION.lon)];
    routeState.curve = new THREE.CatmullRomCurve3(routeState.points);
    routeState.ready = true;

    fullRoute.geometry.dispose();
    fullRoute.geometry = new THREE.BufferGeometry().setFromPoints(routeState.curve.getPoints(160));

    congestedRoute.geometry.dispose();
    congestedRoute.geometry = new THREE.BufferGeometry().setFromPoints(
      routeState.curve.getPoints(160).slice(Math.floor(160 * congestedStartT)),
    );

    if (statusNode) {
      statusNode.textContent = 'REAL MAP VIEW | ROUTE API FAILED (STRAIGHT FALLBACK)';
    }
    console.error(error);
  }
}

void fetchRoadRoute();

function animate() {
  const dt = clock.getDelta();
  const t = clock.elapsedTime;

  if (!routeState.ready || !routeState.curve) {
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
    return;
  }

  if (statusNode && progress < 0.01) {
    if (mapLoadState === 'loaded') {
      statusNode.textContent = 'REAL MAP VIEW | OSM TILES LOADED';
    } else if (mapLoadState === 'fallback') {
      statusNode.textContent = 'MAP FALLBACK | OSM TILE LOAD FAILED';
    }
  }

  const congestionFadeT = 0.55;
  if (progress >= congestionFadeT && !halted) {
    speed = Math.max(0, speed - dt * 0.022);
    if (statusNode && mapLoadState !== 'fallback') {
      statusNode.textContent = 'REAL MAP VIEW | CONGESTED ROAD AHEAD';
    }
  }

  progress = Math.min(congestedStartT + 0.012, progress + speed * dt);
  if (progress >= congestedStartT + 0.012 || speed <= 0.0002) {
    halted = true;
    if (statusNode && mapLoadState !== 'fallback') {
      statusNode.textContent = 'REAL MAP VIEW | HALTED AT RED CONGESTION';
    }
  }

  const currentPoint = routeState.curve.getPointAt(progress);
  const tangent = routeState.curve.getTangentAt(Math.min(progress + 0.0001, 1));
  navArrow.position.set(currentPoint.x, 0.09, currentPoint.z);
  const heading = Math.atan2(tangent.x, tangent.z);
  // Offset rotates icon so it points in travel direction, not reverse.
  navArrow.rotation.z = heading + ARROW_HEADING_OFFSET;

  const pulse = 1 + Math.sin(t * 4.2) * 0.12;
  pulsingCongestion.scale.set(pulse, pulse, pulse);
  pulsingCongestion.material.opacity = 0.26 + Math.abs(Math.sin(t * 3.1)) * 0.24;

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
animate();
