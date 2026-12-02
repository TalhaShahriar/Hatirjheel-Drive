import { applyCarPreset, applyQualityPreset, type CarPresetName, type QualityPresetName } from './config';

export type RendererPreference = 'auto' | 'webgl' | 'webgpu';

export interface UrlParams {
  debug: boolean;
  renderer: RendererPreference;
  quality: QualityPresetName | null;
  carpreset: CarPresetName | null;
  cam: string | null;
  nopost: boolean;
  notraffic: boolean;
  smoke: boolean;
  autodrive: boolean;
  handlingtest: boolean;
  testtrack: boolean;
  lakeTest: boolean;
  audiotest: boolean;
  streamtest: boolean;
  profile: boolean;
  menutest: boolean;
}

function parseBool(raw: string | null): boolean {
  return raw === '1' || raw === 'true';
}

function parseRenderer(raw: string | null): RendererPreference {
  if (raw === 'webgl' || raw === 'webgpu') return raw;
  return 'auto';
}

function parseQuality(raw: string | null): QualityPresetName | null {
  if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  return null;
}

function parseCarPreset(raw: string | null): CarPresetName | null {
  if (raw === 'grip' || raw === 'drift') return raw;
  return null;
}

/** Parse window.location.search into validated UrlParams and apply quality preset if set. */
export function parseUrlParams(search: string = window.location.search): UrlParams {
  const sp = new URLSearchParams(search);
  const camRaw = sp.get('cam');
  const params: UrlParams = {
    debug: parseBool(sp.get('debug')),
    renderer: parseRenderer(sp.get('renderer')),
    quality: parseQuality(sp.get('quality')),
    carpreset: parseCarPreset(sp.get('carpreset')),
    cam: camRaw && camRaw.trim().length > 0 ? camRaw.trim() : null,
    nopost: parseBool(sp.get('nopost')),
    notraffic: parseBool(sp.get('notraffic')),
    smoke: parseBool(sp.get('smoke')),
    autodrive: parseBool(sp.get('autodrive')),
    handlingtest: parseBool(sp.get('handlingtest')),
    testtrack: parseBool(sp.get('testtrack')),
    lakeTest: parseBool(sp.get('lakeTest')),
    audiotest: parseBool(sp.get('audiotest')),
    streamtest: parseBool(sp.get('streamtest')),
    profile: parseBool(sp.get('profile')),
    menutest: parseBool(sp.get('menutest')),
  };

  if (params.quality !== null) {
    applyQualityPreset(params.quality);
  }
  if (params.carpreset !== null) {
    applyCarPreset(params.carpreset);
  }

  return params;
}
