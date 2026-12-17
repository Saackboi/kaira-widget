const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const distDir = path.resolve(__dirname, '..', 'dist');
const src = path.join(distDir, 'kaira.js');
const extDir = path.resolve(__dirname, '..', 'extensions');
const svgIcon = path.resolve(__dirname, '..', 'src', 'assets', 'kaira-k-light.svg');

const FONT_ASSETS = [
  'OpenDyslexic-Regular.woff2',
  'OpenDyslexic-Bold.woff2',
  'OpenDyslexic-OFL.txt',
];
const SIZES = [16, 48, 128];

for (const name of fs.readdirSync(extDir)) {
  const dir = path.join(extDir, name);
  if (!fs.statSync(dir).isDirectory()) continue;

  // Copy bundle
  const dest = path.join(dir, 'kaira.js');
  fs.copyFileSync(src, dest);
  console.log(`  ✓ ${name}/kaira.js`);

  // Copy self-hosted font assets and license
  for (const asset of FONT_ASSETS) {
    fs.copyFileSync(path.join(distDir, asset), path.join(dir, asset));
    console.log(`  ✓ ${name}/${asset}`);
  }

  // Generate multi-size icons from SVG
  for (const size of SIZES) {
    const iconDest = path.join(dir, `icon-${size}.png`);
    sharp(svgIcon).resize(size, size).png().toFile(iconDest);
  }
  console.log(`  ✓ ${name}/icon-*.png`);
}
