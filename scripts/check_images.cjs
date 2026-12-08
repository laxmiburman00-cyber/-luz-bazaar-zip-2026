const fs = require('fs');
const axios = require('axios');

async function checkFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, 'utf8');
  const urls = [...new Set(text.match(/https:\/\/images\.unsplash\.com\/[^\s"'\`,]+/g) || [])];
  console.log(`Checking ${urls.length} URLs in ${filePath}...`);
  const broken = [];
  for (const u of urls) {
    try {
      const res = await axios.head(u, { timeout: 3500 });
      if (res.status >= 400) broken.push(u);
    } catch (e) {
      broken.push(u);
    }
  }
  return broken;
}

async function main() {
  const brokenCj = await checkFile('src/data/syncedCjOutfits.ts');
  console.log('Broken in syncedCjOutfits:', brokenCj);
  const brokenBp = await checkFile('src/data/bazaarProducts.ts');
  console.log('Broken in bazaarProducts:', brokenBp);
  const brokenDb = await checkFile('data/custom_products_db.json');
  console.log('Broken in custom_products_db:', brokenDb);
}
main();
