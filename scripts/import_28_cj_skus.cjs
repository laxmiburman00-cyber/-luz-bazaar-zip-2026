const fs = require('fs');
const path = require('path');

const EXCHANGE_RATE = 84.50;
const FOUNDER_PROFIT_USD = 3.50;
const FOUNDER_PROFIT_INR = 295.75;
const TAX_RATE = 0.4210;

function computePricing(sourcingCostUSD, shippingCostUSD) {
  const productPriceINR = Number((sourcingCostUSD * EXCHANGE_RATE).toFixed(2));
  const shippingCostINR = Number((shippingCostUSD * EXCHANGE_RATE).toFixed(2));
  const preTaxValueINR = Number((productPriceINR + shippingCostINR + FOUNDER_PROFIT_INR).toFixed(2));
  const totalTaxINR = Number((preTaxValueINR * TAX_RATE).toFixed(2));
  const finalSellingPriceINR = Number((preTaxValueINR + totalTaxINR).toFixed(2));
  const retailPriceUSD = Number((finalSellingPriceINR / EXCHANGE_RATE).toFixed(2));
  const preTaxUSD = Number(((productPriceINR + shippingCostINR + FOUNDER_PROFIT_INR) / EXCHANGE_RATE).toFixed(2));
  const taxUSD = Number((totalTaxINR / EXCHANGE_RATE).toFixed(2));

  return {
    exchangeRate: EXCHANGE_RATE,
    sourcingCostUSD,
    shippingCostUSD,
    userProfitUSD: FOUNDER_PROFIT_USD,
    founderProfitUSD: FOUNDER_PROFIT_USD,
    founderProfitINR: FOUNDER_PROFIT_INR,
    preTaxUSD,
    importTaxPercent: 42.10,
    taxUSD,
    productPriceINR,
    shippingCostINR,
    preTaxValueINR,
    totalTaxINR,
    finalSellingPriceINR,
    price: Math.round(finalSellingPriceINR),
    retailPriceUSD,
    originalPrice: Math.round(finalSellingPriceINR * 1.55),
    discountPercent: 35
  };
}

