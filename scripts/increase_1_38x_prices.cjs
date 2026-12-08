const fs = require('fs');
const path = require('path');

const MULTIPLIER = 1.38;

// 1. Process src/data/syncedCjOutfits.ts
const outfitsFile = path.join(process.cwd(), 'src', 'data', 'syncedCjOutfits.ts');
let content = fs.readFileSync(outfitsFile, 'utf8');
const prefix = 'import type { BazaarProduct } from "./bazaarProducts";\n\nexport const SYNCED_CJ_DROPSHIP_OUTFITS: BazaarProduct[] = ';
const jsonPart = content.replace(/^import [^;]+;\s*export const SYNCED_CJ_DROPSHIP_OUTFITS: BazaarProduct\[\] = /, '').replace(/;\s*$/, '');
let outfits = JSON.parse(jsonPart);

outfits.forEach(p => {
  if (typeof p.price === 'number') {
    p.price = Math.round(p.price * MULTIPLIER);
  }
  if (typeof p.originalPrice === 'number') {
    p.originalPrice = Math.round(p.originalPrice * MULTIPLIER);
  }
  if (typeof p.retailPriceUSD === 'number') {
    p.retailPriceUSD = Number((p.retailPriceUSD * MULTIPLIER).toFixed(2));
  }
  if (typeof p.resellMargin === 'number') {
    p.resellMargin = Math.round(p.resellMargin * MULTIPLIER);
  }
  if (typeof p.finalSellingPriceINR === 'number') {
    p.finalSellingPriceINR = Math.round(p.finalSellingPriceINR * MULTIPLIER);
  }
  if (typeof p.productPriceINR === 'number') {
    p.productPriceINR = Math.round(p.productPriceINR * MULTIPLIER);
  }
  if (Array.isArray(p.variants)) {
    p.variants.forEach(v => {
      if (typeof v.priceUSD === 'number') {
        v.priceUSD = Number((v.priceUSD * MULTIPLIER).toFixed(2));
      }
    });
  }
  if (typeof p.userProfitUSD === 'number' && typeof p.sourcingCostUSD === 'number') {
    p.userProfitUSD = Number(((p.retailPriceUSD || 0) - (p.shippingCostUSD || 0) - (p.sourcingCostUSD || 0)).toFixed(2));
  }
  if (typeof p.originalPrice === 'number' && typeof p.price === 'number' && p.originalPrice > p.price) {
    p.discountPercent = Math.max(1, Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100));
  }
});

fs.writeFileSync(outfitsFile, prefix + JSON.stringify(outfits, null, 2) + ';\n', 'utf8');
console.log(`✓ Updated ${outfits.length} outfits in ${outfitsFile} with ${MULTIPLIER}x multiplier`);

// 2. Process data/custom_products_db.json
const customDbFile = path.join(process.cwd(), 'data', 'custom_products_db.json');
if (fs.existsSync(customDbFile)) {
  let customProducts = JSON.parse(fs.readFileSync(customDbFile, 'utf8'));
  customProducts.forEach(p => {
    if (typeof p.price === 'number') {
      p.price = Math.round(p.price * MULTIPLIER);
    }
    if (typeof p.originalPrice === 'number') {
      p.originalPrice = Math.round(p.originalPrice * MULTIPLIER);
    }
    if (typeof p.retailPriceUSD === 'number') {
      p.retailPriceUSD = Number((p.retailPriceUSD * MULTIPLIER).toFixed(2));
    }
    if (typeof p.resellMargin === 'number') {
      p.resellMargin = Math.round(p.resellMargin * MULTIPLIER);
    }
    if (typeof p.finalSellingPriceINR === 'number') {
      p.finalSellingPriceINR = Math.round(p.finalSellingPriceINR * MULTIPLIER);
    }
    if (typeof p.productPriceINR === 'number') {
      p.productPriceINR = Math.round(p.productPriceINR * MULTIPLIER);
    }
    if (Array.isArray(p.variants)) {
      p.variants.forEach(v => {
        if (typeof v.priceUSD === 'number') {
          v.priceUSD = Number((v.priceUSD * MULTIPLIER).toFixed(2));
        }
      });
    }
    if (typeof p.userProfitUSD === 'number' && typeof p.sourcingCostUSD === 'number') {
      p.userProfitUSD = Number(((p.retailPriceUSD || 0) - (p.shippingCostUSD || 0) - (p.sourcingCostUSD || 0)).toFixed(2));
    }
    if (typeof p.originalPrice === 'number' && typeof p.price === 'number' && p.originalPrice > p.price) {
      p.discountPercent = Math.max(1, Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100));
    }
  });
  fs.writeFileSync(customDbFile, JSON.stringify(customProducts, null, 2), 'utf8');
  console.log(`✓ Updated ${customProducts.length} products in ${customDbFile} with ${MULTIPLIER}x multiplier`);
}

// 3. Process data/inventory_stock_db.json
const inventoryFile = path.join(process.cwd(), 'data', 'inventory_stock_db.json');
if (fs.existsSync(inventoryFile)) {
  let inventory = JSON.parse(fs.readFileSync(inventoryFile, 'utf8'));
  inventory.forEach(p => {
    if (typeof p.price === 'number') {
      p.price = Math.round(p.price * MULTIPLIER);
    }
    if (typeof p.retailPriceUSD === 'number') {
      p.retailPriceUSD = Number((p.retailPriceUSD * MULTIPLIER).toFixed(2));
    }
  });
  fs.writeFileSync(inventoryFile, JSON.stringify(inventory, null, 2), 'utf8');
  console.log(`✓ Updated ${inventory.length} items in ${inventoryFile} with ${MULTIPLIER}x multiplier`);
}
