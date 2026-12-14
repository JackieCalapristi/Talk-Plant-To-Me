// A tiny server-side client for the Trefle API (https://docs.trefle.io).
// It runs only on the server, so the token never reaches the browser.
import { TREFLE_TOKEN } from 'astro:env/server';

const BASE = 'https://trefle.io/api/v1';

export type PlantSummary = {
  id: number;
  slug: string;
  common_name: string | null;
  scientific_name: string;
  family: string | null;
  family_common_name: string | null;
  genus: string | null;
  year: number | null;
  image_url: string | null;
};

type Measure = { cm?: number | null; mm?: number | null; deg_f?: number | null; deg_c?: number | null };
type Image = { id: number; image_url: string; copyright: string | null };

export type Species = {
  id: number;
  slug: string;
  common_name: string | null;
  scientific_name: string;
  family: string | null;
  family_common_name: string | null;
  genus: string | null;
  author: string | null;
  bibliography: string | null;
  year: number | null;
  image_url: string | null;
  duration: string[] | null;
  edible: boolean | null;
  edible_part: string[] | null;
  vegetable: boolean | null;
  observations: string | null;
  common_names: Record<string, string[]> | null;
  distributions: { native?: { name: string }[]; introduced?: { name: string }[] } | null;
  flower: { color: string[] | null; conspicuous: boolean | null } | null;
  foliage: { texture: string | null; color: string[] | null; leaf_retention: boolean | null } | null;
  fruit_or_seed: { color: string[] | null; conspicuous: boolean | null; shape: string | null } | null;
  specifications: {
    growth_habit: string | null;
    growth_form: string | null;
    growth_rate: string | null;
    average_height: Measure | null;
    maximum_height: Measure | null;
    toxicity: string | null;
    ligneous_type: string | null;
  } | null;
  growth: {
    description: string | null;
    sowing: string | null;
    days_to_harvest: number | null;
    ph_minimum: number | null;
    ph_maximum: number | null;
    light: number | null;
    atmospheric_humidity: number | null;
    soil_humidity: number | null;
    soil_nutriments: number | null;
    soil_texture: number | null;
    bloom_months: string[] | null;
    growth_months: string[] | null;
    fruit_months: string[] | null;
    minimum_temperature: Measure | null;
    maximum_temperature: Measure | null;
    minimum_precipitation: Measure | null;
    maximum_precipitation: Measure | null;
    spread: Measure | null;
    row_spacing: Measure | null;
  } | null;
  images: Record<string, Image[]> | null;
};

// On the single-plant endpoint, family and genus come back as objects instead of names.
export type Plant = Omit<PlantSummary, 'family' | 'genus'> & {
  family: { name: string; common_name: string | null } | string | null;
  genus: { name: string } | string | null;
  main_species: Species | null;
};

export type Page<T> = {
  data: T[];
  total: number;
  page: number;
  hasNext: boolean;
};

export class TrefleError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export const hasToken = () => Boolean(TREFLE_TOKEN);

async function get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  if (!TREFLE_TOKEN) throw new TrefleError('Missing TREFLE_TOKEN', 500);

  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  url.searchParams.set('token', TREFLE_TOKEN);

  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new TrefleError('Trefle did not answer', 503);
  }
  if (!res.ok) throw new TrefleError(`Trefle answered ${res.status}`, res.status);
  return res.json() as Promise<T>;
}

type ListResponse = { data: PlantSummary[]; links: { next?: string }; meta: { total: number } };

function toPage(r: ListResponse, page: number): Page<PlantSummary> {
  return { data: r.data, total: r.meta.total, page, hasNext: Boolean(r.links.next) };
}

/** Plants whose names match the query. */
export async function searchPlants(q: string, page = 1) {
  return toPage(await get<ListResponse>('/plants/search', { q, page }), page);
}

/** Browse plants that have a photo, in Trefle's default order. */
export async function browsePlants(page = 1) {
  return toPage(await get<ListResponse>('/plants', { page, 'filter_not[image_url]': 'null' }), page);
}

/** One plant with its main species, by slug or id. Returns null when Trefle has no such plant. */
export async function getPlant(idOrSlug: string): Promise<Plant | null> {
  try {
    const r = await get<{ data: Plant }>(`/plants/${encodeURIComponent(idOrSlug)}`);
    return r.data;
  } catch (e) {
    if (e instanceof TrefleError && e.status === 404) return null;
    throw e;
  }
}

/** Title-case a plant's common name, falling back to its scientific name. */
export function displayName(p: { common_name: string | null; scientific_name: string }) {
  const name = p.common_name?.trim();
  if (!name) return p.scientific_name;
  return name.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

/** Pl@ntNet hosts most Trefle photos and serves smaller copies: s (small) and m (medium). */
export function sized(url: string, size: 's' | 'm') {
  return url.replace('bs.plantnet.org/image/o/', `bs.plantnet.org/image/${size}/`);
}

/** Ask Netlify's CDN to keep a rendered page, so repeat visits don't spend Trefle's rate limit. */
export function cacheFor(headers: Headers, seconds: number) {
  headers.set('Cache-Control', 'public, max-age=300');
  headers.set('Netlify-CDN-Cache-Control', `public, durable, s-maxage=${seconds}, stale-while-revalidate=${seconds}`);
}
