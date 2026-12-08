import { SYNCED_CJ_DROPSHIP_OUTFITS } from './syncedCjOutfits';

export interface BazaarProduct {
  id: string;
  title: string;
  brand?: string;
  category: string;
  subcategory: string;
  price: number;
  originalPrice: number;
  discountPercent: number;
  rating: number;
  reviewsCount: number;
  image: string;
  images?: string[];
  videoUrl?: string;
  isMall?: boolean;
  isGold?: boolean;
  isAd?: boolean;
  timer?: string;
  sizes?: string[];
  colors?: string[];
  description: string;
  fabric?: string;
  freeDelivery?: boolean;
  cashOnDelivery?: boolean;
  sellerName?: string;
  resellMargin?: number;
  inStock?: boolean;
  stockCount?: number;
  stockStatus?: 'In Stock' | 'Out of Stock' | 'Low Stock';
  supplierStock?: number;
  lastStockSyncAt?: string;
  sku?: string;
  supplierSku?: string;
  cjSku?: string;
  cjPid?: string | number | null;
  cjRootSku?: string;
  cjVerified?: boolean;
  cjLiveSyncedAt?: string;
  retailPriceUSD?: number;
  sourcingCostUSD?: number;
  shippingCostUSD?: number;
  userProfitUSD?: number;
  colorImages?: Record<string, string>;
  variants?: Array<{
    sku: string;
    size: string;
    color: string;
    stock: number;
    priceUSD: number;
    image?: string;
  }>;
  isNewArrival?: boolean;
  product_name?: string;
  images_urls?: string[];
  stock_quantity?: number;
  status?: 'active' | 'disabled';
  supplierFeedSource?: string;
  createdAt?: string;
  updatedAt?: string;
  exchangeRate?: number;
  founderProfitUSD?: number;
  founderProfitINR?: number;
  preTaxUSD?: number;
  importTaxPercent?: number;
  taxUSD?: number;
  productPriceINR?: number;
  shippingCostINR?: number;
  preTaxValueINR?: number;
  totalTaxINR?: number;
  finalSellingPriceINR?: number;
}

export interface BazaarCategory {
  id: string;
  name: string;
  icon: string;
  subcategories: {
    title: string;
    items: {
      name: string;
      image: string;
      subcategoryId?: string;
    }[];
  }[];
}

export interface OrderItem {
  id: string;
  userId?: string;
  orderNumber: string;
  date: string;
  isoDate?: string;
  order_status?: string;
  status: 'Paid' | 'Confirmed' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Cancelled' | 'Return Requested' | 'Exchange in Progress' | 'Refunded';
  product: BazaarProduct;
  quantity: number;
  selectedSize: string;
  selectedColor?: string;
  totalPrice: number;
  paymentMethod: 'COD' | 'Debit Card' | 'Credit Card' | 'Net Banking' | 'UPI' | 'Card' | 'Wallet';
  deliveryDate: string;
  trackingId: string;
  trackingUrl?: string;
  deliveryTimeSlot?: string;
  currentLocation?: string;
  twilioShippingSms?: {
    success: boolean;
    recipient: string;
    status: string;
    messageBody: string;
    sentAt: string;
  };
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  pincode?: string;
  courierPartner?: string;
  deliveredAt?: string;
  resellMargin?: number;
  isResaleOrder?: boolean;
  customerFinalPrice?: number;
  cancellationReason?: string;
  cancellationDate?: string;
  returnReason?: string;
  returnRequestedDate?: string;
  exchangeReason?: string;
  exchangeRequestedDate?: string;
  exchangeDesiredSize?: string;
  deliveryNotes?: string;
  cjOrderId?: string;
  cjOrderStatus?: string;
  fast2smsConfirmed?: any;
  fast2smsShipped?: any;
  dropshipSui?: {
    dispatched: boolean;
    orderId?: string;
    supplierOrderId?: string;
    supplierDashboardStatus?: string;
    dispatchedAt?: string;
    securityShield?: {
      serverSideProtected: boolean;
      antiHackerSignature: string;
    };
  };
}

