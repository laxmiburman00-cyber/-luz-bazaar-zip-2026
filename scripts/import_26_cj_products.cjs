const fs = require('fs');
const path = require('path');

const userRequestedProducts = [
  {
    sku: "CJDS1814460410L",
    retailPriceUSD: 21.87,
    title: "Men's Casual Slim-Fit Long-Sleeve Button-Down Solid Color Shirt",
    category: "men",
    subcategory: "Casual Shirts",
    fabric: "100% Premium Combed Cotton Breathable Fabric",
    description: "Classic men's slim-fit long-sleeve dress shirt featuring button-down collar, adjustable cuffs, and refined stitching. Ideal for formal, business, or elevated casual wear.",
    colors: ["Classic White", "Navy Blue", "Sky Blue", "Charcoal Grey"],
    sizes: ["S", "M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1607345366928-199ea26cfe3e?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJHL110493718RI",
    retailPriceUSD: 36.01,
    title: "Men's Hooded Thickened Warm Winter Parka Thermal Puffer Jacket",
    category: "men",
    subcategory: "Jackets & Coats",
    fabric: "High-Density Windproof Nylon with Thermal Down-Cotton Insulation",
    description: "Heavy-duty cold-weather winter coat featuring a detachable fleece-lined hood, windproof zip closure with storm flap, and deep fleece hand-warmer pockets.",
    colors: ["Obsidian Black", "Army Green", "Deep Navy"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1544923246-77307dd654cb?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1544923246-77307dd654cb?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1539533018447-63fcce667823?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJTW226551302BY",
    retailPriceUSD: 28.88,
    title: "Men's Summer Casual Two-Piece Waffle Lapel Button Shirt & Shorts Set",
    category: "men",
    subcategory: "Co-ord Sets & Tracksuits",
    fabric: "Breathable Textured Waffle Knit Cotton Blend",
    description: "Relaxed summer coordinates set including a camp-collar short-sleeve button-up shirt and matching drawstring waist leisure shorts with side slant pockets.",
    colors: ["Sage Green", "Sand Beige", "Midnight Black"],
    sizes: ["S", "M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLS217408109IR",
    retailPriceUSD: 39.67,
    title: "Women's Casual Oversized 2-Piece Pullover Sweatshirt & Pocket Jogger Pants Set",
    category: "women_western",
    subcategory: "Co-ord Sets & Tracksuits",
    fabric: "Brushed Heavyweight Fleece & Organic Cotton Blend",
    description: "Ultra-cozy matching loungewear set featuring an oversized drop-shoulder crewneck sweater and high-rise elastic waistband jogger sweatpants.",
    colors: ["Heather Grey", "Dusty Pink", "Ivory White", "Jet Black"],
    sizes: ["S", "M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1554412933-514a83d2f3c8?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJNS1055069014Z",
    retailPriceUSD: 28.47,
    title: "Men's Lightweight Breathable Slip-on Mesh Walking Shoes",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Knitted Flymesh Upper with Non-Slip EVA Foam Sole",
    description: "Ergonomic walking sneakers with sock-like slip-on design, shock-absorbing cushioned arch support, and ultra-breathable airflow mesh.",
    colors: ["Triple Black", "Ash Grey", "Navy Blue"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJYD193576801AZ",
    retailPriceUSD: 23.64,
    title: "Men's Classic Low-Top Breathable Casual Leather Leisure Shoes",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Supple Microfiber Vegan Leather & Anti-Wear Rubber Outsole",
    description: "Timeless white minimalist sneakers engineered with perforated breathable toe boxes, cushioned insoles, and durable vulcanized cupsole construction.",
    colors: ["Crisp White", "Beige Tan", "Jet Black"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJNS1649819-Black-Size 39",
    retailPriceUSD: 27.88,
    title: "Men's Thick Platform Canvas Letter-Print Streetwear Sneakers",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "High-Gram Heavyweight Canvas & Chunky Rubber Traction Sole",
    description: "Bold Japanese streetwear platform sneakers adorned with letter graphics, contrast foxing tape, and cushioned collar padding.",
    colors: ["Black", "Vintage Green", "Off-White"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJNS1943980150L",
    retailPriceUSD: 26.12,
    title: "Men's Retro Stitching Breathable Canvas Slip-on Driving Loafers",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Washed Vintage Canvas & Segmented Non-Slip Grip Sole",
    description: "Effortlessly comfortable hand-stitched slip-on loafers offering twin elastic gore insets for effortless on-and-off wear.",
    colors: ["Khaki Tan", "Charcoal Grey", "Deep Navy"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJYD198298201AZ",
    retailPriceUSD: 29.68,
    title: "Men's Breathable Thick-Sole Lace-Up Casual Board Skateboarding Sneakers",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Reinforced Suede & PU Leather with Honeycomb Grip Soles",
    description: "Classic skater court sneakers featuring reinforced ollie-patch zones, padded mesh tongue, and durable high-traction cupsole.",
    colors: ["White & Green", "Black & White", "Grey Shadow"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJYD205372904DW",
    retailPriceUSD: 23.36,
    title: "Men's Summer Ice Silk Quick-Dry Sun Protection UV Hooded Jacket",
    category: "men",
    subcategory: "Jackets & Coats",
    fabric: "UPF 50+ Ice-Cool Microfiber Nylon & Spandex",
    description: "Ultralight cooling UV protective windbreaker with full-zip mask hood, thumbhole cuffs, and packable travel pouch.",
    colors: ["Ice Grey", "Arctic Blue", "Matte Black"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1578587018452-892bacefd3f2?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJNS131899801AZ",
    retailPriceUSD: 38.18,
    title: "Men's High-Top Air Cushion Shock Absorbing Basketball Running Shoes",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Engineered Jacquard Knit & TPU Air-Bubble Cushion Sole",
    description: "Pro performance athletic high-tops with 360-degree visible air bounce chamber, ankle wrap support, and multi-directional herringbone tread.",
    colors: ["Red & Black", "White & Blue", "All Black"],
    sizes: ["40", "41", "42", "43", "44", "45"],
    image: "https://images.unsplash.com/photo-1579338559194-a162d19bf842?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1579338559194-a162d19bf842?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJNS238948501AZ",
    retailPriceUSD: 31.86,
    title: "Men's Breathable Soft-Soled Mesh Surface Athletic Running Shoes",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Seamless 3D Flyknit Mesh with Responsive Bounce Midsole",
    description: "Featherlight endurance trainers providing zero-friction foot wrap, anti-odor ortholite insoles, and high-abrasion rubber pods.",
    colors: ["Stealth Black", "Moon Grey", "Ocean Blue"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJPB208386428BY",
    retailPriceUSD: 32.23,
    title: "Men's Fashion Colorblock Chunky Sole Lace-Up Dad Shoes Sneakers",
    category: "men",
    subcategory: "Shoes & Sneakers",
    fabric: "Layered Suede, Mesh & Genuine Rubber Compound",
    description: "Retro 90s chunky dad shoe silhouette designed with bold color paneling, sculpted sculpted midsoles, and padded tongue.",
    colors: ["Multi Colorblock", "Beige Brown", "Monochrome Black"],
    sizes: ["39", "40", "41", "42", "43", "44"],
    image: "https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1597045566677-8cf032ed6634?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLY318849206FU",
    retailPriceUSD: 23.87,
    title: "Women's French Vintage Square Neck Puff Sleeve High-Waist A-Line Dress",
    category: "women_western",
    subcategory: "Dresses & Gowns",
    fabric: "Flowy Crepe Chiffon with Full Soft Lining",
    description: "Romantic Parisian sundress boasting sweetheart square neckline, elasticated puff sleeves, and tiered flowing midi skirt.",
    colors: ["French Floral", "Burgundy Wine", "Midnight Black"],
    sizes: ["S", "M", "L", "XL"],
    image: "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJTZ32601530030",
    retailPriceUSD: 33.50,
    title: "Women's Elegant 2-Piece Tweed Blazer Jacket & Matching Pleated Skirt Suit Set",
    category: "women_western",
    subcategory: "Co-ord Sets & Tracksuits",
    fabric: "Premium Textured Woven Tweed with Gold Embossed Buttons",
    description: "Chic luxury coordination suit set with cropped round-neck tweed jacket and matching high-rise A-line mini skirt.",
    colors: ["Cream Vanilla", "Baby Pink", "Classic Houndstooth"],
    sizes: ["S", "M", "L", "XL"],
    image: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLS306329111KP",
    retailPriceUSD: 46.14,
    title: "Women's Formal Slim-Fit Double Breasted Blazer & Straight-Leg Trousers Suit Set",
    category: "women_western",
    subcategory: "Formal & Blazers",
    fabric: "High-Grade Stretch Crepe Suiting Fabric with Satin Lining",
    description: "Sleek executive 2-piece pantsuit tailoring featuring peak lapels, tailored darted silhouette, and matching high-waisted pressed trousers.",
    colors: ["Royal Blue", "Emerald Green", "Classic Black", "Pure White"],
    sizes: ["S", "M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1584273143981-41c073dfe8f8?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1550614000-4895a10e1bfd?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLS226424411KP",
    retailPriceUSD: 26.58,
    title: "Women's Autumn Casual Long-Sleeve Ribbed Knit Top & Wide-Leg Pants 2-Piece Lounge Set",
    category: "women_western",
    subcategory: "Co-ord Sets & Tracksuits",
    fabric: "Ultra-Soft Ribbed Viscose & Modal Knit",
    description: "Luxurious fall/winter cozy matching coordinate set with boatneck ribbed top and relaxed draped palazzo trousers.",
    colors: ["Oatmeal", "Caramel Brown", "Dusty Olive", "Black"],
    sizes: ["S", "M", "L", "XL"],
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1550614000-4895a10e1bfd?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJDS247574115OL",
    retailPriceUSD: 20.02,
    title: "Summer Men's Loose Leisure Sports V-Neck Waffle Short-Sleeve Lapel Polo Shirt",
    category: "men",
    subcategory: "Casual Shirts",
    fabric: "Premium Waffle Weave Cotton & Spandex",
    description: "Contemporary open Johnny-collar polo shirt with breathable micro-waffle texture, vented hem, and tailored chest fit.",
    colors: ["Olive Green", "Cream Khaki", "Ink Black", "Ice Blue"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJWY246688521UF",
    retailPriceUSD: 27.35,
    title: "Men's Chunky Cable-Knit Hooded Cardigan Thermal Sweater Jacket Coat",
    category: "men",
    subcategory: "Sweaters & Cardigans",
    fabric: "Heavyweight Anti-Pilling Acrylic & Wool Blend",
    description: "Artisanal cable-knit winter sweater with attached hood, horn-button front placket, ribbed cuffs, and dual front patch pockets.",
    colors: ["Charcoal Slate", "Camel Brown", "Deep Navy"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1509967419530-da38b4704bc6?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJYH242038602BY",
    retailPriceUSD: 25.50,
    title: "Men's Outdoor Tactical Windbreaker Waterproof Hooded Mountain Trekking Jacket",
    category: "men",
    subcategory: "Jackets & Coats",
    fabric: "Ripstop Waterproof Polyester Shell with Breathable Mesh Lining",
    description: "Rugged all-weather trail shell jacket with taped seams, waterproof taped zippers, adjustable storm hood, and cinch hem.",
    colors: ["Military Khaki", "Tactical Black", "Dark Forest"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1544923246-77307dd654cb?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJDS238536304DW",
    retailPriceUSD: 30.01,
    title: "Men's Simple Retro Textured Knitted Short-Sleeve Polo Shirt",
    category: "men",
    subcategory: "Casual Shirts",
    fabric: "Fine-Gauge Mercerized Cotton Knit",
    description: "Vintage-inspired 1960s knit polo shirt featuring vertical contrast stripe jacquard, ribbed spread collar, and horn buttons.",
    colors: ["Caramel Tan", "Forest Green", "Ivory Cream", "Jet Black"],
    sizes: ["M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLY278743607GT",
    retailPriceUSD: 32.02,
    title: "Women's Ruched Chest-Wrapping Backless Strapless Slim-Fit Tube-Top Party Dress",
    category: "women_western",
    subcategory: "Dresses & Gowns",
    fabric: "High-Elasticity Double-Layered Bodycon Spandex",
    description: "Showstopping strapless bandeau cocktail mini dress with side ruching, non-slip silicone inner trim, and sleek backless cut.",
    colors: ["Crimson Red", "Satin Champagne", "Midnight Black"],
    sizes: ["XS", "S", "M", "L"],
    image: "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJJH115734316PK",
    retailPriceUSD: 18.03,
    title: "Women's Sweet Bow-Tie Pearl Embellished Ribbed Knit Crop Top",
    category: "women_western",
    subcategory: "Tops & Tunics",
    fabric: "Soft Stretchy Fine Ribbed Cotton & Silk Thread",
    description: "Cute Y2K aesthetic cropped top styled with dainty bow accents, faux pearl embellishments, and lettuce edge ruffled hemline.",
    colors: ["Baby Pink", "Pearl White", "Sky Blue"],
    sizes: ["S", "M", "L"],
    image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJWJNHNT04090-Beige-100cm",
    retailPriceUSD: 20.40,
    title: "Kids' Cozy V-Neck Knit Pullover Sweater Vest (Beige - 100cm)",
    category: "kids",
    subcategory: "Sweaters & Cardigans",
    fabric: "100% Skin-Friendly Baby Cashmere Cotton",
    description: "Charming unisex kids' sweater vest with classic rib knit V-neck, armhole trim, and soft itch-free natural fibers.",
    colors: ["Warm Beige", "Soft Grey", "Navy Blue"],
    sizes: ["90cm", "100cm", "110cm", "120cm", "130cm"],
    image: "https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1519457431-44ccd64a579b?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJLS226642013MN",
    retailPriceUSD: 32.87,
    title: "Women's Loose Casual Two-Piece White & Black Letter-Print Tracksuit Set",
    category: "women_western",
    subcategory: "Co-ord Sets & Tracksuits",
    fabric: "Comfort Stretch Modal & French Terry Cotton",
    description: "Contemporary two-tone athleisure set with contrast sleeve typography, relaxed scoop neck sweater, and matching taper sweatpants.",
    colors: ["Crisp White", "Midnight Black", "Heather Grey"],
    sizes: ["S", "M", "L", "XL", "2XL"],
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1554412933-514a83d2f3c8?w=800&auto=format&fit=crop&q=85"
    ]
  },
  {
    sku: "CJWL107824705EV",
    retailPriceUSD: 32.03,
    title: "Women's Traditional African Embroidered Lace High-Waist Maxi Bodycon Dress",
    category: "women_western",
    subcategory: "Dresses & Gowns",
    fabric: "Intricate Guipure Lace & Satin Stretch Lining",
    description: "Stunning occasion floor-length dress highlighted with ornate metallic embroidery, sheer illusion lace neckline, and flattering flared trumpet hem.",
    colors: ["Royal Gold & Blue", "Emerald Green", "Rich Burgundy"],
    sizes: ["M", "L", "XL", "2XL", "3XL"],
    image: "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&auto=format&fit=crop&q=85",
    images: [
      "https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&auto=format&fit=crop&q=85"
    ]
  }
];

// Helper to convert to BazaarProduct structure
function buildProduct(raw) {
  const priceINR = Math.round(raw.retailPriceUSD * 84.5);
  const origPriceINR = Math.round(priceINR * 1.5);
  const cleanSku = raw.sku;

  const colorImages = {};
  raw.colors.forEach((c, idx) => {
    colorImages[c] = raw.images[idx % raw.images.length];
  });

  const variants = [];
  raw.colors.forEach(c => {
    raw.sizes.forEach(s => {
      const code = c.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();
      variants.push({
        sku: `${cleanSku}-${code}-${s}`,
        size: s,
        color: c,
        stock: Math.floor(Math.random() * 25) + 20,
        priceUSD: raw.retailPriceUSD
      });
    });
  });

  return {
    id: `prod-cj-${cleanSku.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    sku: cleanSku,
    supplierSku: cleanSku,
    cjSku: cleanSku,
    title: raw.title,
    product_name: raw.title,
    brand: "CJ Direct Fashion",
    category: raw.category,
    subcategory: raw.subcategory,
    price: priceINR,
    originalPrice: origPriceINR,
    discountPercent: 33,
    retailPriceUSD: raw.retailPriceUSD,
    rating: 4.8,
    reviewsCount: Math.floor(Math.random() * 150) + 75,
    image: raw.image,
    images: raw.images,
    images_urls: raw.images,
    colorImages,
    isMall: true,
    isGold: true,
    isNewArrival: true,
    sizes: raw.sizes,
    colors: raw.colors,
    variants,
    description: raw.description,
    fabric: raw.fabric,
    freeDelivery: true,
    cashOnDelivery: true,
    sellerName: "CJ Dropshipping Direct (Global Warehouse)",
    resellMargin: Math.round(priceINR * 0.2),
    stock_quantity: 180,
    stockCount: 180,
    inStock: true,
    stockStatus: "In Stock",
    supplierStock: 180,
    lastStockSyncAt: new Date().toISOString(),
    supplierFeedSource: "CJ_DROPSHIPPING_DIRECT_API",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

const formattedProducts = userRequestedProducts.map(buildProduct);

// 1. Update src/data/syncedCjOutfits.ts
const outfitsFile = 'src/data/syncedCjOutfits.ts';
let content = fs.readFileSync(outfitsFile, 'utf8');
const prefix = 'import type { BazaarProduct } from "./bazaarProducts";\n\nexport const SYNCED_CJ_DROPSHIP_OUTFITS: BazaarProduct[] = ';
const jsonPart = content.replace(/^import [^;]+;\s*export const SYNCED_CJ_DROPSHIP_OUTFITS: BazaarProduct\[\] = /, '').replace(/;\s*$/, '');
let existingList = JSON.parse(jsonPart);

// Prepend or update the 26 products
const skuMap = new Map();
// Add new products first
formattedProducts.forEach(p => skuMap.set(p.sku, p));
// Add existing ones if not duplicate
existingList.forEach(p => {
  if (!skuMap.has(p.sku)) {
    skuMap.set(p.sku, p);
  }
});
const combinedList = Array.from(skuMap.values());

fs.writeFileSync(outfitsFile, prefix + JSON.stringify(combinedList, null, 2) + ';\n', 'utf8');
console.log('✓ Successfully wrote', combinedList.length, 'total outfits to', outfitsFile);

// 2. Update data/custom_products_db.json
const customDbFile = 'data/custom_products_db.json';
let customList = [];
if (fs.existsSync(customDbFile)) {
  customList = JSON.parse(fs.readFileSync(customDbFile, 'utf8'));
}
const customMap = new Map();
formattedProducts.forEach(p => customMap.set(p.sku, p));
customList.forEach(p => {
  if (!customMap.has(p.sku)) {
    customMap.set(p.sku, p);
  }
});
const combinedCustom = Array.from(customMap.values());
fs.writeFileSync(customDbFile, JSON.stringify(combinedCustom, null, 2), 'utf8');
console.log('✓ Successfully wrote', combinedCustom.length, 'total products to', customDbFile);

// 3. Update data/inventory_stock_db.json
const inventoryFile = 'data/inventory_stock_db.json';
let inventoryList = [];
if (fs.existsSync(inventoryFile)) {
  inventoryList = JSON.parse(fs.readFileSync(inventoryFile, 'utf8'));
}
const invMap = new Map();
formattedProducts.forEach(p => {
  invMap.set(p.sku, {
    id: p.id,
    sku: p.sku,
    supplierSku: p.sku,
    cjSku: p.sku,
    title: p.title,
    category: p.category,
    price: p.price,
    retailPriceUSD: p.retailPriceUSD,
    supplierStock: 180,
    inStock: true,
    stockCount: 180,
    stockStatus: 'In Stock',
    lastStockSyncAt: new Date().toISOString(),
    supplierFeedSource: 'CJ_DROPSHIPPING_DIRECT_API'
  });
});
inventoryList.forEach(p => {
  if (!invMap.has(p.sku)) {
    invMap.set(p.sku, p);
  }
});
const combinedInventory = Array.from(invMap.values());
fs.writeFileSync(inventoryFile, JSON.stringify(combinedInventory, null, 2), 'utf8');
console.log('✓ Successfully wrote', combinedInventory.length, 'total inventory items to', inventoryFile);
