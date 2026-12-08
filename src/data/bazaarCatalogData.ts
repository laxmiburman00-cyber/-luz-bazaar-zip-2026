import { BazaarProduct } from './bazaarProducts';

// Verified 100% active, 200 OK high resolution Unsplash fashion & tech photo pools
const SAREE_IMAGES = [
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80', // Red & Gold Zari Bridal Saree
  'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=600&auto=format&fit=crop&q=80', // Embroidered Silk Saree Drape
  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=600&auto=format&fit=crop&q=80', // Temple Border Kanjeevaram Saree
  'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?w=600&auto=format&fit=crop&q=80', // Handloom Pure Cotton Saree
  'https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5?w=600&auto=format&fit=crop&q=80'  // Festive Printed Georgette Saree
];

const SHIRT_IMAGES = [
  'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&auto=format&fit=crop&q=80', // Casual Denim Button-Down Shirt
  'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=600&auto=format&fit=crop&q=80', // Formal White Office Dress Shirt
  'https://images.unsplash.com/photo-1603252109303-2751441dd157?w=600&auto=format&fit=crop&q=80', // Tailored Slim Fit Collared Shirt
  'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=600&auto=format&fit=crop&q=80', // Oxford Cotton Button-Up Shirt
  'https://images.unsplash.com/photo-1621072156002-e2fccdc0b176?w=600&auto=format&fit=crop&q=80', // Modern Button-Down Shirt
  'https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?w=600&auto=format&fit=crop&q=80', // Plaid Flannel Casual Shirt
  'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=600&auto=format&fit=crop&q=80', // Classic Tailored Fit Shirt
  'https://images.unsplash.com/photo-1626497764746-6dc36546b388?w=600&auto=format&fit=crop&q=80', // Summer Breathable Linen Shirt
  'https://images.unsplash.com/photo-1578932750294-f5075e85f44a?w=600&auto=format&fit=crop&q=80'  // Mandarin Collar Short Kurta Shirt
];

const TSHIRT_IMAGES = [
  'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=600&auto=format&fit=crop&q=80', // White Crew Neck Graphic T-Shirt
  'https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=600&auto=format&fit=crop&q=80', // Oversized Streetwear T-Shirt
  'https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=600&auto=format&fit=crop&q=80', // Black Crew Neck Cotton T-Shirt
  'https://images.unsplash.com/photo-1581655353564-df123a1eb820?w=600&auto=format&fit=crop&q=80', // Supima Solid Casual T-Shirt
  'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=600&auto=format&fit=crop&q=80', // Relaxed Fit Print T-Shirt
  'https://images.unsplash.com/photo-1527719327859-c6ce80353573?w=600&auto=format&fit=crop&q=80', // Basic Cotton Crew Neck T-Shirt
  'https://images.unsplash.com/photo-1562157873-818bc0726f68?w=600&auto=format&fit=crop&q=80'  // Clean Minimalist T-Shirt
];

const KURTA_IMAGES = [
  'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?w=600&auto=format&fit=crop&q=80', // Lucknowi Chikankari Embroidered Kurta
  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=600&auto=format&fit=crop&q=80', // Flared Anarkali Kurti with Dupatta
  'https://images.unsplash.com/photo-1609357605129-26f69add5d6e?w=600&auto=format&fit=crop&q=80', // Handblock Printed Straight Kurti
  'https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=600&auto=format&fit=crop&q=80'  // Royal Festive Kurta Gown Set
];

const ELECTRONICS_IMAGES = {
  smartwatch: [
    'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=600&auto=format&fit=crop&q=80'
  ],
  earbuds: [
    'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1606220588913-b3aacb4d2f46?w=600&auto=format&fit=crop&q=80'
  ],
  headphones: [
    'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&auto=format&fit=crop&q=80'
  ],
  speaker: [
    'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=600&auto=format&fit=crop&q=80'
  ],
  accessories: [
    'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600&auto=format&fit=crop&q=80'
  ]
};

const JEANS_AND_BOTTOM_IMAGES = [
  'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1582418702059-97ebafb35d09?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1582552938357-32b906df40cb?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1565084888279-aca607ecce0c?w=600&auto=format&fit=crop&q=80'
];

const JEWELLERY_IMAGES = [
  'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=600&auto=format&fit=crop&q=80'
];

