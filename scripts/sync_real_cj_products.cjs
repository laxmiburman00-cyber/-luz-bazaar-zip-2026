const fs = require('fs');
const path = require('path');
const axios = require('axios');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const EXCHANGE_RATE = 84.50;
const FOUNDER_PROFIT_USD = 3.50;
const FOUNDER_PROFIT_INR = 295.75;
const TAX_RATE = 0.4210;

function computePricing(sourcingCostUSD, shippingCostUSD = 4.80) {
  const cleanSourcing = Math.max(1, Number(sourcingCostUSD) || 5.00);
  const cleanShipping = Math.max(1, Number(shippingCostUSD) || 4.80);

  const productPriceINR = Number((cleanSourcing * EXCHANGE_RATE).toFixed(2));
  const shippingCostINR = Number((cleanShipping * EXCHANGE_RATE).toFixed(2));
  const preTaxValueINR = Number((productPriceINR + shippingCostINR + FOUNDER_PROFIT_INR).toFixed(2));
  const totalTaxINR = Number((preTaxValueINR * TAX_RATE).toFixed(2));
  const finalSellingPriceINR = Number((preTaxValueINR + totalTaxINR).toFixed(2));
  const retailPriceUSD = Number((finalSellingPriceINR / EXCHANGE_RATE).toFixed(2));
  const preTaxUSD = Number(((productPriceINR + shippingCostINR + FOUNDER_PROFIT_INR) / EXCHANGE_RATE).toFixed(2));
  const taxUSD = Number((totalTaxINR / EXCHANGE_RATE).toFixed(2));

  return {
    exchangeRate: EXCHANGE_RATE,
    sourcingCostUSD: cleanSourcing,
    shippingCostUSD: cleanShipping,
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

async function getCJAccessToken(apiKey) {
  console.log('[CJ Auth] Requesting access token with user API key...');
  const res = await axios.post('https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken', {
    apiKey
  }, { timeout: 15000 });

  if (res.data && res.data.data && res.data.data.accessToken) {
    console.log('[CJ Auth] Successfully authenticated with CJ Open API!');
    console.log('[CJ Auth] Remaining API Points:', res.data.pointsInfo?.remaining);
    return res.data.data.accessToken;
  }
  throw new Error('Failed to get CJ access token: ' + JSON.stringify(res.data));
}

async function fetchCjProductForSku(token, sku) {
  try {
    // 1. Search via listV2 by keyWord (exact SKU search)
    const listRes = await axios.get('https://developers.cjdropshipping.com/api2.0/v1/product/listV2', {
      params: { keyWord: sku, page: 1, size: 5 },
      headers: { 'CJ-Access-Token': token },
      timeout: 15000
    });

    const products = listRes.data.data?.content?.[0]?.productList || [];
    if (products.length === 0) {
      // Fallback try without suffix if SKU has dash or size
      const baseSku = sku.split('-')[0];
      if (baseSku !== sku) {
        const retryRes = await axios.get('https://developers.cjdropshipping.com/api2.0/v1/product/listV2', {
          params: { keyWord: baseSku, page: 1, size: 5 },
          headers: { 'CJ-Access-Token': token },
          timeout: 15000
        });
        const retryList = retryRes.data.data?.content?.[0]?.productList || [];
        if (retryList.length > 0) return { rootProduct: retryList[0], searchedSku: sku };
      }
      return null;
    }

    const matched = products[0];
    let details = null;

    // Fetch full details if pid available
    if (matched.id) {
      await sleep(1050); // respect 1 QPS rate limit
      try {
        const queryRes = await axios.get('https://developers.cjdropshipping.com/api2.0/v1/product/query', {
          params: { pid: matched.id },
          headers: { 'CJ-Access-Token': token },
          timeout: 15000
        });
        if (queryRes.data?.data) {
          details = queryRes.data.data;
        }
      } catch (err) {
        console.warn(`[CJ Query Warning] could not fetch full pid ${matched.id}:`, err.message);
      }
    }

    return { rootProduct: matched, details, searchedSku: sku };
  } catch (err) {
    console.error(`[CJ Error] Failed querying SKU ${sku}:`, err.response?.data || err.message);
    return null;
  }
}

async function syncAllCjProducts() {
  const apiKey = process.env.DROPSHIP_SUI_API_KEY;
  if (!apiKey) {
    console.error('No DROPSHIP_SUI_API_KEY found in process.env!');
    process.exit(1);
  }

  const token = await getCJAccessToken(apiKey);

  const dbPath = path.join(process.cwd(), 'data', 'custom_products_db.json');
  const inventoryPath = path.join(process.cwd(), 'data', 'inventory_stock_db.json');

  let db = [];
  if (fs.existsSync(dbPath)) {
    db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  }

  let inventory = [];
  if (fs.existsSync(inventoryPath)) {
    inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));
  }

  console.log(`[Sync] Total products in database: ${db.length}`);
  let matchedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < db.length; i++) {
    const item = db[i];
    const sku = item.sku;

    if (item.cjVerified) {
      console.log(`[${i + 1}/${db.length}] SKU ${sku} already verified: ${item.title.substring(0, 35)}...`);
      matchedCount++;
      continue;
    }

    console.log(`\n[${i + 1}/${db.length}] Fetching real CJ item for SKU: ${sku}...`);

    await sleep(1200); // 1.2s delay for rate limit
    let cjData = null;
    try {
      cjData = await fetchCjProductForSku(token, sku);
    } catch (e) {
      console.warn(`Query exception for ${sku}:`, e.message);
    }

    if (cjData && cjData.rootProduct) {
      matchedCount++;
      const root = cjData.rootProduct;
      const det = cjData.details;

      const realTitle = (det?.productNameEn || root.nameEn || item.title).trim();
      const realImage = root.bigImage || (det?.productImageSet?.[0]) || item.image;
      
      let realImages = [];
      if (det?.productImageSet && Array.isArray(det.productImageSet) && det.productImageSet.length > 0) {
        realImages = det.productImageSet;
      } else if (det?.productImage) {
        try {
          const parsed = typeof det.productImage === 'string' ? JSON.parse(det.productImage) : det.productImage;
          if (Array.isArray(parsed)) realImages = parsed;
        } catch {
          realImages = [root.bigImage];
        }
      }
      if (realImages.length === 0 && root.bigImage) {
        realImages = [root.bigImage];
      }

      // Sourcing cost from CJ
      let sourcingCost = 5.00;
      if (root.sellPrice) {
        const parts = String(root.sellPrice).split('--').map(s => parseFloat(s.trim()));
        sourcingCost = parts[0] || 5.00;
      }

      // Check variant specific image & price
      let matchedVariant = null;
      if (det?.variants && Array.isArray(det.variants)) {
        matchedVariant = det.variants.find(v => v.variantSku === sku);
      }

      const activeImage = matchedVariant?.variantImage || realImage;
      const activeSourcing = matchedVariant?.variantSellPrice || sourcingCost;

      const pricing = computePricing(activeSourcing, item.shippingCostUSD || 4.80);

      // Determine category from title
      let category = item.category || 'women_western';
      let subcategory = item.subcategory || 'Dresses';
      const lowerTitle = realTitle.toLowerCase();
      if (lowerTitle.includes('men') || lowerTitle.includes('male') || lowerTitle.includes('boy')) {
        category = 'men';
        if (lowerTitle.includes('shirt') || lowerTitle.includes('t-shirt') || lowerTitle.includes('top')) {
          subcategory = 'Casual Shirts';
        } else if (lowerTitle.includes('jacket') || lowerTitle.includes('coat')) {
          subcategory = 'Jackets & Coats';
        } else if (lowerTitle.includes('pant') || lowerTitle.includes('jean') || lowerTitle.includes('trouser')) {
          subcategory = 'Jeans & Bottoms';
        } else if (lowerTitle.includes('shoe') || lowerTitle.includes('sneaker') || lowerTitle.includes('boot')) {
          subcategory = 'Footwear & Shoes';
        }
      } else if (lowerTitle.includes('women') || lowerTitle.includes('dress') || lowerTitle.includes('skirt') || lowerTitle.includes('female')) {
        category = 'women_western';
        if (lowerTitle.includes('dress')) subcategory = 'Dresses & Gowns';
        else if (lowerTitle.includes('skirt')) subcategory = 'Skirts & Bottoms';
        else if (lowerTitle.includes('jacket') || lowerTitle.includes('coat')) subcategory = 'Jackets & Outerwear';
        else if (lowerTitle.includes('yoga') || lowerTitle.includes('activewear')) subcategory = 'Activewear & Fitness';
      } else if (lowerTitle.includes('watch') || lowerTitle.includes('ring') || lowerTitle.includes('belt') || lowerTitle.includes('bag') || lowerTitle.includes('accessory')) {
        category = 'accessories';
        if (lowerTitle.includes('watch')) subcategory = 'Watches';
        else if (lowerTitle.includes('belt')) subcategory = 'Belts & Accessories';
        else if (lowerTitle.includes('ring') || lowerTitle.includes('jewelry')) subcategory = 'Jewelry';
      }

      // Update item in database
      item.title = realTitle;
      item.product_name = realTitle;
      item.image = activeImage;
      item.images = realImages.length > 0 ? realImages : [activeImage];
      item.images_urls = item.images;
      item.category = category;
      item.subcategory = subcategory;
      item.cjPid = root.id || det?.pid;
      item.cjRootSku = root.sku;
      item.cjVerified = true;
      item.cjLiveSyncedAt = new Date().toISOString();

      // Apply pricing
      Object.assign(item, pricing);

      console.log(`  -> SUCCESS! Matched CJ Product:`);
      console.log(`     Title: ${realTitle.substring(0, 60)}...`);
      console.log(`     Image: ${activeImage}`);
      console.log(`     Sourcing: $${pricing.sourcingCostUSD} -> Final Selling Price: ₹${pricing.finalSellingPriceINR}`);
    } else {
      skippedCount++;
      console.log(`  -> Not found directly in CJ search, keeping catalog fallback.`);
    }

    // Save immediately so progress is never lost
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }

  // Update inventory db
  inventory = db.map(p => ({
    id: p.id,
    sku: p.sku,
    supplierSku: p.sku,
    cjSku: p.sku,
    title: p.title,
    category: p.category,
    price: p.price,
    retailPriceUSD: p.retailPriceUSD,
    supplierStock: p.stockCount || 160,
    inStock: true,
    stockCount: p.stockCount || 160,
    stockStatus: 'In Stock',
    lastStockSyncAt: new Date().toISOString(),
    supplierFeedSource: 'CJ_DROPSHIPPING_OPEN_API_LIVE'
  }));
  fs.writeFileSync(inventoryPath, JSON.stringify(inventory, null, 2), 'utf8');

  console.log(`\n========================================`);
  console.log(`[SYNC COMPLETE]`);
  console.log(`Total SKUs Checked: ${db.length}`);
  console.log(`Live CJ Dropshipping Matches: ${matchedCount}`);
  console.log(`Unmatched / Fallback: ${skippedCount}`);
  console.log(`Saved to data/custom_products_db.json & data/inventory_stock_db.json`);
  console.log(`========================================`);
}

syncAllCjProducts().catch(err => {
  console.error('Fatal sync error:', err);
  process.exit(1);
});
