import { BazaarProduct } from '../data/bazaarProducts';

export function normalizeSearchTerm(term: string): string {
  return term.toLowerCase().trim().replace(/[^\w\s-]/g, '');
}

const SPOKEN_FILLER_WORDS = new Set([
  'show',
  'me',
  'find',
  'search',
  'for',
  'looking',
  'want',
  'to',
  'buy',
  'please',
  'get',
  'give',
  'i',
  'need',
  'some',
  'any',
  'the',
  'a',
  'an',
  'outfits',
  'outfit'
]);

function stripSpokenFillers(cleaned: string): string {
  const words = cleaned.split(/\s+/).filter(Boolean);
  const meaningful = words.filter((w) => !SPOKEN_FILLER_WORDS.has(w));
  return meaningful.length > 0 ? meaningful.join(' ') : cleaned;
}

function tokenMatchesText(searchableText: string, token: string): boolean {
  if (searchableText.includes(token)) return true;
  if (token.length > 3 && token.endsWith('es')) {
    const baseEs = token.slice(0, -2);
    if (searchableText.includes(baseEs)) return true;
  }
  if (token.length > 3 && token.endsWith('s')) {
    const baseS = token.slice(0, -1);
    if (searchableText.includes(baseS)) return true;
  }
  return false;
}