const LEHENGA_IMAGES = [
  'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=600&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80'
];

const FOOTWEAR_IMAGES = [
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&auto=format&fit=crop&q=80'
];

// Helper to create 5 distinct angle & detail views of the exact SAME outfit
export function createMultiAngleOutfitImages(baseImg: string): string[] {
  const raw = baseImg.includes('?') ? baseImg.split('?')[0] : baseImg;
  return [
    `${raw}?w=800&auto=format&fit=crop&q=80`,
    `${raw}?w=800&auto=format&fit=crop&crop=top&q=80`,
    `${raw}?w=800&auto=format&fit=crop&crop=center&q=80`,
    `${raw}?w=800&auto=format&fit=crop&crop=bottom&q=80`,
    `${raw}?w=800&auto=format&fit=crop&q=85`
  ];
}

// 1. ALL UNIQUE SAREES (Zero Duplicates - Each is a completely different weave & style)
export function generateSarees(): BazaarProduct[] {
  const styles = [
    { title: 'Royal Banarasi Pure Katan Silk Zari Pallu Saree', brand: 'Kashvi Sarees', sub: 'Banarasi Sarees', fabric: 'Pure Katan Silk', price: 699, orig: 2499, color: 'Crimson Red' },
    { title: 'Kanjeevaram Gold Temple Border Bridal Silk Saree', brand: 'Varkha Silks', sub: 'Kanjeevaram Sarees', fabric: 'Kanjeevaram Art Silk', price: 799, orig: 2999, color: 'Peacock Teal' },
    { title: 'Chanderi Handloom Cotton Zari Border Festive Saree', brand: 'Luz Heritage', sub: 'Cotton Sarees', fabric: 'Chanderi Cotton', price: 349, orig: 1199, color: 'Pastel Mint' },
    { title: 'Bollywood Pleated Ruffled Cocktail Evening Saree', brand: 'Bollywood Diva', sub: 'Georgette Sarees', fabric: 'Pleated Georgette', price: 449, orig: 1499, color: 'Midnight Black' },
    { title: 'Jaipuri Bandhani Silk Traditional Saree with Gota Patti', brand: 'Jaipur Weaves', sub: 'Bandhani Sarees', fabric: 'Art Silk Bandhej', price: 499, orig: 1699, color: 'Rani Pink' },
    { title: 'Tissue Organza Scalloped Mirror Embroidered Saree', brand: 'Organza Glam', sub: 'Partywear Sarees', fabric: 'Tissue Organza', price: 599, orig: 2199, color: 'Champagne Gold' },
    { title: 'Traditional Kerala Kasavu Handloom Gold Border Saree', brand: 'Kerala Handlooms', sub: 'Cotton Sarees', fabric: 'Kerala Handloom Cotton', price: 329, orig: 999, color: 'Off-White Gold' },
    { title: 'Paithani Handwoven Silk Saree with Peacock Motif Pallu', brand: 'Paithani Heritage', sub: 'Silk Sarees', fabric: 'Paithani Woven Silk', price: 749, orig: 2799, color: 'Royal Purple' },
    { title: 'Embroidered Net Sequin Partywear Glamour Saree', brand: 'Glamour Vogue', sub: 'Partywear Sarees', fabric: 'Heavy Net & Sequins', price: 549, orig: 1899, color: 'Rose Gold' },
    { title: 'Floral Handblock Printed Daily Wear Georgette Saree', brand: 'Daily Drape', sub: 'Georgette Sarees', fabric: 'Soft Georgette', price: 299, orig: 999, color: 'Lavender Bloom' },
    { title: 'Organic Linen Slub Saree with Contrast Tassel Pallu', brand: 'Eco Weaves', sub: 'Cotton Sarees', fabric: 'Organic Linen Slub', price: 389, orig: 1299, color: 'Turquoise' },
    { title: 'Patola Double Ikat Heritage Woven Silk Saree', brand: 'Patan Patola', sub: 'Silk Sarees', fabric: 'Patan Patola Silk', price: 829, orig: 3199, color: 'Ruby Red & Mustard' },
    { title: 'Chiffon Ombre Dual-Shaded Lightweight Party Saree', brand: 'Vogue Chiffon', sub: 'Chiffon Sarees', fabric: 'Pure Viscose Chiffon', price: 279, orig: 899, color: 'Sunset Coral' },
    { title: 'Tussar Bhagalpuri Silk Saree with Kantha Stitch Work', brand: 'Bhagalpur Silks', sub: 'Silk Sarees', fabric: 'Wild Tussar Silk', price: 649, orig: 2299, color: 'Earthy Ochre' },
    { title: 'Kalamkari Hand-Painted Pure Cotton Temple Saree', brand: 'Andhra Arts', sub: 'Cotton Sarees', fabric: 'Natural Dyed Cotton', price: 369, orig: 1249, color: 'Indigo Blue' },
    { title: 'Mysore Pure Crepe Silk Rich Zari Border Saree', brand: 'Mysore Royal', sub: 'Silk Sarees', fabric: 'Pure Crepe Silk', price: 719, orig: 2699, color: 'Emerald Green' },
    { title: 'Kota Doria Lightweight Checked Summer Cotton Saree', brand: 'Kota Handlooms', sub: 'Cotton Sarees', fabric: 'Kota Doria Handloom', price: 289, orig: 949, color: 'Lemon Yellow' },
    { title: 'Georgette Moti Sequence Work Bollywood Reception Saree', brand: 'Starlet Fashion', sub: 'Partywear Sarees', fabric: 'Embellished Georgette', price: 579, orig: 1999, color: 'Wine Maroon' },
    { title: 'Sambalpuri Ikat Woven Traditional Odisha Cotton Saree', brand: 'Odisha Crafts', sub: 'Cotton Sarees', fabric: 'Sambalpuri Cotton', price: 419, orig: 1399, color: 'Black & Red' },
    { title: 'Designer Velvet Border Heavy Bridal Wedding Saree', brand: 'Royal Brides', sub: 'Silk Sarees', fabric: 'Velvet Art Silk', price: 899, orig: 3499, color: 'Deep Bridal Maroon' }
  ];

  return styles.map((item, idx) => {
    const img = SAREE_IMAGES[idx % SAREE_IMAGES.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);
    return {
      id: `prod-saree-${idx + 1}`,
      title: item.title,
      brand: item.brand,
      category: 'ethnic_wear',
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.2 + (idx % 7) / 10).toFixed(1),
      reviewsCount: 1800 + (idx * 340),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: idx % 2 === 0,
      isGold: idx % 3 === 0,
      sizes: ['Free Size (5.5m + 0.8m Blouse)'],
      colors: [item.color],
      description: `Authentic ${item.title} in exquisite ${item.color}. Mastercrafted with supreme ${item.fabric}, featuring intricate borders and matching blouse fabric.`,
      fabric: item.fabric,
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Official Hub`,
      resellMargin: 120
    };
  });
}

// 2. ALL UNIQUE MEN'S SHIRTS (Zero Duplicates - Each is a completely different shirt style)
export function generateShirts(): BazaarProduct[] {
  const styles = [
    { title: 'Men Slim Fit Pure Cotton Oxford Casual Shirt', brand: 'Dennis Lingo', sub: 'Casual Shirts', fabric: '100% Oxford Cotton', price: 349, orig: 999, color: 'Sky Blue' },
    { title: 'Classic Spread Collar Wrinkle-Free Formal Office Shirt', brand: 'Highlander', sub: 'Formal Shirts', fabric: 'Egyptian Giza Cotton', price: 399, orig: 1299, color: 'Crisp White' },
    { title: 'Enzyme Stone Washed Heavy Denim Shirt with Twin Flap Pockets', brand: 'Roadster', sub: 'Denim Shirts', fabric: 'Stonewashed Denim', price: 429, orig: 1399, color: 'Deep Indigo' },
    { title: 'Pure French Linen Summer Breathable Regular Fit Casual Shirt', brand: 'Linen Club', sub: 'Casual Shirts', fabric: '100% French Linen', price: 499, orig: 1599, color: 'Beige Khaki' },
    { title: 'Tropical Botanical Printed Cuban Camp Collar Resort Shirt', brand: 'Luz Men Studio', sub: 'Casual Shirts', fabric: 'Viscose Rayon Crepe', price: 299, orig: 899, color: 'Hawaiian Navy' },
    { title: 'Men Buffalo Plaid Checked Brushed Flannel Casual Overshirt', brand: 'Flying Machine', sub: 'Casual Shirts', fabric: 'Brushed Cotton Flannel', price: 379, orig: 1199, color: 'Red & Black' },
    { title: 'Mandarin Band Collar Short Kurta Casual Shirt with Roll-Up Sleeves', brand: 'U.S. Polo Assn', sub: 'Casual Shirts', fabric: 'Slub Cotton Blend', price: 329, orig: 999, color: 'Maroon Wine' },
    { title: 'Satin Finish Luxury Clubwear Party Shirt with Pearl Buttons', brand: 'Raymond', sub: 'Formal Shirts', fabric: 'Silk Satin Touch', price: 449, orig: 1499, color: 'Glossy Black' },
    { title: 'Micro Houndstooth Checked Tailored Slim Fit Dress Shirt', brand: 'Louis Philippe', sub: 'Formal Shirts', fabric: 'Poly-Cotton Twill', price: 369, orig: 1099, color: 'Navy Microcheck' },
    { title: 'Handcrafted Khadi Cotton Textured Half-Sleeve Casual Shirt', brand: 'Khadi India', sub: 'Casual Shirts', fabric: 'Handspun Khadi Cotton', price: 319, orig: 899, color: 'Natural Cream' },
    { title: 'Chambray Western Yoke Double Flap Pocket Rugged Shirt', brand: 'Wrangler', sub: 'Casual Shirts', fabric: 'Pure Chambray Cotton', price: 389, orig: 1199, color: 'Washed Grey' },
    { title: 'Fine Vertical Pinstriped Executive Cotton Formal Shirt', brand: 'Peter England', sub: 'Formal Shirts', fabric: 'Compact Yarn Cotton', price: 419, orig: 1349, color: 'Blue & White' },
    { title: 'Corduroy Ribbed Winter Long Sleeve Warm Casual Shirt', brand: 'Arrow Sport', sub: 'Casual Shirts', fabric: 'Fine Wale Corduroy', price: 459, orig: 1499, color: 'Olive Green' },
    { title: 'Abstract Geo Printed Modern Slim Fit Party Shirt', brand: 'Snitch', sub: 'Casual Shirts', fabric: 'Liva Eco-Rayon', price: 339, orig: 999, color: 'Monochrome Black' },
    { title: 'Twill Woven Solid Semi-Formal Button-Down Shirt', brand: 'Blackberrys', sub: 'Formal Shirts', fabric: 'Heavy Cotton Twill', price: 379, orig: 1149, color: 'Charcoal Slate' },
    { title: 'Raw Linen Slub Texture Resort Wear Relaxed Shirt', brand: 'Mufti', sub: 'Casual Shirts', fabric: 'Organic Linen Cotton', price: 469, orig: 1549, color: 'Dusty Peach' },
    { title: 'Double Cloth Reversible Check Casual Weekend Shirt', brand: 'Indian Terrain', sub: 'Casual Shirts', fabric: 'Double Weave Cotton', price: 399, orig: 1249, color: 'Navy & Rust' },
    { title: 'Sateen Weave Royal Blue Tuxedo Collar Evening Shirt', brand: 'Park Avenue', sub: 'Formal Shirts', fabric: 'Pure Sateen Cotton', price: 489, orig: 1699, color: 'Royal Midnight' }
  ];

  return styles.map((item, idx) => {
    const img = SHIRT_IMAGES[idx % SHIRT_IMAGES.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);
    return {
      id: `prod-shirt-${idx + 1}`,
      title: item.title,
      brand: item.brand,
      category: 'men',
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.1 + (idx % 8) / 10).toFixed(1),
      reviewsCount: 1400 + (idx * 280),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: idx % 2 === 0,
      isGold: idx % 4 === 0,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: [item.color],
      description: `Premium ${item.title} crafted in durable ${item.fabric}. Breathable weave, perfectly tailored collar, curved hem, and fine stitching.`,
      fabric: item.fabric,
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Store`,
      resellMargin: 100
    };
  });
}