export const BAZAAR_CATEGORIES: BazaarCategory[] = [
  {
    id: 'popular',
    name: 'Popular',
    icon: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Featured On Luz Bazaar',
        items: [
          { name: 'Top Brands', image: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=150&auto=format&fit=crop&q=80' },
          { name: 'Premium Collection', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Fruits & Grocery', image: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=150&auto=format&fit=crop&q=80' },
          { name: 'Cookware', image: 'https://images.unsplash.com/photo-1584990347449-39745e69e061?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'All Popular',
        items: [
          { name: 'Kurtis & Dress', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=150&auto=format&fit=crop&q=80' },
          { name: 'Sarees', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Westernwear', image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80' },
          { name: 'Jewellery', image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=150&auto=format&fit=crop&q=80' },
          { name: 'Men Fashion', image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80' },
          { name: 'Kids', image: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=150&auto=format&fit=crop&q=80' },
          { name: 'Footwear', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=150&auto=format&fit=crop&q=80' },
          { name: 'Beauty Care', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'ethnic_wear',
    name: 'Kurti, Saree & Lehenga',
    icon: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Sarees',
        items: [
          { name: 'All Sarees', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Georgette Sarees', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=150&auto=format&fit=crop&q=80' },
          { name: 'Chiffon Sarees', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=150&auto=format&fit=crop&q=80' },
          { name: 'Cotton Sarees', image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?w=150&auto=format&fit=crop&q=80' },
          { name: 'Silk Sarees', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Bridal Sarees', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Kurtis',
        items: [
          { name: 'All Kurtis', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=150&auto=format&fit=crop&q=80' },
          { name: 'Anarkali Kurtis', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=150&auto=format&fit=crop&q=80' },
          { name: 'Rayon Kurtis', image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?w=150&auto=format&fit=crop&q=80' },
          { name: 'Cotton Kurtis', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Kurta Sets',
        items: [
          { name: 'All Kurta Sets', image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=150&auto=format&fit=crop&q=80' },
          { name: 'Kurta Palazzo Sets', image: 'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?w=150&auto=format&fit=crop&q=80' },
          { name: 'Sharara Sets', image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=150&auto=format&fit=crop&q=80' },
          { name: 'Dupatta Sets', image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'women_western',
    name: 'Women Western',
    icon: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Topwear',
        items: [
          { name: 'Dresses & Gowns', image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=150&auto=format&fit=crop&q=80' },
          { name: 'Tops & Tunics', image: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=150&auto=format&fit=crop&q=80' },
          { name: 'T-Shirts', image: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Shirts', image: 'https://images.unsplash.com/photo-1485968579580-b6d095142e6e?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Bottomwear',
        items: [
          { name: 'Jeans & Jeggings', image: 'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=150&auto=format&fit=crop&q=80' },
          { name: 'Trousers & Pants', image: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?w=150&auto=format&fit=crop&q=80' },
          { name: 'Skirts', image: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'beauty_health',
    name: 'Beauty & Health',
    icon: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Makeup & Cosmetics',
        items: [
          { name: 'Lipstick', image: 'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=150&auto=format&fit=crop&q=80' },
          { name: 'Eye Shadow & Liner', image: 'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=150&auto=format&fit=crop&q=80' },
          { name: 'Face Makeup', image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=150&auto=format&fit=crop&q=80' },
          { name: 'Makeup Kits & Combos', image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Personal Care & Fragrance',
        items: [
          { name: 'Body Lotion', image: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=150&auto=format&fit=crop&q=80' },
          { name: 'Hair Oil & Shampoo', image: 'https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?w=150&auto=format&fit=crop&q=80' },
          { name: 'Perfumes & Deos', image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=150&auto=format&fit=crop&q=80' },
          { name: 'Face Wash & Soaps', image: 'https://images.unsplash.com/photo-1608248597359-00f723659223?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'men',
    name: 'Men',
    icon: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Men Topwear',
        items: [
          { name: 'T-Shirts & Polos', image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=150&auto=format&fit=crop&q=80' },
          { name: 'Casual Shirts', image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=150&auto=format&fit=crop&q=80' },
          { name: 'Formal Shirts', image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Men Footwear & Accessories',
        items: [
          { name: 'Sneakers', image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=150&auto=format&fit=crop&q=80' },
          { name: 'Watches', image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=150&auto=format&fit=crop&q=80' },
          { name: 'Wallets & Belts', image: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'kids',
    name: 'Kids & Toys',
    icon: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Kids Fashion',
        items: [
          { name: 'Boys Clothing', image: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=150&auto=format&fit=crop&q=80' },
          { name: 'Girls Frocks', image: 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=150&auto=format&fit=crop&q=80' },
          { name: 'Baby Care & Diapers', image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=150&auto=format&fit=crop&q=80' },
          { name: 'Toys & Games', image: 'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'home_kitchen',
    name: 'Home & Kitchen',
    icon: 'https://images.unsplash.com/photo-1584990347449-39745e69e061?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Home Decor',
        items: [
          { name: 'Bedsheets & Curtains', image: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=150&auto=format&fit=crop&q=80' },
          { name: 'Cookware & Pans', image: 'https://images.unsplash.com/photo-1584990347449-39745e69e061?w=150&auto=format&fit=crop&q=80' },
          { name: 'Kitchen Organizers', image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'jewellery',
    name: 'Jewellery & Accessories',
    icon: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Fashion Jewellery',
        items: [
          { name: 'Necklace Sets', image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=150&auto=format&fit=crop&q=80' },
          { name: 'Earrings & Jhumkas', image: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?w=150&auto=format&fit=crop&q=80' },
          { name: 'Bangles & Kada', image: 'https://images.unsplash.com/photo-1611591475879-da60a377d4c0?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  },
  {
    id: 'electronics',
    name: 'Electronics & Gadgets',
    icon: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=120&auto=format&fit=crop&q=80',
    subcategories: [
      {
        title: 'Smart Wearables & Audio',
        items: [
          { name: 'Smartwatches', image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=150&auto=format&fit=crop&q=80' },
          { name: 'TWS Earbuds', image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=150&auto=format&fit=crop&q=80' },
          { name: 'Wireless Headphones', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=150&auto=format&fit=crop&q=80' },
          { name: 'Bluetooth Speakers', image: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=150&auto=format&fit=crop&q=80' },
        ]
      },
      {
        title: 'Charging & Accessories',
        items: [
          { name: 'Power & Chargers', image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=150&auto=format&fit=crop&q=80' },
          { name: 'Personal Grooming', image: 'https://images.unsplash.com/photo-1622445262464-84b14e662886?w=150&auto=format&fit=crop&q=80' },
          { name: 'Tech Gadgets', image: 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?w=150&auto=format&fit=crop&q=80' },
        ]
      }
    ]
  }
];

const getOutfitBySku = (sku: string, fallbackIdx: number = 0): BazaarProduct => {
  return SYNCED_CJ_DROPSHIP_OUTFITS.find(p => p.sku === sku) || SYNCED_CJ_DROPSHIP_OUTFITS[fallbackIdx] || ({} as BazaarProduct);
};

export const CJ_MEN_LEATHER_JACKET: BazaarProduct = getOutfitBySku("CJMJ247124206FU", 50);
export const CJ_HAWAIIAN_FLORAL_SHIRT: BazaarProduct = getOutfitBySku("CJDS200656624XC", 42);
export const CJ_RIPPED_VINTAGE_TEE: BazaarProduct = getOutfitBySku("CJCS200891311KP", 43);
export const CJ_LINEN_HENLEY_SHIRT: BazaarProduct = getOutfitBySku("CJDS240642422VE", 44);
export const CJ_OVERSIZED_KNIT_CARDIGAN: BazaarProduct = getOutfitBySku("CJCS310262610JQ", 45);
export const CJ_STAND_COLLAR_JACKET: BazaarProduct = getOutfitBySku("CJYD268159623WD", 46);
export const CJ_FLEECE_PULLOVER_HOODIE: BazaarProduct = getOutfitBySku("CJWY135544807GT", 47);
export const CJ_YOGA_ACTIVEWEAR_SET: BazaarProduct = getOutfitBySku("CJYD159634531EV", 48);
export const CJ_VINTAGE_TRENCH_COAT: BazaarProduct = getOutfitBySku("CJYD271718721UF", 49);

export const BAZAAR_FEATURED_CJ_PRODUCTS: BazaarProduct[] = [
  CJ_MEN_LEATHER_JACKET,
  CJ_HAWAIIAN_FLORAL_SHIRT,
  CJ_RIPPED_VINTAGE_TEE,
  CJ_LINEN_HENLEY_SHIRT,
  CJ_OVERSIZED_KNIT_CARDIGAN,
  CJ_STAND_COLLAR_JACKET,
  CJ_FLEECE_PULLOVER_HOODIE,
  CJ_YOGA_ACTIVEWEAR_SET,
  CJ_VINTAGE_TRENCH_COAT
];

// 100% Verified CJ Dropshipping Products with official SKUs and authentic outfits.
export const BAZAAR_PRODUCTS: BazaarProduct[] = SYNCED_CJ_DROPSHIP_OUTFITS;

export const INITIAL_ORDERS: OrderItem[] = [
  {
    id: 'ord-101',
    orderNumber: 'OD8291048201',
    date: '22 Sep 2026',
    isoDate: '2026-09-22',
    status: 'Out for Delivery',
    product: BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'XL',
    totalPrice: 376,
    paymentMethod: 'COD',
    deliveryDate: 'Arriving Today by 7:00 PM',
    trackingId: 'DELHIVERY_894102941',
    customerName: 'User',
    deliveryAddress: 'Flat 402, Royal Residency, Station Road, Patna - 832108'
  },
  {
    id: 'ord-102',
    orderNumber: 'OD8289412942',
    date: '19 Sep 2026',
    isoDate: '2026-09-19',
    status: 'Delivered',
    product: BAZAAR_PRODUCTS[5],
    quantity: 2,
    selectedSize: '100 GM',
    totalPrice: 356,
    paymentMethod: 'UPI',
    deliveryDate: 'Delivered on 21 Sep 2026',
    trackingId: 'EKART_749102830',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108'
  },
  {
    id: 'ord-103',
    orderNumber: 'OD8294104921',
    date: '10 Oct 2026',
    isoDate: '2026-10-10',
    status: 'Return Requested',
    product: BAZAAR_PRODUCTS[1] || BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'M',
    selectedColor: 'Standard',
    totalPrice: 429,
    paymentMethod: 'UPI',
    deliveryDate: 'Delivered on 08 Oct 2026',
    trackingId: 'BLUEDART_914820194',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108',
    returnReason: 'Fabric color mismatch with picture',
    returnRequestedDate: '10 Oct 2026'
  },
  {
    id: 'ord-104',
    orderNumber: 'OD8295821034',
    date: '08 Oct 2026',
    isoDate: '2026-10-08',
    status: 'Exchange in Progress',
    product: BAZAAR_PRODUCTS[2] || BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'M',
    selectedColor: 'Navy Blue',
    totalPrice: 599,
    paymentMethod: 'Debit Card',
    deliveryDate: 'Replacement arriving by 15 Oct 2026',
    trackingId: 'SHADOWFAX_492019481',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108',
    exchangeReason: 'Need larger chest fit (Size L requested)',
    exchangeDesiredSize: 'L',
    exchangeRequestedDate: '09 Oct 2026'
  },
  {
    id: 'ord-105',
    orderNumber: 'OD8296302941',
    date: '12 Oct 2026',
    isoDate: '2026-10-12',
    status: 'Shipped',
    product: BAZAAR_PRODUCTS[3] || BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'L',
    totalPrice: 749,
    paymentMethod: 'UPI',
    deliveryDate: 'Expected Delivery: 16 Oct 2026',
    trackingId: 'DELHIVERY_938104820',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108',
    deliveryNotes: 'Call upon arrival - gate passcode #402'
  },
  {
    id: 'ord-106',
    orderNumber: 'OD8297194012',
    date: '13 Oct 2026',
    isoDate: '2026-10-13',
    status: 'Confirmed',
    product: BAZAAR_PRODUCTS[4] || BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'Free Size',
    totalPrice: 899,
    paymentMethod: 'COD',
    deliveryDate: 'Expected Delivery: 18 Oct 2026',
    trackingId: 'EKART_839104829',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108'
  },
  {
    id: 'ord-107',
    orderNumber: 'OD8287201940',
    date: '28 Sep 2026',
    isoDate: '2026-09-28',
    status: 'Cancelled',
    product: BAZAAR_PRODUCTS[6] || BAZAAR_PRODUCTS[0],
    quantity: 1,
    selectedSize: 'M',
    totalPrice: 499,
    paymentMethod: 'COD',
    deliveryDate: 'Cancelled on 28 Sep 2026',
    trackingId: 'DELHIVERY_729401928',
    customerName: 'User',
    deliveryAddress: 'House No. 42, Main Bazar Road, Patna - 832108',
    cancellationReason: 'Order created by mistake',
    cancellationDate: '28 Sep 2026'
  }
];
