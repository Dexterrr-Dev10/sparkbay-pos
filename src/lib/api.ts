import type { PosApi } from '../../electron/preload';

declare global {
  interface Window {
    posApi?: PosApi;
  }
}

export function getPosApi(): PosApi {
  if (!window.posApi) {
    throw new Error(
      'Electron POS bridge (window.posApi) is not available. Please run inside the Electron desktop app.'
    );
  }
  return window.posApi;
}