export function searchBazaarProducts(products: BazaarProduct[], query: string): BazaarProduct[] {
  if (!query || !query.trim()) return products;
  
  const rawClean = query.toLowerCase().trim();
  const cleanNormalized = normalizeSearchTerm(query);
  const clean = stripSpokenFillers(cleanNormalized);

  // 0. High-Priority Direct SKU / CJ Dropshipping Code Match
  // If user searches an exact SKU like CJJH105978719SH or partial SKU, show that exact outfit first!
  const skuMatches = products.filter(p => {
    const s = (p.sku || '').toLowerCase().trim();
    const cj = (p.cjSku || '').toLowerCase().trim();
    const supp = (p.supplierSku || '').toLowerCase().trim();
    const id = (p.id || '').toLowerCase().trim();
    return s === rawClean || cj === rawClean || supp === rawClean || id === rawClean ||
           s.includes(rawClean) || cj.includes(rawClean) || supp.includes(rawClean);
  });
  if (skuMatches.length > 0) {
    return skuMatches.sort((a, b) => {
      const aExact = (a.sku || '').toLowerCase() === rawClean;
      const bExact = (b.sku || '').toLowerCase() === rawClean;
      return aExact ? -1 : bExact ? 1 : 0;
    });
  }

  // 1. Saree queries: "saree", "sari", "sarie", "sarees", "shari", "banarasi saree", "silk saree", etc.
  if (
    clean.includes('saree') || 
    clean.includes('sarie') || 
    clean.includes('sari') || 
    clean.includes('shari') ||
    clean.includes('saris') ||
    clean.includes('banarasi') ||
    clean.includes('kanjeevaram') ||
    clean.includes('paithani')
  ) {
    const isSaree = (p: BazaarProduct) => {
      const t = `${p.title} ${p.subcategory} ${p.category}`.toLowerCase();
      return t.includes('saree') || t.includes('sari') || t.includes('sarie') || t.includes('shari');
    };

    const directSarees = products.filter(isSaree);
    // If specific sub-type requested (e.g. "banarasi saree", "red saree")
    const tokens = clean.split(/\s+/).filter(t => !['saree', 'sari', 'sarie', 'sarees', 'shari', 'saris'].includes(t));
    if (tokens.length > 0) {
      const refined = directSarees.filter(p => {
        const t = `${p.title} ${p.subcategory} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.every(tok => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : directSarees;
    }
    return directSarees;
  }

  // 2. T-Shirt queries: must be checked BEFORE shirt!
  if (
    clean.includes('t-shirt') || 
    clean.includes('tshirt') || 
    clean.includes('t shirt') || 
    clean.includes('tees') || 
    clean.includes('tee') ||
    clean.includes('polo')
  ) {
    const isTShirt = (p: BazaarProduct) => {
      const t = `${p.title} ${p.subcategory}`.toLowerCase();
      return t.includes('t-shirt') || t.includes('tshirt') || t.includes('t shirt') || t.includes('polo') || t.includes('tees');
    };
    const tshirts = products.filter(isTShirt);
    const tokens = clean.split(/\s+/).filter(t => !['t-shirt', 't-shirts', 'tshirt', 'tshirts', 't', 'shirt', 'shirts', 'tees', 'tee'].includes(t));
    if (tokens.length > 0) {
      const refined = tshirts.filter(p => {
        const t = `${p.title} ${p.subcategory} ${p.category} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.some(tok => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : tshirts;
    }
    return tshirts;
  }

  // 3. Shirt queries (strictly excluding t-shirts)
  if (clean.includes('shirt')) {
    const isShirt = (p: BazaarProduct) => {
      const t = `${p.title} ${p.subcategory}`.toLowerCase();
      return (t.includes('shirt') || p.subcategory === 'Casual Shirts' || p.subcategory === 'Formal Shirts' || p.subcategory === 'Denim Shirts') &&
             !t.includes('t-shirt') && !t.includes('tshirt') && !t.includes('t shirt');
    };
    const shirts = products.filter(isShirt);
    const tokens = clean.split(/\s+/).filter(t => !['shirt', 'shirts'].includes(t));
    if (tokens.length > 0) {
      const refined = shirts.filter(p => {
        const t = `${p.title} ${p.subcategory} ${p.category} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.some(tok => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : shirts;
    }
    return shirts;
  }

  // 4. Kurta / Kurti queries
  if (
    clean.includes('kurta') || 
    clean.includes('kurti') || 
    clean.includes('anarkali') || 
    clean.includes('chikankari') || 
    clean.includes('pathani')
  ) {
    const isKurta = (p: BazaarProduct) => {
      const t = `${p.title} ${p.subcategory}`.toLowerCase();
      return t.includes('kurta') || t.includes('kurti') || t.includes('anarkali') || t.includes('chikankari') || t.includes('pathani');
    };
    const kurtas = products.filter(isKurta);
    const tokens = clean.split(/\s+/).filter(t => !['kurta', 'kurti', 'kurtas', 'kurtis'].includes(t));
    if (tokens.length > 0) {
      const refined = kurtas.filter(p => {
        const t = `${p.title} ${p.subcategory} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.some(tok => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : kurtas;
    }
    return kurtas;
  }

  // 5. Footwear / Shoes / Sneakers queries
  if (
    clean.includes('shoe') ||
    clean.includes('sneaker') ||
    clean.includes('footwear') ||
    clean.includes('boot') ||
    clean.includes('sandal') ||
    clean.includes('loafer') ||
    clean.includes('heel') ||
    clean.includes('trainer') ||
    clean.includes('slipper')
  ) {
    const isFootwear = (p: BazaarProduct) => {
      const cat = (p.category || '').toLowerCase();
      const t = `${p.title} ${p.subcategory} ${p.category}`.toLowerCase();
      return (
        cat === 'footwear' ||
        t.includes('shoe') ||
        t.includes('sneaker') ||
        t.includes('footwear') ||
        t.includes('boot') ||
        t.includes('sandal') ||
        t.includes('loafer') ||
        t.includes('heel') ||
        t.includes('slipper')
      );
    };
    const footwear = products.filter(isFootwear);
    const tokens = clean
      .split(/\s+/)
      .filter(
        (t) =>
          ![
            'shoe',
            'shoes',
            'sneaker',
            'sneakers',
            'footwear',
            'boot',
            'boots',
            'sandal',
            'sandals',
            'loafer',
            'loafers',
            'heel',
            'heels',
            'trainer',
            'trainers',
            'slipper',
            'slippers'
          ].includes(t)
      );
    if (tokens.length > 0) {
      const refined = footwear.filter((p) => {
        const t = `${p.title} ${p.subcategory} ${p.category} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.some((tok) => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : footwear;
    }
    return footwear;
  }

  // 6. Electronics queries
  if (
    clean.includes('electronic') || 
    clean.includes('watch') || 
    clean.includes('smartwatch') || 
    clean.includes('earbud') || 
    clean.includes('tws') || 
    clean.includes('headphone') || 
    clean.includes('speaker') || 
    clean.includes('charger') || 
    clean.includes('powerbank') || 
    clean.includes('power bank') ||
    clean.includes('gadget')
  ) {
    return products.filter(p => {
      const t = `${p.title} ${p.subcategory} ${p.category}`.toLowerCase();
      return p.category === 'electronics' || 
             t.includes('smartwatch') || 
             t.includes('watch') || 
             t.includes('earbud') || 
             t.includes('headphone') || 
             t.includes('speaker') || 
             t.includes('charger') || 
             t.includes('gadget');
    });
  }

  // 7. Jeans & Cargo queries
  if (
    clean.includes('jean') || 
    clean.includes('jeans') || 
    clean.includes('cargo') || 
    clean.includes('trouser') || 
    clean.includes('bottomwear') ||
    clean.includes('denim')
  ) {
    const jeansMatches = products.filter(p => {
      const t = `${p.title} ${p.subcategory}`.toLowerCase();
      return t.includes('jean') || t.includes('cargo') || t.includes('trouser') || t.includes('bottomwear') || t.includes('denim');
    });
    const tokens = clean.split(/\s+/).filter(t => !['jean', 'jeans', 'cargo', 'cargos', 'trouser', 'trousers', 'bottomwear', 'denim'].includes(t));
    if (tokens.length > 0) {
      const refined = jeansMatches.filter(p => {
        const t = `${p.title} ${p.subcategory} ${p.category} ${p.fabric || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
        return tokens.some(tok => tokenMatchesText(t, tok));
      });
      return refined.length > 0 ? refined : jeansMatches;
    }
    return jeansMatches;
  }

  // 8. Exact Category & Subcategory Badge Matches (including men vs women_western isolation)
  if (clean === 'men' || clean === 'mens' || clean === 'men outfits') {
    const menMatches = products.filter(p => {
      const cat = (p.category || '').toLowerCase();
      const titleLower = (p.title || '').toLowerCase();
      if (cat === 'men') return true;
      if (cat === 'women_western' || cat === 'women' || cat === 'ethnic_wear') return false;
      return /\bmen('s|s)?\b/.test(titleLower) && !/\bwomen('s|s)?\b/.test(titleLower);
    });
    if (menMatches.length > 0) return menMatches;
  }

  if (clean === 'women' || clean === 'womens' || clean === 'women western' || clean === 'women outfits') {
    const womenMatches = products.filter(p => {
      const cat = (p.category || '').toLowerCase();
      const sub = (p.subcategory || '').toLowerCase();
      const titleLower = (p.title || '').toLowerCase();
      return (
        cat === 'women_western' ||
        cat === 'women' ||
        /\bwomen('s|s)?\b/.test(`${sub} ${titleLower}`)
      );
    });
    if (womenMatches.length > 0) return womenMatches;
  }

  // Exact subcategory badge click match
  const exactSubMatches = products.filter(
    p => normalizeSearchTerm(p.subcategory || '') === clean
  );
  if (exactSubMatches.length > 0) {
    return exactSubMatches;
  }

  // 9. General multi-token fuzzy search
  const queryTokens = clean.split(/\s+/).filter(Boolean);
  const strictMatches = products.filter(p => {
    const catNormalized = (p.category || '').replace(/[_-]+/g, ' ');
    const searchableText = `${p.sku || ''} ${p.cjSku || ''} ${p.supplierSku || ''} ${p.title} ${p.category} ${catNormalized} ${p.subcategory} ${p.brand || ''} ${p.fabric || ''} ${p.description || ''} ${p.colors?.join(' ') || ''}`.toLowerCase();
    return queryTokens.every(tok => tokenMatchesText(searchableText, tok));
  });

  if (strictMatches.length > 0) return strictMatches;

  // Fallback to partial matches
  return products.filter(p => {
    const catNormalized = (p.category || '').replace(/[_-]+/g, ' ');
    const searchableText = `${p.sku || ''} ${p.cjSku || ''} ${p.supplierSku || ''} ${p.title} ${p.category} ${catNormalized} ${p.subcategory} ${p.brand || ''}`.toLowerCase();
    return queryTokens.some(tok => tokenMatchesText(searchableText, tok));
  });
}
