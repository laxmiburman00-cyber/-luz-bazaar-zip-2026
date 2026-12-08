import type { BazaarProduct } from '../data/bazaarProducts.ts';

export interface OutfitColor {
  name: string;
  hex: string;
  image?: string;
  hasDistinctImage?: boolean;
}

export const COLOR_HEX_MAP: Record<string, string> = {
  'Crimson Red': '#dc2626',
  'Red': '#dc2626',
  'Ruby Red': '#be123c',
  'Brick Red': '#b91c1c',
  'Maroon': '#831843',
  'Wine Maroon': '#881337',
  'Wine Red': '#881337',
  'Wine Burgundy': '#881337',
  'Bridal Crimson': '#991b1b',
  'Bridal Maroon': '#7f1d1d',
  'Royal Wine': '#581c87',
  'Burgundy': '#701a75',
  'Burgundy Wine': '#881337',
  'Burgundy Geometric': '#881337',
  'Royal Blue': '#1d4ed8',
  'Navy Blue': '#1e3a8a',
  'Dark Blue': '#1e3a8a',
  'Dark blue': '#1e3a8a',
  'Royal Navy': '#1d4ed8',
  'Midnight Navy': '#0f172a',
  'Sapphire Blue': '#1d4ed8',
  'Elegant Blue': '#2563eb',
  'Ocean Blue': '#2563eb',
  'Electric Blue': '#2563eb',
  'Blue': '#2563eb',
  'Sky Blue': '#38bdf8',
  'Light Blue': '#7dd3fc',
  'Crisp Sky Blue': '#38bdf8',
  'Powder Blue': '#bae6fd',
  'Ice Blue': '#e0f2fe',
  'Light Washed Blue': '#93c5fd',
  'Medium Indigo': '#3b82f6',
  'Vintage Wash': '#60a5fa',
  'Indigo': '#4338ca',
  'Deep Indigo': '#312e81',
  'Gray Blue': '#64748b',
  'Steel Blue': '#475569',
  'Silver Blue Dial': '#60a5fa',
  'Retro Blue': '#3b82f6',
  'Nostalgic Blue': '#60a5fa',
  'Denim Blue': '#1d4ed8',
  'Baby Blue': '#7dd3fc',
  'Lake Blue': '#0284c7',
  'Smalt': '#003399',
  'Peacock Blue': '#0e7490',
  'Green': '#16a34a',
  'Army Green': '#4b5320',
  'Lazy Green': '#4ade80',
  'Green Gray': '#6b7f70',
  'Emerald Green': '#059669',
  'Emerald Sage': '#059669',
  'Emerald Floral': '#047857',
  'Bottle Green': '#064e3b',
  'Forest Green': '#14532d',
  'Vintage Green': '#15803d',
  'Military Green': '#4b5320',
  'Peacock Teal': '#0f766e',
  'Teal Green': '#0d9488',
  'Ocean Teal': '#0d9488',
  'Teal Botanic': '#0f766e',
  'Mint Green': '#6ee7b7',
  'Mint Sage': '#6ee7b7',
  'Pastel Mint': '#a7f3d0',
  'Olive Green': '#65a30d',
  'Olive Khaki': '#4d7c0f',
  'Dark Olive': '#365314',
  'Olive Drab': '#4d7c0f',
  'Olive Sage': '#65a30d',
  'Olive Earth': '#556b2f',
  'Forest Olive': '#3f6212',
  'Military Olive': '#4d7c0f',
  'Washed Olive': '#708238',
  'Camo Green': '#3f6212',
  'Sage Green': '#84cc16',
  'Sage Botanical': '#84cc16',
  'Pista Green': '#bef264',
  'Yellow': '#eab308',
  'Stay Adorable Yellow': '#facc15',
  'Mustard Yellow': '#eab308',
  'Haldi Yellow': '#facc15',
  'Lemon Yellow': '#fef08a',
  'Golden Yellow': '#ca8a04',
  'Amber': '#f59e0b',
  'Orange': '#f97316',
  'Tangerine': '#f97316',
  'Rust Orange': '#ea580c',
  'Terracotta Rust': '#c2410c',
  'Terracotta Clay': '#ea580c',
  'Washed Terracotta': '#c2410c',
  'Orange Red': '#ea580c',
  'Turmeric Yellow': '#d97706',
  'Apricot': '#fbbf93',
  'Light Apricot Colored': '#fed7aa',
  'Rose Red': '#e11d48',
  'Red Wine': '#881337',
  'Snow Green Pine': '#3f6212',
  'Bean Green': '#84a98c',
  'Bluestone Green': '#2f6f6d',
  'Lead Gray': '#64748b',
  'Space Gray': '#475569',
  'Black And Gray': '#3f3f46',
  'Black Tea': '#27272a',
  'Pink': '#ec4899',
  'Dark Pink': '#be185d',
  'Rani Pink': '#db2777',
  'Hot Rani Pink': '#db2777',
  'Hot Pink': '#f43f5e',
  'Pastel Pink': '#fbcfe8',
  'Light Pink': '#fbcfe8',
  'Baby Pink': '#f472b6',
  'Blush Pink': '#f472b6',
  'Blush Floral': '#f472b6',
  'Dusty Rose': '#fb7185',
  'Magenta': '#c026d3',
  'Fuchsia': '#d946ef',
  'Pastel Peach': '#fdba74',
  'Dusty Peach': '#fb923c',
  'Coral Peach': '#fb7185',
  'Sunset Peach': '#fb923c',
  'Black': '#18181b',
  'Leather black': '#18181b',
  'Graphic Black': '#18181b',
  'ON2219 Black': '#18181b',
  'Midnight Black': '#0f172a',
  'Jet Black': '#09090b',
  'Pitch Black': '#09090b',
  'Classic Black': '#09090b',
  'Obsidian Black': '#09090b',
  'Carbon Black': '#18181b',
  'Matte Black': '#18181b',
  'Stealth Black': '#0f172a',
  'All Black Stealth': '#09090b',
  'Triple Black': '#09090b',
  'Onyx Black': '#09090b',
  'Glossy Black': '#09090b',
  'Washed Black': '#27272a',
  'Black White': '#27272a',
  'Mesh Black White': '#27272a',
  'Leather Black White': '#27272a',
  'White': '#ffffff',
  'Bud White': '#fafafa',
  'Crisp White': '#f8fafc',
  'Classic White': '#ffffff',
  'Pure White': '#ffffff',
  'All White': '#ffffff',
  'Triple White': '#ffffff',
  'Off White': '#f4f4f5',
  'Pristine White': '#ffffff',
  'Ecru White': '#fdfbf7',
  'Mesh White Grey': '#e2e8f0',
  'Leather White Grey': '#e2e8f0',
  'Natural Cream': '#fef3c7',
  'Cream Ivory': '#fef3c7',
  'Ivory Cream': '#fef3c7',
  'Oatmeal Cream': '#f5f5f4',
  'Oatmeal Taupe': '#d6cbb5',
  'Cream Oatmeal': '#fef3c7',
  'Ivory': '#fffff0',
  'Champagne Ivory': '#fef9e7',
  'Beige': '#d6cbb5',
  'ON2219 Beige': '#d6cbb5',
  'Beige Khaki': '#d6d3d1',
  'Warm Beige': '#e7e5e4',
  'Cream Beige': '#f5f5dc',
  'Camel Beige': '#d97706',
  'Oatmeal Beige': '#e6decb',
  'Khaki': '#c3b091',
  'Desert Khaki': '#d4b996',
  'Camel Tan': '#b45309',
  'Desert Tan': '#d4b996',
  'Coyote Tan': '#81613e',
  'Mocha Tan': '#a27b5c',
  'Nude Sand': '#e2cfb7',
  'Sand Dune': '#e7e5e4',
  'Desert Sand': '#edc9af',
  'Natural Flax': '#e2dcde',
  'Raw Canvas': '#e5e5e5',
  'Brown': '#78350f',
  'Dark brown': '#451a03',
  'Dark Coffee': '#3b2f2f',
  'Coffee': '#6f4e37',
  'Caramel': '#c68642',
  'Caramel Color': '#c68642',
  'Cocoa Brown': '#5c4033',
  'Walnut Brown': '#5c4033',
  'Cognac Brown': '#9a3412',
  'Espresso Brown': '#38220f',
  'Espresso Dark': '#3e2723',
  'Mocha Brown': '#78350f',
  'Vintage Brown': '#78350f',
  'Tortoise Brown': '#613813',
  'Terra Brown Stripe': '#78350f',
  'Cognac Tan': '#9a3412',
  'Gray': '#64748b',
  'Grey': '#64748b',
  'ON2219 Gray': '#64748b',
  'Dark Gray': '#374151',
  'Dark Grey': '#374151',
  'Light Gray': '#cbd5e1',
  'Cool Grey': '#94a3b8',
  'Slate Grey': '#64748b',
  'Charcoal Grey': '#4b5563',
  'Charcoal Slate': '#334155',
  'Slate Charcoal': '#374151',
  'Charcoal Heather': '#4b5563',
  'Smoke Grey': '#64748b',
  'Heather Grey': '#94a3b8',
  'Wolf Grey': '#9ca3af',
  'Gunmetal Grey': '#52525b',
  'Acid Wash Grey': '#71717a',
  'Transparent Grey': '#94a3b8',
  'Titanium Grey': '#475569',
  'Vintage Charcoal': '#3f3f46',
  'Acid Charcoal': '#27272a',
  'Silver Metallic': '#94a3b8',
  'Silver Chrome': '#c0c0c0',
  'Champagne Gold': '#fbbf24',
  'Antique Gold': '#d97706',
  'Vintage Gold': '#d4af37',
  'Rose Gold': '#f472b6',
  'Copper': '#b45309',
  'Purple': '#7e22ce',
  'Lavender Bloom': '#c084fc',
  'Dusty Lavender': '#c084fc',
  'Lavender Lilac': '#d8b4fe',
  'Lilac': '#d8b4fe',
  'Royal Purple': '#7e22ce',
  'Violet': '#6d28d9',
  'Mauve Orchid': '#a855f7',
  'Dusty Mauve': '#c084fc',
  'Turquoise': '#06b6d4',
  'Camo Army': '#44403c',
  'Camel': '#c68642',
  'Light Brown': '#b45309',
  'Dark Brown': '#451a03',
  'Black White Line': '#18181b',
  'Blue Gray': '#64748b',
  'Light Gray Blue': '#94a3b8',
  'Indigo Blue': '#1e40af',
  'Retro Color': '#3b82f6',
  'Dark Blue Top': '#1e3a8a',
  'Beige Cropped': '#d6cbb5',
  'Light Blue Cropped': '#7dd3fc',
  'Original Cow Blue': '#1d4ed8',
  'Original Cow Black': '#18181b',
  'Green Cloth Surface': '#15803d',
  'Champagne': '#f7e7ce',
  'Fluorescent Green': '#22c55e',
  'Gold': '#eab308',
  'Black And Green': '#166534',
  'White And Blue': '#3b82f6',
  'Black And White': '#27272a',
  'Beige Love': '#e6decb',
  'Black Heart': '#18181b',
  'Light Grey': '#cbd5e1',
  'Bright Red': '#ef4444',
  'Dark Green': '#14532d',
  'Ocean Green': '#0d9488',
  'Slate Blue': '#475569',
  'Charcoal Black': '#18181b',
  'Style Edition 1': '#18181b',
  'Style Edition 2': '#334155',
  'Style Edition 3': '#64748b',
  'Standard': '#475569'
};

