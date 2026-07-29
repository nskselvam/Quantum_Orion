const { contextBridge } = require('electron');

const DEFAULT_BASE_URL = 'http://172.31.99.205:8000';

async function fetchComparison({ baseUrl, vehicleCount, origin, destination }) {
  const endpoint = `${baseUrl.replace(/\/$/, '')}/api/comparison/`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      num_vehicles: vehicleCount,
      origin,
      destination,
    }),
  });

  if (!response.ok) {
    throw new Error(`Comparison API failed with status ${response.status}`);
  }

  return response.json();
}

contextBridge.exposeInMainWorld('reportApi', {
  defaults: {
    baseUrl: DEFAULT_BASE_URL,
    vehicleCount: 20,
    origin: { latitude: 13.0815, longitude: 80.2745 },
    destination: { latitude: 13.0908, longitude: 80.2862 },
  },
  fetchComparison,
});
