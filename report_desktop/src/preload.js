const { contextBridge } = require('electron');

const DEFAULT_BASE_URL = 'http://127.0.0.1:8000';

function normalizeBaseUrl(raw) {
  const trimmed = String(raw || '').trim().replace(/\/$/, '');
  if (!trimmed) return DEFAULT_BASE_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

function getBaseUrlCandidates(baseUrl) {
  const primary = normalizeBaseUrl(baseUrl);
  const candidates = [
    primary,
    'http://127.0.0.1:8000',
    'http://localhost:8000',
  ];

  return [...new Set(candidates)];
}

async function fetchComparison({ baseUrl, vehicleCount, origin, destination }) {
  const candidates = getBaseUrlCandidates(baseUrl);
  const requestBody = JSON.stringify({
    num_vehicles: vehicleCount,
    origin,
    destination,
  });
  const failures = [];

  for (const candidate of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const endpoint = `${candidate}/api/comparison/`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: requestBody,
        signal: controller.signal,
      });

      if (!response.ok) {
        failures.push(`${candidate} => HTTP ${response.status}`);
        continue;
      }

      const payload = await response.json();
      payload._resolvedBaseUrl = candidate;
      return payload;
    } catch (error) {
      const message = error && error.name === 'AbortError' ? 'timeout' : String(error?.message || error);
      failures.push(`${candidate} => ${message}`);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error(`Comparison API failed across hosts: ${failures.join(' | ')}`);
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
