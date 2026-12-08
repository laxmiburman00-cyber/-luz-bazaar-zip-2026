import { BazaarProduct } from '../data/bazaarProducts';

export type ProductKind = 'shoes' | 'accessory' | 'outfit';

export const STANDARD_INDIAN_SHOE_SIZES = ['6', '7', '8', '9', '10', '11'];
export const STANDARD_OUTFIT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

const FOOTWEAR_REGEX =
  /\b(shoe|shoes|sneaker|sneakers|footwear|boot|boots|sandal|sandals|slipper|slippers|loafer|loafers|trainer|trainers|jutti|mojri|heel|heels|wedge|wedges|flip[\s-]?flop|flip[\s-]?flops|mesh surface)\b/i;

const ACCESSORY_REGEX =
  /\b(handbag|backpack|wallet|belt|watch|watches|jewel|jewellery|jewelry|earring|necklace|bracelet|bangle|electronics|earbud|headphone|speaker|charger|lipstick|serum|perfume|lotion|cream|cookware|toy)\b/i;

export function isFootwearProduct(product?: Partial<BazaarProduct> | null): boolean {
  if (!product) return false;
  const combined = `${product.category || ''} ${product.subcategory || ''} ${product.title || ''}`;
  return FOOTWEAR_REGEX.test(combined);
}

export function getProductKind(product?: Partial<BazaarProduct> | null): ProductKind {
  if (!product) return 'outfit';
  if (isFootwearProduct(product)) return 'shoes';
  const combined = `${product.category || ''} ${product.subcategory || ''} ${product.title || ''}`;
  if (ACCESSORY_REGEX.test(combined)) return 'accessory';
  return 'outfit';
}

export function getProductDisplayLabels(product?: Partial<BazaarProduct> | null) {
  const kind = getProductKind(product);

  if (kind === 'shoes') {
    return {
      kind,
      noun: 'Shoes',
      singularNoun: 'Shoe',
      step1Title: 'Step 1: Select Shoe Size & Quantity',
      step1Subtitle: 'Choose your perfect shoe size',
      colorLabel: 'Select Shoe Color',
      sizeLabel: 'Select Shoe Size',
      fitHint: 'UK / India Shoe Size (7, 8, 9, 10...)',
      sizeChartTitle: 'Shoe Size Guide',
      angleHeading: '5 Angle Views of these Shoes:',
      angleLabels: [
        'Side Profile',
        'Upper & Lace Detail',
        'Midsole & Cushion',
        'Sole & Heel Grip',
        'On-Foot Look',
      ],
      fallbackSubcategory: 'Trending Shoes',
      cartToastItem: 'shoes',
    };
  }

  if (kind === 'accessory') {
    return {
      kind,
      noun: 'Product',
      singularNoun: 'Product',
      step1Title: 'Step 1: Select Option & Quantity',
      step1Subtitle: 'Choose your preferred option',
      colorLabel: 'Select Color',
      sizeLabel: 'Select Size / Variant',
      fitHint: 'Standard Specification',
      sizeChartTitle: 'Size Guide',
      angleHeading: '5 Angle Views of this Product:',
      angleLabels: ['Front View', 'Detail View', 'Side View', 'Close-up', 'Styled View'],
      fallbackSubcategory: 'Trending Item',
      cartToastItem: 'item',
    };
  }

  return {
    kind,
    noun: 'Outfit',
    singularNoun: 'Outfit',
    step1Title: 'Step 1: Select Outfit Size & Quantity',
    step1Subtitle: 'Choose your perfect outfit size',
    colorLabel: 'Select Outfit Color',
    sizeLabel: 'Select Outfit Size',
    fitHint: 'Standard Indian Fit',
    sizeChartTitle: 'Size Chart',
    angleHeading: '5 Angle Views of this Outfit:',
    angleLabels: [
      'Front Look',
      'Back Look',
      'Side Look',
      'Neckline & Details',
      'Fabric Close-up',
    ],
    fallbackSubcategory: 'Trending Outfit',
    cartToastItem: 'outfit',
  };
}

export function normalizeProductSizes(product?: Partial<BazaarProduct> | null): string[] {
  const kind = getProductKind(product);
  const rawSizes = Array.isArray(product?.sizes)
    ? product!.sizes.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  if (kind === 'shoes') {
    const cleaned = rawSizes
      .map((s) => s.replace(/^(size|uk|ind|india)\s*/i, '').trim())
      .filter(Boolean);

    // If sizes are already valid UK/India shoe numbers (5..12)
    const indianShoeNums = cleaned.filter((s) => /^(?:[5-9]|1[0-2])$/.test(s));
    if (indianShoeNums.length >= 3) {
      return Array.from(new Set(indianShoeNums));
    }

    // Otherwise (EU 38-49, Size39, or clothing S/M/L mistakenly attached), standardize to UK/India shoe sizes including 7, 8, 9, 10
    return [...STANDARD_INDIAN_SHOE_SIZES];
  }

  if (rawSizes.length > 0) {
    return rawSizes.map((s) => s.replace(/^size\s*/i, '').trim() || s);
  }

  if (kind === 'accessory') {
    return ['Free Size'];
  }

  return ['Free Size', ...STANDARD_OUTFIT_SIZES];
}

export function getDefaultSizeForProduct(
  product?: Partial<BazaarProduct> | null,
  preferredSize?: string
): string {
  const sizes = normalizeProductSizes(product);
  if (preferredSize && sizes.includes(preferredSize)) {
    return preferredSize;
  }
  if (isFootwearProduct(product)) {
    if (sizes.includes('7')) return '7';
    if (sizes.includes('8')) return '8';
    return sizes[0] || '7';
  }
  if (sizes.includes('M')) return 'M';
  return sizes[0] || 'Free Size';
}
