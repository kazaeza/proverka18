export function resolvePublicUrl(assetPath: string): string {
  const clean = assetPath.replace(/^\/+/, '');
  const base = import.meta.env?.BASE_URL ?? './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}

let preloaded = false;

export function preloadQuizAssets(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  const targets = [
    'assets/bag_of_bags.webp',
    'assets/cookie_tin.webp',
    'assets/dish_sponge.webp',
    'assets/stamp_grunge_mask.png',
  ];
  for (const target of targets) {
    const img = new Image();
    img.decoding = 'async';
    img.src = resolvePublicUrl(target);
  }
}