export function isLikelySizeToken(value?: string | null): boolean {
  const clean = String(value || '').trim();
  if (!clean) return false;
  return /^(xxs|xs|s|m|l|xl|xxl|xxxl|xxxxl|[2-6]xl|free\s*size|one\s*size|os|standard|(?:uk|us|eu|ind|size)?\s*\d{1,2}(?:\.\d)?)$/i.test(
    clean
  );
}

export function getColorHex(colorName: string): string {
  const clean = String(colorName || '').trim();
  if (!clean) return '#475569';
  if (COLOR_HEX_MAP[clean]) return COLOR_HEX_MAP[clean];

  const lower = clean.toLowerCase();
  for (const [key, val] of Object.entries(COLOR_HEX_MAP)) {
    if (key.toLowerCase() === lower) return val;
  }

  // Ordered color keyword detection (specific hues before broad tones)
  if (lower.includes('black') || lower.includes('onyx') || lower.includes('obsidian')) return '#18181b';
  if (lower.includes('white') || lower.includes('ecru')) return '#ffffff';
  if (lower.includes('charcoal')) return '#374151';
  if (lower.includes('gray') || lower.includes('grey') || lower.includes('silver')) return '#64748b';
  if (lower.includes('navy')) return '#1e3a8a';
  if (lower.includes('sky') || lower.includes('light blue') || lower.includes('ice')) return '#38bdf8';
  if (lower.includes('blue') || lower.includes('indigo') || lower.includes('sapphire') || lower.includes('denim')) return '#2563eb';
  if (lower.includes('olive') || lower.includes('army') || lower.includes('khaki') || lower.includes('moss') || lower.includes('pine') || lower.includes('bean')) return '#4d7c0f';
  if (lower.includes('teal') || lower.includes('cyan') || lower.includes('turquoise') || lower.includes('bluestone') || lower.includes('peacock')) return '#0d9488';
  if (lower.includes('lake')) return '#0284c7';
  if (lower.includes('smalt')) return '#1d4ed8';
  if (lower.includes('mint') || lower.includes('sage') || lower.includes('pista')) return '#6ee7b7';
  if (lower.includes('green') || lower.includes('emerald')) return '#16a34a';
  if (lower.includes('maroon') || lower.includes('wine') || lower.includes('burgundy')) return '#881337';
  if (lower.includes('red') || lower.includes('crimson') || lower.includes('ruby')) return '#dc2626';
  if (lower.includes('pink') || lower.includes('rani') || lower.includes('blush') || lower.includes('rose')) return '#ec4899';
  if (lower.includes('purple') || lower.includes('lavender') || lower.includes('lilac') || lower.includes('violet') || lower.includes('mauve')) return '#9333ea';
  if (lower.includes('apricot')) return '#fbbf93';
  if (lower.includes('orange') || lower.includes('peach') || lower.includes('coral') || lower.includes('terracotta') || lower.includes('rust')) return '#ea580c';
  if (lower.includes('yellow') || lower.includes('mustard') || lower.includes('gold') || lower.includes('amber') || lower.includes('turmeric')) return '#eab308';
  if (lower.includes('beige') || lower.includes('cream') || lower.includes('ivory') || lower.includes('oatmeal') || lower.includes('sand') || lower.includes('taupe')) return '#d6cbb5';
  if (lower.includes('brown') || lower.includes('coffee') || lower.includes('caramel') || lower.includes('camel') || lower.includes('tan') || lower.includes('mocha')) return '#78350f';

  return '#475569';
}

function cleanImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return '';
  if (/^(https?:\/\/|\/assets\/|data:image\/)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function getCategoryDefaultColorNames(product?: Partial<BazaarProduct> | null): string[] {
  const cat = (product?.category || '').toLowerCase();
  const sub = (product?.subcategory || '').toLowerCase();
  const title = (product?.title || product?.product_name || '').toLowerCase();

  if (cat.includes('ethnic') || sub.includes('saree') || title.includes('saree')) {
    return ['Rani Pink', 'Peacock Teal', 'Crimson Red', 'Mustard Yellow', 'Emerald Green', 'Wine Maroon'];
  }

  if (cat.includes('men') && (sub.includes('shirt') || title.includes('shirt'))) {
    return ['Sky Blue', 'Crisp White', 'Navy Blue', 'Olive Green', 'Jet Black'];
  }

  return ['Black', 'White', 'Navy Blue', 'Green', 'Beige'];
}

export interface ResolvedColorMapResult {
  colors: string[];
  colorImages: Record<string, string>;
  galleryPool: string[];
  distinctByColor: Record<string, boolean>;
}

/**
 * Deterministically builds a collision-free color-to-image mapping for ANY product
 * (existing catalog items, CJ API imports, Supabase rows, or custom Admin products).
 * If two colors collide on the same URL and distinct gallery photos exist, unused
 * gallery photos are automatically assigned so every swatch updates the image.
 */
export function buildResolvedColorMap(product?: Partial<BazaarProduct> | null): ResolvedColorMapResult {
  if (!product) {
    return { colors: ['Standard'], colorImages: {}, galleryPool: [], distinctByColor: {} };
  }

  const rawCandidates: string[] = [
    cleanImageUrl(product.image),
    ...(Array.isArray(product.images) ? product.images.map(cleanImageUrl) : []),
    ...(Array.isArray(product.images_urls) ? product.images_urls.map(cleanImageUrl) : []),
    ...Object.values(product.colorImages || {}).map(cleanImageUrl),
    ...(Array.isArray(product.variants)
      ? (product.variants as Array<Record<string, any>>).map((v) => cleanImageUrl(v?.image || v?.variantImage || v?.img))
      : [])
  ].filter(Boolean);

  // If the product has any authentic supplier/local image, strictly ignore stock Unsplash placeholders
  // so selecting a color never jumps to an unrelated stock photo.
  const hasRealProductImages = rawCandidates.some((u) => !/unsplash\.com/i.test(u));
  const sanitizeProductUrl = (rawUrl: unknown): string => {
    const clean = cleanImageUrl(rawUrl);
    if (!clean) return '';
    if (hasRealProductImages && /unsplash\.com/i.test(clean)) return '';
    return clean;
  };

  const galleryPool: string[] = [];
  const pushGalleryUrl = (rawUrl: unknown) => {
    const clean = sanitizeProductUrl(rawUrl);
    if (clean && !galleryPool.includes(clean)) {
      galleryPool.push(clean);
    }
  };

  pushGalleryUrl(product.image);
  if (Array.isArray(product.images)) product.images.forEach(pushGalleryUrl);
  if (Array.isArray(product.images_urls)) product.images_urls.forEach(pushGalleryUrl);

  const explicitMap: Record<string, string> = {};
  const setExplicit = (rawColor: unknown, rawUrl: unknown) => {
    const c = String(rawColor || '').trim();
    const u = sanitizeProductUrl(rawUrl);
    if (!c || !u) return;
    if (!explicitMap[c]) {
      explicitMap[c] = u;
    }
    pushGalleryUrl(u);
  };

  if (product.colorImages && typeof product.colorImages === 'object') {
    for (const [c, u] of Object.entries(product.colorImages)) {
      setExplicit(c, u);
    }
  }

  if (Array.isArray(product.variants)) {
    for (const v of product.variants as Array<Record<string, any>>) {
      if (!v) continue;
      const vColor = String(v.color || '').trim();
      const vImg = v.image || v.variantImage || v.img;
      if (vColor && !isLikelySizeToken(vColor) && vImg) {
        setExplicit(vColor, vImg);
      }
    }
  }

  const orderedColors: string[] = [];
  const seenColorKeys = new Set<string>();
  const pushColorName = (rawName: unknown, allowSizeLike = false) => {
    const clean = String(rawName || '').trim();
    if (!clean) return;
    if (!allowSizeLike && isLikelySizeToken(clean)) return;
    const key = clean.toLowerCase();
    if (seenColorKeys.has(key)) return;
    seenColorKeys.add(key);
    orderedColors.push(clean);
  };

  if (Array.isArray(product.colors) && product.colors.length > 0) {
    product.colors.forEach((c) => pushColorName(c, product.colors!.length === 1));
  }
  Object.keys(product.colorImages || {}).forEach((c) => pushColorName(c, true));
  if (Array.isArray(product.variants)) {
    product.variants.forEach((v: any) => {
      if (v?.color) pushColorName(v.color, false);
    });
  }

  if (orderedColors.length === 0) {
    getCategoryDefaultColorNames(product).forEach((c) => pushColorName(c, true));
  }

  const findExplicitFor = (colorName: string): string | undefined => {
    if (explicitMap[colorName]) return explicitMap[colorName];
    const lower = colorName.trim().toLowerCase();
    for (const [k, u] of Object.entries(explicitMap)) {
      if (k.trim().toLowerCase() === lower) return u;
    }
    return undefined;
  };

  const coverUrl = sanitizeProductUrl(product.image) || galleryPool[0] || '';
  const resolved: Record<string, string> = {};

  // Assign ONLY authentic per-color explicit variant/colorImages URLs.
  // Never steal unrelated gallery/angle/other-model URLs from galleryPool for missing colors.
  for (const c of orderedColors) {
    const exp = findExplicitFor(c);
    if (exp) {
      resolved[c] = exp;
    } else if (coverUrl) {
      resolved[c] = coverUrl;
    }
  }

  // Track which colors have their own unique garment photograph vs sharing a single base photo
  const urlUsageCount: Record<string, number> = {};
  for (const c of orderedColors) {
    const u = resolved[c];
    if (u) urlUsageCount[u] = (urlUsageCount[u] || 0) + 1;
  }

  const distinctByColor: Record<string, boolean> = {};
  const sharedUrlPrimaryClaimed = new Set<string>();
  const coverOwner = orderedColors.find((c) => resolved[c] === coverUrl);

  orderedColors.forEach((c, idx) => {
    const u = resolved[c];
    if (!u) {
      distinctByColor[c] = false;
    } else if (urlUsageCount[u] <= 1) {
      distinctByColor[c] = true;
    } else if (!sharedUrlPrimaryClaimed.has(u) && (coverOwner ? c === coverOwner : idx === 0)) {
      // Exactly one color owns the untouched base photograph; duplicate-URL synthetic swatches are excluded
      sharedUrlPrimaryClaimed.add(u);
      distinctByColor[c] = true;
    } else {
      distinctByColor[c] = false;
    }
  });

  const distinctColors = orderedColors.filter((c) => distinctByColor[c]);
  const finalColors = distinctColors.length > 0 ? distinctColors : orderedColors.slice(0, 1);

  const finalResolved: Record<string, string> = {};
  const finalDistinctByColor: Record<string, boolean> = {};
  for (const c of finalColors) {
    if (resolved[c]) finalResolved[c] = resolved[c];
    finalDistinctByColor[c] = distinctByColor[c] ?? true;
  }

  return {
    colors: finalColors,
    colorImages: finalResolved,
    galleryPool,
    distinctByColor: finalDistinctByColor
  };
}

/**
 * Normalizes any product record (static catalog, CJ import, Supabase row, or Admin form)
 * so colors, colorImages, images, and variants[].image are always complete and consistent.
 */
export function normalizeProductColorVariants<T extends Partial<BazaarProduct>>(product: T): T {
  const { colors, colorImages, galleryPool } = buildResolvedColorMap(product);
  const primaryImg = cleanImageUrl(product.image) || colorImages[colors[0]] || galleryPool[0] || '';

  const mergedImages: string[] = [];
  const pushImg = (u: string) => {
    const clean = cleanImageUrl(u);
    if (clean && !mergedImages.includes(clean)) mergedImages.push(clean);
  };
  if (primaryImg) pushImg(primaryImg);
  galleryPool.forEach(pushImg);
  Object.values(colorImages).forEach(pushImg);

  const normalizedVariants = Array.isArray(product.variants)
    ? product.variants.map((v: any) => {
        const vColor = String(v?.color || '').trim();
        const mappedImg =
          (vColor && colorImages[vColor]) ||
          cleanImageUrl(v?.image || v?.variantImage) ||
          primaryImg;
        return {
          ...v,
          ...(mappedImg ? { image: mappedImg } : {})
        };
      })
    : product.variants;

  return {
    ...product,
    image: primaryImg,
    images: mergedImages,
    images_urls: mergedImages,
    colors,
    colorImages,
    ...(normalizedVariants ? { variants: normalizedVariants } : {})
  };
}

function findColorImageEntry(
  colorImages: Record<string, string> | undefined,
  colorName?: string
): string | undefined {
  if (!colorImages || !colorName) return undefined;
  if (colorImages[colorName]) return colorImages[colorName];

  const trimmed = colorName.trim();
  if (colorImages[trimmed]) return colorImages[trimmed];

  const lower = trimmed.toLowerCase();
  for (const [k, url] of Object.entries(colorImages)) {
    if (k.trim().toLowerCase() === lower && url) {
      return url;
    }
  }

  const normalized = lower.replace(/[^a-z0-9]/g, '');
  if (normalized) {
    for (const [k, url] of Object.entries(colorImages)) {
      if (k.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === normalized && url) {
        return url;
      }
    }
  }

  return undefined;
}

export function getProductAvailableColors(product: BazaarProduct): OutfitColor[] {
  const resolved = buildResolvedColorMap(product);
  return resolved.colors.map((clean) => ({
    name: clean,
    hex: getColorHex(clean),
    image: findColorImageEntry(resolved.colorImages, clean) || product.image,
    hasDistinctImage: resolved.distinctByColor[clean] ?? true
  }));
}

export function getDefaultColorForProduct(
  product?: BazaarProduct | null,
  preferredColor?: string
): string {
  if (!product) return 'Standard';
  const available = getProductAvailableColors(product);
  if (available.length === 0) return 'Standard';

  if (preferredColor && preferredColor !== 'Standard') {
    const cleanPref = preferredColor.trim().toLowerCase();
    const match = available.find((c) => c.name.trim().toLowerCase() === cleanPref);
    if (match) return match.name;
  }

  // Prefer the color whose resolved image matches the default cover photo
  const coverMatch = available.find((c) => c.image && c.image === product.image);
  if (coverMatch) return coverMatch.name;

  return available[0].name;
}

export function hasRealVariantImageForColor(
  product?: BazaarProduct | null,
  colorName?: string
): boolean {
  if (!product || !colorName) return false;
  const resolved = buildResolvedColorMap(product);
  return Boolean(findColorImageEntry(resolved.colorImages, colorName));
}

export function hasDistinctVariantImageForColor(
  product?: BazaarProduct | null,
  colorName?: string
): boolean {
  if (!product || !colorName) return false;
  const resolved = buildResolvedColorMap(product);
  const lower = colorName.trim().toLowerCase();
  for (const [k, isDistinct] of Object.entries(resolved.distinctByColor)) {
    if (k.trim().toLowerCase() === lower) return isDistinct;
  }
  return false;
}

/**
 * Resolves the exact variant photograph for the selected color (including collision-repaired
 * gallery fallbacks so switching any color swatch always updates smoothly).
 */
export function getOutfitImageForColor(product: BazaarProduct, colorName?: string): string {
  if (!product) return '';
  const resolved = buildResolvedColorMap(product);
  const exactVariantUrl = findColorImageEntry(resolved.colorImages, colorName);
  if (exactVariantUrl) return exactVariantUrl;
  return product.image || (Array.isArray(product.images) && product.images[0]) || '';
}

export interface ColorTransform {
  filter: string;
  overlayColor: string;
  overlayOpacity: number;
  blendMode?: 'color' | 'multiply' | 'soft-light' | 'screen';
}

/**
 * Keeps authentic photographs 100% untouched (`filter: 'none'`, zero full-frame blend overlay)
 * so human models' skin tone, face, hair, lighting, and backgrounds never receive CSS color washes.
 */
export function getOutfitColorTransform(
  _colorName?: string,
  _product?: Partial<BazaarProduct> | null
): ColorTransform {
  return { filter: 'none', overlayColor: 'transparent', overlayOpacity: 0, blendMode: 'color' };
}
