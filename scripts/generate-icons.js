const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const toIco = require('to-ico');

const assetsDir = path.join(__dirname, '..', 'assets');
const iconsDir = path.join(assetsDir, 'icons');

// Icon sizes needed
const sizes = [16, 32, 48, 64, 128, 256, 512, 1024];

async function generateIcons() {
  console.log('Generating icons from SVG...\n');

  // Ensure icons directory exists
  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  const svgPath = path.join(assetsDir, 'icon.svg');
  const svgBuffer = fs.readFileSync(svgPath);

  // Generate PNG files for each size
  console.log('Creating PNG files...');
  const pngPaths = [];

  for (const size of sizes) {
    const outputPath = path.join(iconsDir, `${size}x${size}.png`);
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`  Created: ${size}x${size}.png`);
    pngPaths.push(outputPath);
  }

  // Create main icon.png (1024x1024)
  const mainPngPath = path.join(assetsDir, 'icon.png');
  await sharp(svgBuffer)
    .resize(1024, 1024)
    .png()
    .toFile(mainPngPath);
  console.log(`  Created: icon.png (1024x1024)`);

  // Create ICO file for Windows (using multiple sizes)
  console.log('\nCreating Windows ICO...');
  const icoSizes = [16, 32, 48, 64, 128, 256];
  const icoBuffers = icoSizes.map(size =>
    fs.readFileSync(path.join(iconsDir, `${size}x${size}.png`))
  );

  try {
    const icoBuffer = await toIco(icoBuffers);
    fs.writeFileSync(path.join(assetsDir, 'icon.ico'), icoBuffer);
    console.log('  Created: icon.ico');
  } catch (err) {
    console.log('  Warning: Could not create ICO file:', err.message);
    console.log('  Using 256x256 PNG as fallback...');
    // Fallback: copy 256x256 png
    fs.copyFileSync(
      path.join(iconsDir, '256x256.png'),
      path.join(assetsDir, 'icon.ico')
    );
  }

  // Note about ICNS
  console.log('\nNote: macOS .icns file generation requires macOS.');
  console.log('electron-builder will auto-generate it from icon.png on macOS runners.');
  console.log('For now, copying icon.png as placeholder...');

  // Create a placeholder (electron-builder handles conversion on Mac)
  fs.copyFileSync(mainPngPath, path.join(assetsDir, 'icon.icns'));

  console.log('\nIcon generation complete!');
  console.log('Generated files:');
  console.log('  - assets/icon.png (main icon)');
  console.log('  - assets/icon.ico (Windows)');
  console.log('  - assets/icon.icns (macOS placeholder)');
  console.log('  - assets/icons/*.png (Linux)');
}

generateIcons().catch(console.error);
