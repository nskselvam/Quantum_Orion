import { NativeModules } from 'react-native';
import Constants from 'expo-constants';

const LAN_FALLBACK_HOSTS = ['172.31.99.205', '192.168.1.221'];
const LOOPBACK_FALLBACK_HOSTS = ['localhost', '127.0.0.1', '10.0.2.2'];

function parseHost(rawUrl: string): string | null {
  const match = rawUrl.match(/^[a-zA-Z][a-zA-Z\d+.-]*:\/\/([^/:?#]+)/);
  return match?.[1] ?? null;
}

function parseHostFromHostUri(hostUri: string): string | null {
  const trimmed = hostUri.trim();
  if (!trimmed) {
    return null;
  }

  // Expo hostUri/debuggerHost values are often like "192.168.1.10:8081".
  const hostPart = trimmed.replace(/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//, '').split('/')[0] ?? '';
  const host = hostPart.split(':')[0] ?? '';
  return host || null;
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === 'localhost' || normalized === '::1' || normalized.startsWith('127.');
}

function toUniqueList(values: Array<string | null | undefined>): string[] {
  const set = new Set<string>();
  values.forEach((value) => {
    const trimmed = value?.trim();
    if (trimmed) {
      set.add(trimmed);
    }
  });
  return Array.from(set);
}

export function detectBundlerHost(): string | null {
  const scriptURL = NativeModules?.SourceCode?.scriptURL;
  if (typeof scriptURL !== 'string' || scriptURL.length === 0) {
    return null;
  }
  return parseHost(scriptURL);
}

function detectExpoHostCandidates(): string[] {
  const expoConfig = (Constants as any)?.expoConfig;
  const manifest = (Constants as any)?.manifest;
  const manifest2 = (Constants as any)?.manifest2;

  return toUniqueList([
    parseHostFromHostUri(String(expoConfig?.hostUri ?? '')),
    parseHostFromHostUri(String(expoConfig?.extra?.expoClient?.hostUri ?? '')),
    parseHostFromHostUri(String(manifest?.debuggerHost ?? '')),
    parseHostFromHostUri(String(manifest?.hostUri ?? '')),
    parseHostFromHostUri(String(manifest2?.extra?.expoClient?.hostUri ?? '')),
  ]);
}

export function getNetworkHostCandidates(): string[] {
  const detectedHosts = toUniqueList([detectBundlerHost(), ...detectExpoHostCandidates()]);
  const nonLoopbackHosts = [...detectedHosts, ...LAN_FALLBACK_HOSTS].filter((host) => !isLoopbackHost(host));
  const loopbackHosts = [...detectedHosts, ...LOOPBACK_FALLBACK_HOSTS].filter((host) => isLoopbackHost(host));

  return toUniqueList([...nonLoopbackHosts, ...loopbackHosts]);
}

export function normalizeHttpBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, '');
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export function normalizeWsBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, '');
  if (/^wss?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `ws://${trimmed}`;
}
