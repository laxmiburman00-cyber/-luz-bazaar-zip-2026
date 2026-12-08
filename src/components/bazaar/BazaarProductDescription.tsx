import React, { useState, useMemo } from 'react';
import { Package, Ruler, Info, Sparkles, Check, ChevronDown, ChevronUp } from 'lucide-react';

interface ParsedProductDetails {
  overview: string[];
  specs: Array<{ key: string; value: string }>;
  notes: string[];
  packingList: string;
  sizeChartImages: string[];
  additionalImages: string[];
}

export function sanitizeCustomerProductText(rawLine?: string): string {
  if (!rawLine) return '';
  let text = rawLine
    // Remove "(#CJ...)" or "(SKU ...)" or standalone CJ/SKU supplier codes
    .replace(/\(\s*#?(?:CJ[A-Z0-9-]{4,}|SKU[:\s#-]*[A-Z0-9-]+)\s*\)/gi, '')
    .replace(/\bSKU\s*[:#-]?\s*[A-Z0-9-]{4,}\b\.?/gi, '')
    .replace(/#?CJ[A-Z0-9-]{6,}\b\.?/gi, '')
    // Remove supplier / marketplace / dropshipping phrasing
    .replace(/\bSourced directly via\s+CJ\s*Dropshipping[^.]*\.?/gi, '')
    .replace(/\bAuthentic\s+CJ\s*Dropshipping\s+(?:outfit|premium\s+denim\s+trousers|casual\s+button-down\s+shirt|direct\s+factory\s+outfit|streetwear\s+cotton\s+t-shirt|outerwear\s+jacket|cozy\s+fleece\s+hoodie|product|item|collection)?/gi, (m) => {
      const nounMatch = m.match(/(premium\s+denim\s+trousers|casual\s+button-down\s+shirt|streetwear\s+cotton\s+t-shirt|outerwear\s+jacket|cozy\s+fleece\s+hoodie)/i);
      return nounMatch ? nounMatch[1] : '';
    })
    .replace(/\bCJ\s*Dropshipping(?:\s+Official\s+API|\s+Global\s+Warehouse)?\b/gi, '')
    .replace(/\bCJ\s*Direct(?:\s+Fashion|\s+Streetwear|\s+Athleisure)?\b/gi, '')
    .replace(/\b(?:Cross-Border\s+European\s+And\s+American|Independent\s+Website|Amazon\s+Hot-Selling|Amazon|AliExpress|Temu|Shein)\b/gi, '')
    .replace(/\b\d{4}\s+(?=[A-Za-z])/g, (match) => {
      // Preserve valid years like 2026 only when meaningful, strip 4-digit model prefixes like "7771 Black"
      const num = parseInt(match.trim(), 10);
      return num >= 2020 && num <= 2030 ? match : '';
    })
    .replace(/\s*[—–-]\s*(?=[.,;]|$)/g, '')
    .replace(/^[—–\-:,.\s]+/, '')
    .replace(/\s+\.\s+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text || text.length < 3) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function cleanDescriptionText(rawHtml?: string): string {
  if (!rawHtml) return '';
  const stripped = rawHtml
    .replace(/<img[^>]*>/gi, ' ')
    .replace(/<br\s*[\/]?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<\/div>/gi, ' ')
    .replace(/<\/li>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return sanitizeCustomerProductText(stripped);
}

export function parseProductDescription(rawHtml?: string): ParsedProductDetails {
  if (!rawHtml) {
    return {
      overview: [],
      specs: [],
      notes: [],
      packingList: '',
      sizeChartImages: [],
      additionalImages: []
    };
  }

  // Extract all img srcs
  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  const allImages: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = imgRegex.exec(rawHtml)) !== null) {
    if (m[1] && !allImages.includes(m[1])) {
      allImages.push(m[1]);
    }
  }

  // Size chart detection: usually first image or image containing size chart keywords
  const sizeChartImages: string[] = [];
  const additionalImages: string[] = [];
  allImages.forEach(imgUrl => {
    const isSize = imgUrl.toLowerCase().includes('size') ||
      imgUrl.toLowerCase().includes('chart') ||
      imgUrl.toLowerCase().includes('table') ||
      imgUrl.toLowerCase().includes('measurement');
    if (isSize && sizeChartImages.length === 0) {
      sizeChartImages.push(imgUrl);
    } else if (sizeChartImages.length === 0 && allImages.length > 0) {
      sizeChartImages.push(imgUrl);
    } else {
      additionalImages.push(imgUrl);
    }
  });

  // Convert HTML to clean text with line preservation
  const text = rawHtml
    .replace(/<img[^>]*>/gi, '\n')
    .replace(/<br\s*[\/]?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  const rawLines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const specs: Array<{ key: string; value: string }> = [];
  const overview: string[] = [];
  const notes: string[] = [];
  let packingList = '';

  let currentSection: 'overview' | 'specs' | 'notes' | 'packing' | 'images' = 'overview';

  const isBannedSpecKey = (key: string, val: string) => {
    const combined = `${key} ${val}`.toLowerCase();
    return /suggested retail|origin|sku|supplier|cj\s*dropship|cj\s*direct|warehouse|dropship/.test(combined);
  };

  for (const line of rawLines) {
    const lower = line.toLowerCase();

    if (lower.startsWith('overview:') || lower === 'overview') {
      currentSection = 'overview';
      const rest = sanitizeCustomerProductText(line.replace(/^overview:?/i, '').trim());
      if (rest) overview.push(rest);
      continue;
    }
    if (
      lower.startsWith('product information') ||
      lower.startsWith('product_information') ||
      lower.startsWith('specifications') ||
      lower.startsWith('product details')
    ) {
      currentSection = 'specs';
      const colonIdx = line.indexOf(':');
      if (colonIdx !== -1) {
        const rest = line.slice(colonIdx + 1).trim();
        if (rest && rest.includes(':')) {
          const parts = rest.split(':');
          const k = parts[0].trim();
          const v = sanitizeCustomerProductText(parts.slice(1).join(':').trim());
          if (v && !isBannedSpecKey(k, v)) specs.push({ key: k, value: v });
        } else if (rest) {
          const clean = sanitizeCustomerProductText(rest);
          if (clean) overview.push(clean);
        }
      }
      continue;
    }
    if (
      lower.startsWith('size information') ||
      lower.startsWith('size:') ||
      lower.startsWith('note:') ||
      lower.startsWith('notes:')
    ) {
      currentSection = 'notes';
      const rest = sanitizeCustomerProductText(line.replace(/^(size information:?|size:?|note:?|notes:?)/i, '').trim());
      if (rest) notes.push(rest);
      continue;
    }
    if (lower.startsWith('packing list:') || lower.startsWith('package contains:')) {
      currentSection = 'packing';
      const rest = sanitizeCustomerProductText(line.replace(/^(packing list:?|package contains:?)/i, '').trim());
      if (rest) packingList = rest;
      continue;
    }
    if (lower.startsWith('product image:') || lower.startsWith('product images:')) {
      currentSection = 'images';
      continue;
    }

    if (currentSection === 'packing') {
      const cleanPack = sanitizeCustomerProductText(line);
      if (cleanPack) packingList = packingList ? `${packingList}, ${cleanPack}` : cleanPack;
    } else if (currentSection === 'notes') {
      if (!/^\d+$/.test(line) && line.length > 2) {
        const cleanNote = sanitizeCustomerProductText(line);
        if (cleanNote) notes.push(cleanNote);
      }
    } else if (line.includes(':') && line.indexOf(':') < 40) {
      const parts = line.split(':');
      const k = parts[0].trim();
      const v = sanitizeCustomerProductText(parts.slice(1).join(':').trim());
      if (v && !isBannedSpecKey(k, v)) {
        specs.push({ key: k, value: v });
      }
    } else {
      const cleanBullet = sanitizeCustomerProductText(line);
      if (cleanBullet) overview.push(cleanBullet);
    }
  }

  return {
    overview,
    specs,
    notes,
    packingList,
    sizeChartImages,
    additionalImages
  };
}

interface BazaarProductDescriptionProps {
  description?: string;
  fabric?: string;
  category?: string;
  title?: string;
}

export const BazaarProductDescription: React.FC<BazaarProductDescriptionProps> = ({
  description,
  fabric,
  category,
  title
}) => {
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  const [showSizeChart, setShowSizeChart] = useState(false);

  const parsed = useMemo(() => parseProductDescription(description), [description]);

  // Clean fabric string if it was stringified array e.g. '["Cloth", "Leather"]'
  const formattedFabric = useMemo(() => {
    if (!fabric) return null;
    try {
      if (fabric.startsWith('[') && fabric.endsWith(']')) {
        const parsedArr = JSON.parse(fabric);
        if (Array.isArray(parsedArr)) return sanitizeCustomerProductText(parsedArr.join(', '));
      }
    } catch {
      // fallback
    }
    return sanitizeCustomerProductText(fabric.replace(/[\[\]"']/g, '').trim()) || null;
  }, [fabric]);

  const highlightBullets = useMemo(() => {
    if (parsed.overview.length > 0) {
      return parsed.overview.slice(0, 6);
    }
    const text = `${title || ''} ${category || ''}`.toLowerCase();
    const fallbackHighlights: string[] = [];
    if (formattedFabric) {
      fallbackHighlights.push(`Crafted from comfortable ${formattedFabric} for everyday wear`);
    }
    if (/\b(shoe|sneaker|boot|sandal|slipper|loafer|footwear)\b/i.test(text)) {
      fallbackHighlights.push('Cushioned insole with durable anti-slip sole for all-day grip');
      fallbackHighlights.push('Breathable upper construction for lightweight walking comfort');
    } else if (/\b(jean|denim|pant|trouser|jogger)\b/i.test(text)) {
      fallbackHighlights.push('Reinforced stitching with comfortable tailored waistband and classic pockets');
      fallbackHighlights.push('Soft breathable finish designed for versatile casual and smart styling');
    } else {
      fallbackHighlights.push('Precision tailored seams with soft skin-friendly finish');
      fallbackHighlights.push('Colorfast construction designed for lasting comfort and easy care');
    }
    return fallbackHighlights;
  }, [parsed.overview, title, category, formattedFabric]);

  const visibleSpecs = showAllSpecs ? parsed.specs : parsed.specs.slice(0, 6);

  return (
    <div className="space-y-3 pt-1">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-violet-600" />
          <span>Product Details</span>
        </h4>
        {parsed.sizeChartImages.length > 0 && (
          <button
            type="button"
            onClick={() => setShowSizeChart(!showSizeChart)}
            className="text-[11px] font-bold text-violet-600 hover:text-violet-800 flex items-center gap-1 cursor-pointer"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{showSizeChart ? 'Hide Size Guide' : 'Size Guide'}</span>
          </button>
        )}
      </div>

      {/* Overview Highlights (Clean customer-facing highlights, zero supplier/SKU text) */}
      {highlightBullets.length > 0 && (
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-slate-500" />
            <span>Highlights</span>
          </div>
          <ul className="space-y-1">
            {highlightBullets.map((bullet, idx) => (
              <li key={idx} className="text-xs text-slate-600 flex items-start gap-1.5 leading-snug">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-600 mt-1.5 shrink-0" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Specifications Grid */}
      {parsed.specs.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-700">Specifications</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {visibleSpecs.map((item, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between text-xs"
              >
                <span className="text-slate-500 font-medium capitalize">{item.key}:</span>
                <span className="text-slate-900 font-semibold text-right ml-2 truncate max-w-[55%]">
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          {parsed.specs.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllSpecs(!showAllSpecs)}
              className="text-[11px] font-bold text-violet-700 hover:text-violet-900 flex items-center gap-1 mt-1 cursor-pointer"
            >
              <span>{showAllSpecs ? 'Show Less Specs' : `View All (${parsed.specs.length}) Specs`}</span>
              {showAllSpecs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      )}

      {/* Fabric / Material Tag */}
      {formattedFabric && (
        <div className="text-xs text-slate-700 bg-amber-50/70 border border-amber-200/80 px-3 py-2 rounded-xl flex items-center justify-between">
          <span className="font-medium text-amber-900">Fabric & Material:</span>
          <span className="font-bold text-amber-950">{formattedFabric}</span>
        </div>
      )}

      {/* Package Contents */}
      {parsed.packingList && (
        <div className="text-xs bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl flex items-center gap-2">
          <Package className="w-3.5 h-3.5 text-slate-600 shrink-0" />
          <span className="text-slate-600 font-medium">Package Contents:</span>
          <span className="text-slate-900 font-bold">{parsed.packingList}</span>
        </div>
      )}

      {/* Size Chart Image (Cleanly embedded without raw HTML code) */}
      {showSizeChart && parsed.sizeChartImages.length > 0 && (
        <div className="bg-slate-50 border border-violet-200 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-violet-900">
            <span className="flex items-center gap-1">
              <Ruler className="w-3.5 h-3.5 text-violet-600" />
              <span>Official Size & Fit Guide</span>
            </span>
            <button
              type="button"
              onClick={() => setShowSizeChart(false)}
              className="text-slate-400 hover:text-slate-700 text-xs"
            >
              Close
            </button>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 p-2 overflow-hidden flex justify-center">
            <img
              src={parsed.sizeChartImages[0]}
              alt="Size Chart Guide"
              className="max-h-72 object-contain rounded"
              loading="lazy"
            />
          </div>
          <p className="text-[11px] text-slate-500 italic text-center">
            Measure chest/waist/length in centimeters according to this size chart.
          </p>
        </div>
      )}

      {/* Size/Fit Tips Note */}
      {parsed.notes.length > 0 && (
        <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-2.5">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Fit & Sizing Tips
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {parsed.notes[parsed.notes.length - 1]}
          </p>
        </div>
      )}
    </div>
  );
};
