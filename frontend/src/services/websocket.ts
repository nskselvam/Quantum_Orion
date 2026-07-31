import type { SimulationSnapshot } from '../types/simulation';
import { getNetworkHostCandidates, normalizeWsBaseUrl } from './networkHost';

export type SimulationMessage =
  | { type: 'vehicles'; payload: SimulationSnapshot['vehicles'] }
  | { type: 'roads'; payload: SimulationSnapshot['roads'] }
  | { type: 'traffic'; payload: SimulationSnapshot['traffic'] }
  | { type: 'routes'; payload: SimulationSnapshot['routes'] }
  | { type: 'statistics'; payload: Partial<SimulationSnapshot['traffic']> }
  | { type: 'optimization'; payload: { mode: SimulationSnapshot['optimizationMode'] } };

export type SimulationWebSocketHandle = {
  close: () => void;
  send: (message: unknown) => void;
};

const WS_BASE = process.env.EXPO_PUBLIC_WS_BASE_URL?.trim();

function resolveWsEndpoints(): string[] {
  const fromEnv = WS_BASE ? [normalizeWsBaseUrl(WS_BASE).replace(/\/$/, '')] : [];
  const fromHosts = getNetworkHostCandidates().map((host) => `ws://${host}:8000`);
  const roots = [...new Set([...fromEnv, ...fromHosts])];
  return roots.map((root) => `${root}/ws/simulation`);
}

function resolveWsEndpoint(): string {
  return resolveWsEndpoints()[0];
}

function isSocketOpen(socket: WebSocket | null): socket is WebSocket {
  return Boolean(socket && socket.readyState === WebSocket.OPEN);
}

function normalizeEndpoint(baseOrEndpoint: string): string {
  if (baseOrEndpoint.endsWith('/ws/simulation')) {
    return baseOrEndpoint;
  }

  const normalizedBase = normalizeWsBaseUrl(baseOrEndpoint).replace(/\/$/, '');
  return `${normalizedBase}/ws/simulation`;
}

function canTryNextEndpoint(index: number, total: number): boolean {
    console.log('SimulationWebSocketHandle created');

  return index < total - 1;
}

function createSocketWithFallback(
  endpoints: string[],
  onMessage: (message: SimulationMessage) => void,
  onOpen?: () => void,
  onClose?: () => void
) {
  let activeSocket: WebSocket | null = null;
  let activeIndex = 0;

  const connect = (index: number) => {
    activeIndex = index;
    const socket = new WebSocket(endpoints[index]);
    activeSocket = socket;
    let hasOpened = false;

    socket.onopen = () => {
      hasOpened = true;
      onOpen?.();
    };

    socket.onclose = () => {
      if (!hasOpened && canTryNextEndpoint(index, endpoints.length)) {
        connect(index + 1);
        return;
      }
      onClose?.();
    };

    socket.onerror = () => {
      if (!hasOpened && canTryNextEndpoint(index, endpoints.length)) {
        socket.close();
        return;
      }
      onClose?.();
    };

    socket.onmessage = (event) => {
      try {
        onMessage(JSON.parse(String(event.data)) as SimulationMessage);
      } catch {
        // Ignore malformed frames.
      }
    };
  };

  connect(0);

  return {
    close: () => activeSocket?.close(),
    send: (message: unknown) => {
      if (isSocketOpen(activeSocket)) {
        activeSocket.send(JSON.stringify(message));
      }
    },
    getEndpoint: () => endpoints[activeIndex],
  };
}

function ensureEndpointList(endpoint: string): string[] {
  const provided = normalizeEndpoint(endpoint);
  const defaults = resolveWsEndpoints();
  return [...new Set([provided, ...defaults])];
}

function resolveEndpointOrDefault(endpoint?: string): string {
  if (endpoint && endpoint.trim().length > 0) {
    return endpoint;
  }
  if (WS_BASE) {
    return normalizeWsBaseUrl(WS_BASE).replace(/\/$/, '') + '/ws/simulation';
  }

  return resolveWsEndpoint();
}

export function createSimulationWebSocket(
  onMessage: (message: SimulationMessage) => void,
  onOpen?: () => void,
  onClose?: () => void,
  endpoint?: string
): SimulationWebSocketHandle | null {
  if (typeof WebSocket === 'undefined') {
    return null;
  }

  const selectedEndpoint = resolveEndpointOrDefault(endpoint);
  const endpoints = ensureEndpointList(selectedEndpoint);
  const socketHandle = createSocketWithFallback(endpoints, onMessage, onOpen, onClose);

  return {
    close: () => socketHandle.close(),
    send: (message: unknown) => socketHandle.send(message),
  };
}