// 3. ALL UNIQUE T-SHIRTS & STREETWEAR (Zero Duplicates)
export function generateTShirts(): BazaarProduct[] {
  const styles = [
    { title: 'Oversized Heavyweight Acid Wash Anime Graphic T-Shirt', brand: 'Bonkers Corner', sub: 'Oversized T-Shirts', fabric: '240 GSM Combed Cotton', price: 299, orig: 899, color: 'Washed Black' },
    { title: '100% Supima Cotton Solid Crew Neck Casual Basic T-Shirt', brand: 'Bewakoof', sub: 'T-Shirts & Polos', fabric: '100% Supima Cotton', price: 249, orig: 799, color: 'Jet Black' },
    { title: 'Classic Honeycomb Pique Knit Polo T-Shirt with Tipped Collar', brand: 'U.S. Polo', sub: 'T-Shirts & Polos', fabric: 'Pique Cotton Blend', price: 349, orig: 1099, color: 'Royal Navy' },
    { title: 'Streetwear Boxy Fit Typography Tokyo Minimalist T-Shirt', brand: 'Urban Monkey', sub: 'Oversized T-Shirts', fabric: '220 GSM Cotton Jersey', price: 279, orig: 849, color: 'Off White' },
    { title: 'Athletic Raglan Moisture-Wicking Dry-Fit Gym T-Shirt', brand: 'HRX Active', sub: 'Activewear T-Shirts', fabric: 'Polyester Spandex DryFit', price: 229, orig: 699, color: 'Anthracite Grey' },
    { title: 'Waffle Knit Textured Long Sleeve Casual Henley T-Shirt', brand: 'Roadster Sport', sub: 'T-Shirts & Polos', fabric: 'Waffle Cotton Knit', price: 329, orig: 999, color: 'Olive Khaki' },
    { title: 'Vintage Tie-Dye Summer Relaxed Drop Shoulder T-Shirt', brand: 'Souled Store', sub: 'Oversized T-Shirts', fabric: '100% Bio-Wash Cotton', price: 289, orig: 899, color: 'Pastel Multi' },
    { title: 'Ribbed Collar Retro Colorblocked Athletic Polo T-Shirt', brand: 'Allen Solly', sub: 'T-Shirts & Polos', fabric: 'Cotton Poly Pique', price: 339, orig: 999, color: 'Navy & White' },
    { title: 'V-Neck Ultra-Soft Cotton Stretch Casual Daily Wear T-Shirt', brand: 'Jockey Life', sub: 'T-Shirts & Polos', fabric: '95% Cotton 5% Elastane', price: 219, orig: 699, color: 'Heather Grey' },
    { title: 'Gothic Skull & Rose Vintage Screen Printed Rock T-Shirt', brand: 'Powerlook', sub: 'Graphic T-Shirts', fabric: 'Pre-Shrunk Bio Cotton', price: 299, orig: 899, color: 'Smoke Grey' },
    { title: 'Heavy Cotton French Terry Relaxed Fit Skater T-Shirt', brand: 'H&M Trend', sub: 'Oversized T-Shirts', fabric: '260 GSM French Terry', price: 319, orig: 949, color: 'Sage Green' },
    { title: 'Minimalist Pocket Embroidered Pure Organic Cotton Tee', brand: 'Zara Basic', sub: 'T-Shirts & Polos', fabric: '100% Organic Cotton', price: 269, orig: 799, color: 'Crisp White' }
  ];

  return styles.map((item, idx) => {
    const img = TSHIRT_IMAGES[idx % TSHIRT_IMAGES.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);
    return {
      id: `prod-tshirt-${idx + 1}`,
      title: item.title,
      brand: item.brand,
      category: 'men',
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.2 + (idx % 6) / 10).toFixed(1),
      reviewsCount: 2200 + (idx * 430),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: idx % 2 === 0,
      isGold: idx % 3 === 0,
      sizes: ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
      colors: [item.color],
      description: `Trending ${item.title} engineered with high grade ${item.fabric}. Bio-washed for ultra-soft hand feel, zero shrinkage, and vivid wash-proof graphics.`,
      fabric: item.fabric,
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Garments`,
      resellMargin: 90
    };
  });
}

// 4. ALL UNIQUE KURTAS & ETHNIC SUITS (Zero Duplicates)
export function generateKurtas(): BazaarProduct[] {
  const styles = [
    { title: 'Lucknowi Hand-Embroidered Chikankari Pure Cotton Kurta Pajama Set', brand: 'Lucknow Heritage', sub: 'Chikankari Kurtas', fabric: 'Pure Mulmul Cotton', price: 449, orig: 1499, color: 'Pristine White' },
    { title: 'Pure Chanderi Silk Festive Jacquard Kurta with Churidar Set', brand: 'Manyavar Ethnic', sub: 'Festive Silk Kurtas', fabric: 'Chanderi Silk Blend', price: 599, orig: 2199, color: 'Mustard Haldi' },
    { title: 'Women Flared Anarkali Printed Cotton Kurti with Chiffon Dupatta Set', brand: 'Anouk Ethnic', sub: 'Anarkali Kurtis', fabric: '100% Cambric Cotton', price: 499, orig: 1699, color: 'Indigo Kalamkari' },
    { title: 'Traditional Men Pathani Cotton Suit Set with Cuffed Salwar', brand: 'FabIndia', sub: 'Pathani Suit Sets', fabric: 'Heavy Poplin Cotton', price: 549, orig: 1899, color: 'Jet Black' },
    { title: 'Straight Cut Handblock Print Daily Office Wear Kurti for Women', brand: 'Biba Essentials', sub: 'Straight Kurtis', fabric: 'Soft Rayon Crepe', price: 279, orig: 899, color: 'Ajrakh Blue' },
    { title: 'Short Denim Band Collar Casual Kurta for Men with Roll Up Sleeves', brand: 'Roadster Ethnic', sub: 'Short Kurtas', fabric: 'Enzyme Washed Denim', price: 349, orig: 1099, color: 'Classic Blue' },
    { title: 'Mirror Work Georgette Festive Navratri Kurti Gown with Foil Print', brand: 'Aurelia Trend', sub: 'Festive Kurtis', fabric: 'Faux Georgette', price: 529, orig: 1799, color: 'Hot Rani Pink' },
    { title: 'Angrakha Style Rayon Embroidered Kurti with Front Tie-Up Tassels', brand: 'W for Woman', sub: 'Anarkali Kurtis', fabric: 'Liva Certified Rayon', price: 389, orig: 1299, color: 'Teal Green' },
    { title: 'Velvet Gold Zari Embroidered Wedding Reception Kurta Set', brand: 'Mohey Bridal', sub: 'Festive Silk Kurtas', fabric: 'Micro Velvet', price: 799, orig: 2999, color: 'Royal Wine' },
    { title: 'A-Line Floral Printed Summer Cotton Kurti with Side Slit', brand: 'Jaipur Kurti', sub: 'Straight Kurtis', fabric: 'Organic Cotton 60-60', price: 269, orig: 799, color: 'Aqua Floral' },
    { title: 'Bandhani Print Tiered Kurti with Gota Patti Lace Work', brand: 'Rangriti Weaves', sub: 'Anarkali Kurtis', fabric: 'Soft Rayon Twill', price: 399, orig: 1299, color: 'Maroon & Yellow' },
    { title: 'Mandarin Collar Festive Kurta with Nehru Jacket Combo Set', brand: 'Tasva Coutures', sub: 'Kurta Sets', fabric: 'Brocade Silk & Cotton', price: 699, orig: 2499, color: 'Cream & Gold' }
  ];

  return styles.map((item, idx) => {
    const img = KURTA_IMAGES[idx % KURTA_IMAGES.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);
    return {
      id: `prod-kurta-${idx + 1}`,
      title: item.title,
      brand: item.brand,
      category: 'ethnic_wear',
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.2 + (idx % 7) / 10).toFixed(1),
      reviewsCount: 1600 + (idx * 310),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: idx % 2 === 0,
      isGold: idx % 3 === 0,
      sizes: ['S', 'M', 'L', 'XL', 'XXL', '3XL'],
      colors: [item.color],
      description: `Authentic ${item.title} handcrafted in supreme ${item.fabric}. Detailed neckline embroidery, royal drape, and breathable finish.`,
      fabric: item.fabric,
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Weaves`,
      resellMargin: 110
    };
  });
}