const NEW_28_SKUS = [
  // --- BATCH 1: Apparel & Accessories ---
  {
    sku: 'CJJH105978719SH',
    title: 'Vintage Emerald Signet Ring & Titanium Cuban Chain Set',
    category: 'accessories',
    subcategory: 'Jewelry & Rings',
    sourcingUSD: 5.60,
    shippingUSD: 4.80,
    image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['7', '8', '9', '10', '11'],
    colors: ['Vintage Gold', 'Silver Chrome'],
    fabric: 'Titanium Steel & Lab-Grown Emerald Inlay (Tarnish-Proof)',
    description: 'Men\'s heavy-gauge vintage emerald signet ring with matching 7mm titanium steel Cuban link chain. Waterproof, sweatproof, and hypoallergenic.'
  },
  {
    sku: 'CJDS205591039MN',
    title: 'Men\'s Retro Waffle-Knit Textured Resort Polo Shirt',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 7.80,
    shippingUSD: 5.40,
    image: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Cream Oatmeal', 'Sage Green', 'Midnight Navy'],
    fabric: '100% Breathable Combed Cotton Waffle Knit',
    description: 'Men\'s luxury textured waffle-knit resort polo featuring an open spread collar, ribbed cuffs, and soft drape for smart casual summer styling.'
  },
  {
    sku: 'CJDS205533921UF',
    title: 'Men\'s Bohemian Jacquard Geometric Knit Camp Collar Shirt',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 8.40,
    shippingUSD: 5.60,
    image: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Desert Sand', 'Olive Earth', 'Mocha Brown'],
    fabric: 'Soft Cotton-Linen Jacquard Weave',
    description: 'Retro geometric jacquard woven button-down shirt with classic camp collar and wooden buttons. Premium breathable fabric for humid climates.'
  },
  {
    sku: 'CJDS201670008HS',
    title: 'Men\'s Vintage Washed Slub Cotton Henley Pullover Shirt',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 7.20,
    shippingUSD: 5.20,
    image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Washed Olive', 'Slate Charcoal', 'Ecru White'],
    fabric: 'Heavyweight 220 GSM Slub Raw Cotton',
    description: 'Rugged vintage enzyme-washed 3-button Henley shirt. Breathable slub texture with reinforced flatlock stitching for everyday longevity.'
  },
  {
    sku: 'CJDS208865629CX',
    title: 'Men\'s Japanese Retro Striped Vacation Linen-Blend Shirt',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 8.10,
    shippingUSD: 5.50,
    image: 'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Navy Stripe', 'Terra Brown Stripe'],
    fabric: '70% Cotton, 30% Pure Flax Linen',
    description: 'Relaxed fit vacation shirt with vertical awning stripes, cuban collar, and breathable airy linen texture designed for coastal layering.'
  },
  {
    sku: 'CJWT122058801AZ',
    title: 'Women\'s Sculpting Ribbed Square-Neck Sleeveless Crop Top',
    category: 'women',
    subcategory: 'Tops & Tunics',
    sourcingUSD: 4.80,
    shippingUSD: 4.20,
    image: 'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Classic Black', 'Pure White', 'Mocha Tan', 'Sage Green'],
    fabric: 'Double-Layered Thick Ribbed Stretch Spandex Knit',
    description: 'Ultra-flattering square-neck sleeveless tank with supportive double-lined bust. Pairs effortlessly with denim, trousers, and skirts.'
  },
  {
    sku: 'CJLY204892603CX',
    title: 'Women\'s 2-Piece Ribbed Loungewear Cardigan & Shorts Set',
    category: 'women',
    subcategory: 'Dresses & Co-ords',
    sourcingUSD: 9.60,
    shippingUSD: 6.80,
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Oatmeal Beige', 'Dusty Rose', 'Charcoal Slate'],
    fabric: 'Ultra-Soft Brushed Cozy Ribbed Knit',
    description: 'Cozy two-piece leisure set including a long-sleeve button-front cropped cardigan and high-waisted elastic drawstring lounge shorts.'
  },
  {
    sku: 'CJYD177371507GT',
    title: 'Men\'s Lightweight Hooded Windproof Athletic Track Jacket',
    category: 'men',
    subcategory: 'Leather & Winter Jackets',
    sourcingUSD: 10.80,
    shippingUSD: 7.20,
    image: 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['M', 'L', 'XL', '2XL', '3XL'],
    colors: ['Stealth Black', 'Gunmetal Grey', 'Electric Blue'],
    fabric: 'Water-Repellent Ripstop Nylon with Breathable Mesh Lining',
    description: 'Engineered for outdoor workouts and urban commuting. Features a hidden drawstring hood, waterproof seam zippers, and reflective piping.'
  },
  {
    sku: 'CJLS247352203CX',
    title: 'Women\'s Elegant High-Waist Pleated A-Line Midi Skirt',
    category: 'women',
    subcategory: 'Skirts & Bottoms',
    sourcingUSD: 8.90,
    shippingUSD: 5.80,
    image: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Champagne Gold', 'Emerald Green', 'Classic Black'],
    fabric: 'Flowing Satin Silk Twill with Accordion Micro-Pleating',
    description: 'Flattering high-waist accordion pleated midi skirt with covered elastic waistband. Fluid swing movement with non-static lining.'
  },
  {
    sku: 'CJYD225144824XC',
    title: 'Men\'s Urban Tactical Multi-Pocket Cargo Bomber Jacket',
    category: 'men',
    subcategory: 'Leather & Winter Jackets',
    sourcingUSD: 14.50,
    shippingUSD: 9.80,
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['M', 'L', 'XL', '2XL', '3XL'],
    colors: ['Military Green', 'Carbon Black', 'Coyote Tan'],
    fabric: 'Heavy-Duty Ballistic Cotton Canvas with Thermal Quilted Lining',
    description: 'Streetwear tactical bomber jacket equipped with arm sleeve flight pocket, double chest bellows pockets, and wind-seal storm flap.'
  },
  {
    sku: 'CJYD207202908HS',
    title: 'Men\'s Polar Sherpa Stand-Collar Winter Fleece Zip Jacket',
    category: 'men',
    subcategory: 'Leather & Winter Jackets',
    sourcingUSD: 13.80,
    shippingUSD: 9.40,
    image: 'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Cream Beige', 'Forest Green', 'Charcoal Slate'],
    fabric: 'Ultra-Dense 380 GSM High-Pile Sherpa Fleece',
    description: 'Exceptional thermal warmth polar fleece jacket with nylon contrast zip chest pocket, elasticized storm cuffs, and full front zipper.'
  },
  {
    sku: 'CJDS145616004DW',
    title: 'Men\'s Tailored Oxford Long-Sleeve Slim-Fit Business Shirt',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 7.90,
    shippingUSD: 5.30,
    image: 'https://images.unsplash.com/photo-1620012253295-c15c429fccf8?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1620012253295-c15c429fccf8?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['38', '39', '40', '42', '44'],
    colors: ['Crisp Sky Blue', 'Classic White', 'Light Pink'],
    fabric: '100% Two-Ply Combed Oxford Cotton (Wrinkle-Resistant)',
    description: 'Timeless pinpoint Oxford cotton formal shirt with reinforced button-down collar, French placket, and adjustable dual-button cuffs.'
  },

  // --- BATCH 2: Belts, Dresses & Intimates ---
  {
    sku: 'CJZP133436905EV',
    title: 'Men\'s Vintage Full-Grain Cowhide Leather Belt with Antique Buckle',
    category: 'accessories',
    subcategory: 'Belts & Accessories',
    sourcingUSD: 5.20,
    shippingUSD: 4.40,
    image: 'https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['110cm', '115cm', '120cm', '125cm'],
    colors: ['Cognac Brown', 'Matte Black', 'Dark Coffee'],
    fabric: '100% Genuine Full-Grain Vegetable-Tanned Cowhide',
    description: 'Handcrafted thick 3.8cm leather strap with distressed solid zinc alloy buckle. Heavy-duty stitch reinforcement designed for raw denim.'
  },
  {
    sku: 'CJZP105687221UF',
    title: 'Men\'s Automatic Ratchet Sliding Buckle Premium Leather Dress Belt',
    category: 'accessories',
    subcategory: 'Belts & Accessories',
    sourcingUSD: 5.80,
    shippingUSD: 4.50,
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1624222247344-550fb60583dc?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['Free Size (Trimmable 110-130cm)'],
    colors: ['Onyx Black', 'Walnut Brown'],
    fabric: 'Microfiber Scratch-Proof Leather with Titanium Ratchet Buckle',
    description: 'No-holes automatic ratchet belt providing 32 micro-adjustments for tailored all-day comfort. Quick-release lever buckle.'
  },
  {
    sku: 'CJYDYDYD00647-L-Black',
    title: 'Women\'s Ruched Side-Slit Bodycon Little Black Midi Dress',
    category: 'women',
    subcategory: 'Dresses & Co-ords',
    sourcingUSD: 9.40,
    shippingUSD: 6.20,
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Classic Black', 'Wine Red', 'Emerald Green'],
    fabric: '95% Rayon, 5% Spandex High-Stretch Modal Jersey',
    description: 'Signature flattering silhouette featuring asymmetric side ruching, crew neckline, and subtle thigh slit. Suitable for date nights and cocktail parties.'
  },
  {
    sku: 'CJBHNSNS02279-Black 1-38',
    title: 'Women\'s Seamless High-Support Push-Up Wirefree Bralette',
    category: 'women',
    subcategory: 'Lingerie & Nightwear',
    sourcingUSD: 4.90,
    shippingUSD: 4.10,
    image: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['34B', '36B', '38B', '38C', '40C'],
    colors: ['Onyx Black', 'Nude Sand', 'Dusty Rose'],
    fabric: 'Ultra-Thin Breathable Ice Silk Seamless Tech with Memory Foam Pads',
    description: 'Barely-there feel zero-wire bra with jelly strip side support. Invisible under tight t-shirts with removable drop-shaped massage cups.'
  },
  {
    sku: 'CJNS135421131EV',
    title: 'Women\'s French Lace Trim Silk Satin Camisole Nightwear Top',
    category: 'women',
    subcategory: 'Lingerie & Nightwear',
    sourcingUSD: 5.80,
    shippingUSD: 4.40,
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Champagne Ivory', 'Midnight Black', 'Blush Pink'],
    fabric: 'High-Lustre Mulberry-Feel Poly-Satin & Eyelash Chantilly Lace',
    description: 'Sensual V-neck camisole detailed with delicate scalloped eyelash lace trim and adjustable spaghetti straps. Drapes softly against skin.'
  },

  // --- BATCH 3: Streetwear, Knitwear, Dresses & Eyewear ---
  {
    sku: 'CJCS310262610JQ',
    title: 'Women\'s Oversized Statement-Button Knit Cardigan & Lapel Top',
    category: 'women',
    subcategory: 'Tops & Tunics',
    sourcingUSD: 9.80,
    shippingUSD: 6.90,
    image: 'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Cream Ivory', 'Sage Green', 'Camel Tan', 'Dusty Rose'],
    fabric: 'Ultra-Soft Mohair & Cashmere Feel Acrylic Knit',
    description: 'Cosy chunky-knit cardigan with polo collar, drop shoulders, and retro tortoise shell buttons. The ultimate layering piece for autumn and winter.'
  },
  {
    sku: 'CJWY247561706FU',
    title: 'Men\'s Streetwear Acid-Washed Heavyweight Boxy Hoodie',
    category: 'men',
    subcategory: 'Casual Shirts',
    sourcingUSD: 12.50,
    shippingUSD: 8.80,
    image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['M', 'L', 'XL', '2XL'],
    colors: ['Acid Charcoal', 'Vintage Moss', 'Washed Terracotta'],
    fabric: '100% French Terry 460 GSM Heavyweight Organic Cotton',
    description: 'Premium oversized boxy hoodie with dropped shoulders, kangaroo pocket, and double-lined crossover hood. Double pre-shrunk enzyme wash.'
  },
  {
    sku: 'CJYD247550910JQ',
    title: 'Women\'s Diamond Quilted Lightweight Zip Puffer Vest',
    category: 'women',
    subcategory: 'Leather & Winter Jackets',
    sourcingUSD: 11.20,
    shippingUSD: 7.60,
    image: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Matte Black', 'Cream Beige', 'Olive Sage'],
    fabric: 'Water-Resistant Ripstop Nylon with Eco-Down Alternative Filling',
    description: 'Sleek diamond-quilted sleeveless vest with stand-up collar, curved drop hem, and fleece-lined hand pockets. Perfect light layer for cool evenings.'
  },
  {
    sku: 'CJLY247539603CX',
    title: 'Women\'s Bohemian Floral Print Wrap Maxi Resort Dress',
    category: 'women',
    subcategory: 'Dresses & Co-ords',
    sourcingUSD: 10.50,
    shippingUSD: 6.90,
    image: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Crimson Floral', 'Teal Botanic', 'Golden Meadow'],
    fabric: '100% Breathable Chiffon Georgette with Soft Rayon Lining',
    description: 'Vacation-ready bohemian wrap maxi dress featuring flutter short sleeves, adjustable self-tie waist, and flowing cascading ruffle hemline.'
  },
  {
    sku: 'CJLY247499703CX',
    title: 'Women\'s High-Waisted Linen Wide-Leg Palazzo Pants with Pockets',
    category: 'women',
    subcategory: 'Skirts & Bottoms',
    sourcingUSD: 8.70,
    shippingUSD: 5.80,
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    colors: ['Natural Flax', 'Sage Green', 'Classic Black'],
    fabric: '80% Natural Linen, 20% Cotton Slub',
    description: 'Breezy wide-leg palazzo trousers with smocked elastic waistband, drawstring closure, and deep side slant pockets. Cool and airy comfort.'
  },
  {
    sku: 'CJXZ247496714NM',
    title: 'Men\'s Ultra-Lightweight Breathable Mesh Cushion Running Sneakers',
    category: 'footwear',
    subcategory: 'Shoes & Footwear',
    sourcingUSD: 11.80,
    shippingUSD: 8.50,
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['40', '41', '42', '43', '44', '45'],
    colors: ['Triple Black', 'All White', 'Wolf Grey'],
    fabric: 'Engineered Flyknit Mesh & High-Rebound EVA Cloud Foam Sole',
    description: 'Featherlight running sneakers engineered with aerodynamic flyknit upper, anti-slip rubber traction pods, and shock-absorbing memory foam footbed.'
  },
  {
    sku: 'CJTW245623909IR',
    title: 'Polarized UV400 Retro Square Frame Acetate Sunglasses',
    category: 'accessories',
    subcategory: 'Jewelry & Rings',
    sourcingUSD: 4.60,
    shippingUSD: 3.90,
    image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['Universal Fit (54-18-145mm)'],
    colors: ['Glossy Black', 'Tortoise Brown', 'Transparent Grey'],
    fabric: 'Cellulose Acetate & 9-Layer TAC Polarized Scratch-Resistant Lenses',
    description: 'High-definition polarized lenses with 100% UV400 protection. Heavy-duty 5-barrel metal hinges and ergonomic nose pads for all-day comfort.'
  },
  {
    sku: 'CJLS230814003CX',
    title: 'Women\'s Vintage High-Rise Split A-Line Denim Midi Skirt',
    category: 'women',
    subcategory: 'Skirts & Bottoms',
    sourcingUSD: 9.80,
    shippingUSD: 6.80,
    image: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Vintage Wash', 'Midnight Black', 'Off White'],
    fabric: '99% Rigid Ring-Spun Cotton Denim, 1% Comfort Stretch',
    description: 'Chic 90s inspired high-rise denim midi skirt featuring a front center slit, classic 5-pocket styling, and raw hem detailing.'
  },
  {
    sku: 'CJYD220263615OL',
    title: 'Men\'s Heavyweight Corduroy Sherpa-Lined Warm Winter Trucker Jacket',
    category: 'men',
    subcategory: 'Leather & Winter Jackets',
    sourcingUSD: 15.20,
    shippingUSD: 10.50,
    image: 'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['M', 'L', 'XL', '2XL', '3XL'],
    colors: ['Camel Tan', 'Forest Olive', 'Espresso Brown'],
    fabric: '8-Wale Heavyweight Cotton Corduroy with Plush Sherpa Wool Interior',
    description: 'Classic western trucker jacket crafted from thick wale corduroy with plush faux-shearling lining throughout the body and collar.'
  },
  {
    sku: 'CJTW233622726ZA',
    title: 'Luxury Chronograph Stainless Steel 30M Waterproof Quartz Watch',
    category: 'accessories',
    subcategory: 'Jewelry & Rings',
    sourcingUSD: 9.90,
    shippingUSD: 5.20,
    image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['Dial 42mm (Free Size)'],
    colors: ['Silver Blue Dial', 'All Black Stealth', 'Gold Emerald'],
    fabric: '316L Solid Surgical Stainless Steel & Hardlex Scratch-Proof Glass',
    description: 'Precision Japanese quartz movement chronograph with working sub-dials, date display window, luminous hands, and 30M waterproof rating.'
  },
  {
    sku: 'CJFY154516004DW',
    title: 'Luxury Silk Jacquard Necktie, Pocket Square & Cufflinks Gift Set',
    category: 'accessories',
    subcategory: 'Belts & Accessories',
    sourcingUSD: 5.50,
    shippingUSD: 4.20,
    image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1620012253295-c15c429fccf8?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['Tie 150cm x 8.5cm'],
    colors: ['Royal Navy Paisley', 'Burgundy Geometric', 'Emerald Floral'],
    fabric: '100% High-Density Jacquard Woven Silk',
    description: 'Gentleman\'s formal gift set containing an 8.5cm jacquard woven silk necktie, matching handkerchief pocket square, and polished steel cufflinks in a gift case.'
  }
];

