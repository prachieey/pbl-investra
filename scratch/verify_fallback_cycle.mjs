import fs from 'fs';
import { execSync } from 'child_process';

const snap = 'src/data/marketSnapshot.json';
const bak = 'src/data/marketSnapshot.json.bak';

console.log('1. Renaming marketSnapshot.json -> .bak');
fs.renameSync(snap, bak);

try {
  const out1 = execSync('node -e "import(\\"./src/data/stocks.js\\").then(m => console.log(JSON.stringify({isFallback: m.STOCKS[0].isFallback, price: m.STOCKS[0].price, dataSource: m.STOCKS[0].dataSource})))"', { encoding: 'utf-8' });
  console.log('Without snapshot:', out1.trim());
} finally {
  console.log('2. Restoring .bak -> marketSnapshot.json');
  fs.renameSync(bak, snap);
}

const out2 = execSync('node -e "import(\\"./src/data/stocks.js\\").then(m => console.log(JSON.stringify({isFallback: m.STOCKS[0].isFallback, price: m.STOCKS[0].price, dataSource: m.STOCKS[0].dataSource})))"', { encoding: 'utf-8' });
console.log('With restored snapshot:', out2.trim());