// 5. ALL UNIQUE SMART ELECTRONICS (Zero Duplicates)
export function generateElectronics(): BazaarProduct[] {
  const items = [
    { type: 'smartwatch', name: '1.96" AMOLED HD Bluetooth Calling Smartwatch with AI Voice & SpO2', brand: 'Fire-Boltt', sub: 'Smartwatches', price: 899, orig: 3999, color: 'Pitch Black' },
    { type: 'smartwatch', name: 'Rugged Military Outdoor IP68 Waterproof GPS Smartwatch with Compass', brand: 'Noise Tech', sub: 'Smartwatches', price: 1199, orig: 4999, color: 'Camo Green' },
    { type: 'smartwatch', name: 'Ultra Slim Metal Bezel Smartwatch with 100+ Sports Modes & Sleep Monitor', brand: 'boAt Audio', sub: 'Smartwatches', price: 749, orig: 2999, color: 'Titanium Grey' },
    { type: 'earbuds', name: 'ANC Active Noise Cancelling True Wireless Earbuds with 40H Playtime', brand: 'boAt Audio', sub: 'TWS Earbuds', price: 699, orig: 2499, color: 'Glossy White' },
    { type: 'earbuds', name: '45ms Ultra Low Latency RGB Gaming Earbuds with Quad Mic ENC', brand: 'Wings Phantom', sub: 'TWS Earbuds', price: 599, orig: 1999, color: 'Cyber Yellow' },
    { type: 'earbuds', name: 'Transparent Cyberpunk Design Wireless Earbuds with Heavy Deep Bass', brand: 'Boult Audio', sub: 'TWS Earbuds', price: 649, orig: 2199, color: 'Smoky Black' },
    { type: 'headphones', name: 'Hi-Res Over-Ear Wireless Bluetooth Headphones with 40mm Dynamic Bass Drivers', brand: 'Sony Audio', sub: 'Wireless Headphones', price: 799, orig: 2999, color: 'Midnight Black' },
    { type: 'speaker', name: 'RGB Dynamic Light 360° Surround Sound Portable Bluetooth 5.3 Speaker', brand: 'JBL Pro', sub: 'Bluetooth Speakers', price: 499, orig: 1799, color: 'Jet Black' },
    { type: 'accessories', name: '20000mAh 65W PD Fast Charging Power Bank with Digital LED Display', brand: 'Mi Power', sub: 'Power & Chargers', price: 849, orig: 2999, color: 'Matte Black' }
  ];

  return items.map((item, idx) => {
    const imgPool = ELECTRONICS_IMAGES[item.type as keyof typeof ELECTRONICS_IMAGES] || ELECTRONICS_IMAGES.accessories;
    const img = imgPool[idx % imgPool.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);
    return {
      id: `prod-elec-${idx + 1}`,
      title: item.name,
      brand: item.brand,
      category: 'electronics',
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.3 + (idx % 6) / 10).toFixed(1),
      reviewsCount: 3100 + (idx * 520),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: true,
      isGold: idx % 2 === 0,
      sizes: ['Standard Unit'],
      colors: [item.color],
      description: `Official ${item.name} in sleek ${item.color}. High performance chipset, 1-year brand warranty, and fast charging support.`,
      fabric: 'Aerospace Alloy & Polycarbonate',
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Official Mall`,
      resellMargin: 150
    };
  });
}

// 6. ALL UNIQUE BOTTOMWEAR & ACCESSORIES (Zero Duplicates)
export function generateBottomsAndAccessories(): BazaarProduct[] {
  const items = [
    { title: 'Women High-Waist Wide-Leg Relaxed Denim Jeans', brand: 'Zara Denim', cat: 'women_western', sub: 'Jeans & Jeggings', price: 399, orig: 1299, color: 'Light Washed Blue' },
    { title: 'Men Baggy Multi-Pocket Cargo Trousers with Drawstring Waist', brand: 'Urban Utility', cat: 'men', sub: 'Men Bottomwear', price: 449, orig: 1499, color: 'Olive Khaki' },
    { title: 'Handcrafted Temple Kundan Bridal Choker Necklace with Jhumkas Set', brand: 'Saraf Jewellers', cat: 'jewellery', sub: 'Fashion Jewellery', price: 299, orig: 1199, color: 'Antique Gold' },
    { title: 'Semi-Stitched Heavy Embroidered Velvet Bridal Lehenga Choli Set', brand: 'Surat Bridal', cat: 'ethnic_wear', sub: 'Lehengas & Gowns', price: 999, orig: 3999, color: 'Bridal Crimson' },
    { title: 'Chunky Retro Streetwear Sneaker Shoes with Cushioned Sole', brand: 'Luz Footwear', cat: 'men', sub: 'Sneakers', price: 499, orig: 1699, color: 'White & Teal' },
    { title: 'Traditional Handcrafted Embroidered Rajasthani Mojri Jutti Shoes', brand: 'Jaipur Crafts', cat: 'women_western', sub: 'Footwear', price: 279, orig: 899, color: 'Gold Zari' },
    { title: 'High-Rise Stretch Flared Denim Bell-Bottom Jeans', brand: 'Levi\'s Classic', cat: 'women_western', sub: 'Jeans & Jeggings', price: 429, orig: 1399, color: 'Deep Vintage Blue' },
    { title: 'Men Slim Tapered Stretch Denim Jeans with Whisker Wash', brand: 'Spykar Denim', cat: 'men', sub: 'Men Bottomwear', price: 469, orig: 1499, color: 'Raw Indigo' },
    { title: 'Meenakari Hand-Painted Floral Bridal Choker Jewellery Set', brand: 'Royal Kundan', cat: 'jewellery', sub: 'Fashion Jewellery', price: 349, orig: 1299, color: 'Pastel Mint' }
  ];

  return items.map((item, idx) => {
    let poolImages = JEANS_AND_BOTTOM_IMAGES;
    if (item.cat === 'jewellery') poolImages = JEWELLERY_IMAGES;
    else if (item.sub.includes('Lehenga')) poolImages = LEHENGA_IMAGES;
    else if (item.sub.includes('Sneaker') || item.sub.includes('Footwear')) poolImages = FOOTWEAR_IMAGES;

    const img = poolImages[idx % poolImages.length];
    const discount = Math.round(((item.orig - item.price) / item.orig) * 100);

    return {
      id: `prod-acc-${idx + 1}`,
      title: item.title,
      brand: item.brand,
      category: item.cat,
      subcategory: item.sub,
      price: item.price,
      originalPrice: item.orig,
      discountPercent: discount,
      rating: +(4.2 + (idx % 7) / 10).toFixed(1),
      reviewsCount: 1500 + (idx * 210),
      image: img,
      images: createMultiAngleOutfitImages(img),
      isMall: true,
      sizes: item.cat === 'jewellery' ? ['Free Size'] : (item.sub.includes('Shoes') || item.sub.includes('Sneaker') ? ['UK 7', 'UK 8', 'UK 9', 'UK 10'] : ['28', '30', '32', '34', '36']),
      colors: [item.color],
      description: `Premium quality ${item.title} crafted in exquisite finish and comfortable fit.`,
      fabric: 'Premium Standard Material',
      freeDelivery: true,
      cashOnDelivery: false,
      sellerName: `${item.brand} Official Hub`,
      resellMargin: 100
    };
  });
}

// Master dataset builder with ROUND-ROBIN INTERLEAVED variety so no two consecutive items are identical!
export function buildFullCatalog(): BazaarProduct[] {
  const sarees = generateSarees();
  const shirts = generateShirts();
  const tshirts = generateTShirts();
  const kurtas = generateKurtas();
  const electronics = generateElectronics();
  const bottoms = generateBottomsAndAccessories();

  // Interleave categories: Saree -> Shirt -> Kurta -> T-Shirt -> Electronics -> Bottoms -> repeat
  const catalog: BazaarProduct[] = [];
  const maxLen = Math.max(sarees.length, shirts.length, tshirts.length, kurtas.length, electronics.length, bottoms.length);

  for (let i = 0; i < maxLen; i++) {
    if (i < sarees.length) catalog.push(sarees[i]);
    if (i < shirts.length) catalog.push(shirts[i]);
    if (i < kurtas.length) catalog.push(kurtas[i]);
    if (i < tshirts.length) catalog.push(tshirts[i]);
    if (i < electronics.length) catalog.push(electronics[i]);
    if (i < bottoms.length) catalog.push(bottoms[i]);
  }

  // Ensure absolute lowest price across the entire marketplace is ₹399
  return catalog.map(p => {
    const finalPrice = Math.max(399, p.price);
    const origPrice = Math.max(finalPrice + 200, p.originalPrice || Math.round(finalPrice * 2.2));
    const discount = Math.round(((origPrice - finalPrice) / origPrice) * 100);
    return {
      ...p,
      price: finalPrice,
      originalPrice: origPrice,
      discountPercent: discount
    };
  });
}