const dbPath = path.join(process.cwd(), 'data', 'custom_products_db.json');
let db = [];
if (fs.existsSync(dbPath)) {
  db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

let addedCount = 0;
let updatedCount = 0;

for (const item of NEW_28_SKUS) {
  const pricing = computePricing(item.sourcingUSD, item.shippingUSD);
  const colorImages = {};
  for (const c of item.colors) {
    colorImages[c] = item.image;
  }

  const variants = [];
  for (const size of item.sizes) {
    for (const color of item.colors) {
      const cleanColor = color.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, '');
      const cleanSize = size.toUpperCase().replace(/[^A-Z0-9]/g, '');
      variants.push({
        sku: `${item.sku}-${cleanColor}-${cleanSize}`,
        size,
        color,
        stock: 45,
        priceUSD: pricing.retailPriceUSD
      });
    }
  }

  const existingIdx = db.findIndex(p => p.sku === item.sku);
  const productData = {
    id: `prod-cj-${item.sku.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    sku: item.sku,
    supplierSku: item.sku,
    cjSku: item.sku,
    title: item.title,
    product_name: item.title,
    brand: 'CJ Direct Fashion',
    category: item.category,
    subcategory: item.subcategory,
    price: pricing.price,
    originalPrice: pricing.originalPrice,
    discountPercent: pricing.discountPercent,
    sourcingCostUSD: pricing.sourcingCostUSD,
    shippingCostUSD: pricing.shippingCostUSD,
    userProfitUSD: pricing.userProfitUSD,
    retailPriceUSD: pricing.retailPriceUSD,
    rating: 4.8,
    reviewsCount: Math.floor(Math.random() * 200) + 120,
    image: item.image,
    images: item.images,
    images_urls: item.images,
    colorImages,
    isMall: true,
    isGold: true,
    isNewArrival: true,
    sizes: item.sizes,
    colors: item.colors,
    variants,
    description: item.description,
    fabric: item.fabric,
    freeDelivery: true,
    cashOnDelivery: false,
    sellerName: 'CJ Dropshipping Direct (Global Warehouse)',
    resellMargin: 300,
    stock_quantity: 160,
    stockCount: 160,
    inStock: true,
    stockStatus: 'In Stock',
    supplierStock: 160,
    lastStockSyncAt: new Date().toISOString(),
    supplierFeedSource: 'CJ_DROPSHIPPING_DIRECT_API',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...pricing
  };

  if (existingIdx >= 0) {
    db[existingIdx] = { ...db[existingIdx], ...productData };
    updatedCount++;
  } else {
    db.unshift(productData);
    addedCount++;
  }
}

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');

console.log(`Success! Added ${addedCount} new outfits, updated ${updatedCount}. Total DB outfits: ${db.length}`);
const sample = db[0];
console.log('Sample pricing check for', sample.sku);
console.log({
  sku: sample.sku,
  title: sample.title,
  sourcingCostUSD: sample.sourcingCostUSD,
  shippingCostUSD: sample.shippingCostUSD,
  founderProfitUSD: sample.founderProfitUSD,
  preTaxValueINR: sample.preTaxValueINR,
  totalTaxINR: sample.totalTaxINR,
  finalSellingPriceINR: sample.finalSellingPriceINR,
  retailPriceUSD: sample.retailPriceUSD
});
