/// <reference types="vite/client" />

import { getFallbackArtDataUri, type ArtId } from './comicFallbackArt.ts';

export type { ArtId } from './comicFallbackArt.ts';

export interface ManifestAsset {
  id: string;
  path: string;
  status: string;
  width?: number;
  height?: number;
}

const ALL_ART_IDS: readonly ArtId[] = [
  'title-keyart',
  'portrait-umiusi',
  'portrait-pigeon',
  'portrait-jellyfish',
  'portrait-pufferfish',
  'portrait-mantis',
  'portrait-slug-boss',
  'portrait-heron',
  'portrait-octopus',
  'portrait-p2-slug',
  'portrait-tlb-chairman',
  'cutin-ipo',
  'cutin-tag-ipo',
  'card-stage1',
  'card-stage2',
  'card-stage3',
  'card-stage4',
  'ending-victory',
  'ending-true-return',
] as const;

const ART_ID_SET = new Set<string>(ALL_ART_IDS);

function isArtId(value: string): value is ArtId {
  return ART_ID_SET.has(value);
}

function getBaseUrl(): string {
  const raw = typeof import.meta.env?.BASE_URL === 'string' ? import.meta.env.BASE_URL : './';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

function preloadImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function isManifestAsset(value: unknown): value is ManifestAsset {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<ManifestAsset>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.path === 'string' &&
    typeof candidate.status === 'string'
  );
}

/**
 * Manages preloading of manifest-ready raster illustrations with automatic
 * fallback to memoized retro-comic SVG data URIs for every ArtId.
 */
export class ArtRegistry {
  private readonly images = new Map<ArtId, HTMLImageElement>();
  private readonly urls = new Map<ArtId, string>();
  private readonly readyIds = new Set<ArtId>();
  private loadPromise: Promise<void> | null = null;

  /**
   * Loads `assets/art/manifest.json`, preloads ready raster assets, and
   * preloads SVG fallback HTMLImageElements for all remaining ArtIds.
   */
  public load(): Promise<void> {
    if (this.loadPromise !== null) {
      return this.loadPromise;
    }
    this.loadPromise = this.performLoad();
    return this.loadPromise;
  }

  private async performLoad(): Promise<void> {
    const baseUrl = getBaseUrl();
    const manifestEntries: ManifestAsset[] = [];

    try {
      const response = await fetch(`${baseUrl}assets/art/manifest.json`);
      if (response.ok) {
        const json = (await response.json()) as { assets?: unknown };
        if (Array.isArray(json.assets)) {
          for (const item of json.assets) {
            if (isManifestAsset(item)) {
              manifestEntries.push(item);
            }
          }
        }
      }
    } catch {
      // Silently fall back to generated retro-comic SVG artwork.
    }

    const readyCandidates = manifestEntries.filter(
      (entry): entry is ManifestAsset & { id: ArtId } =>
        entry.status === 'ready' && isArtId(entry.id),
    );

    await Promise.all(
      readyCandidates.map(async (entry) => {
        const cleanPath = entry.path.replace(/^\/+/, '');
        const assetUrl = `${baseUrl}${cleanPath}`;
        const loaded = await preloadImage(assetUrl);
        if (loaded !== null) {
          this.images.set(entry.id, loaded);
          this.urls.set(entry.id, assetUrl);
          this.readyIds.add(entry.id);
        }
      }),
    );

    const fallbackIds = ALL_ART_IDS.filter((id) => !this.readyIds.has(id));
    await Promise.all(
      fallbackIds.map(async (id) => {
        const fallbackUri = getFallbackArtDataUri(id);
        this.urls.set(id, fallbackUri);
        const loaded = await preloadImage(fallbackUri);
        if (loaded !== null) {
          this.images.set(id, loaded);
        }
      }),
    );
  }

  /**
   * Returns the resolved raster URL if loaded and ready, otherwise the SVG fallback data URI.
   */
  public getUrl(id: ArtId): string {
    return this.urls.get(id) ?? getFallbackArtDataUri(id);
  }

  /**
   * Returns the preloaded HTMLImageElement for synchronous Canvas 2D drawing, or null if unavailable.
   */
  public getImage(id: ArtId): HTMLImageElement | null {
    return this.images.get(id) ?? null;
  }

  /**
   * Returns true only when the manifest raster asset for `id` loaded successfully.
   */
  public isRasterReady(id: ArtId): boolean {
    return this.readyIds.has(id);
  }

  /**
   * Number of ArtIds backed by a successfully loaded manifest raster asset.
   */
  public getReadyCount(): number {
    return this.readyIds.size;
  }

  /**
   * Total number of planned ArtIds tracked by the registry.
   */
  public getTotalCount(): number {
    return ALL_ART_IDS.length;
  }
}
