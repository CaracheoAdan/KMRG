const fs = require('fs');
const path = require('path');

const appRoot = path.resolve(__dirname, '..');
const iconFilePath = path.join(appRoot, 'src', 'components', 'ui', 'Icon.tsx');
const iconContent = fs.readFileSync(iconFilePath, 'utf8');

const mapStart = iconContent.indexOf('const ICON_MAP');
const mapEnd = iconContent.indexOf('};', mapStart);
const mapSection = iconContent.slice(mapStart, mapEnd);

const availableIcons = new Set();
const mapRegex = /['"]?([a-z0-9-]+)['"]?\s*:/g;
let m;
while ((m = mapRegex.exec(mapSection)) !== null) {
  availableIcons.add(m[1]);
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) {
      walk(full, files);
    } else if (full.endsWith('.tsx') || full.endsWith('.ts')) {
      files.push(full);
    }
  }
  return files;
}

const filesToCheck = walk(path.join(appRoot, 'src'));
if (fs.existsSync(path.join(appRoot, 'App.tsx'))) {
  filesToCheck.push(path.join(appRoot, 'App.tsx'));
}

let missingCount = 0;

for (const file of filesToCheck) {
  const rel = path.relative(appRoot, file);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, idx) => {
    const ionMatch = line.match(/<Ionicons[^>]*\bname=['"]([a-z0-9-]+)['"]/g);
    if (ionMatch) {
      for (const frag of ionMatch) {
        const nameMatch = frag.match(/\bname=['"]([a-z0-9-]+)['"]/);
        if (nameMatch && !availableIcons.has(nameMatch[1])) {
          console.error(`${rel}:${idx + 1} MISSING Ionicons icon: '${nameMatch[1]}'`);
          missingCount++;
        }
      }
    }
    const nameOnlyMatch = line.match(/^\s*name=['"]([a-z0-9-]+)['"]/);
    if (nameOnlyMatch) {
      const prevChunk = lines.slice(Math.max(0, idx - 5), idx + 1).join('\n');
      if (prevChunk.includes('<Ionicons') && !availableIcons.has(nameOnlyMatch[1])) {
        console.error(`${rel}:${idx + 1} MISSING Ionicons icon: '${nameOnlyMatch[1]}'`);
        missingCount++;
      }
    }
    const iconPropMatch = line.match(/\b(?:icon|iconName):\s*['"]([a-z0-9-]+)['"]/g);
    if (iconPropMatch) {
      for (const frag of iconPropMatch) {
        const nm = frag.match(/['"]([a-z0-9-]+)['"]/);
        if (nm && !availableIcons.has(nm[1])) {
          console.error(`${rel}:${idx + 1} MISSING icon prop: '${nm[1]}'`);
          missingCount++;
        }
      }
    }
  });
}

console.log(`Checked ${filesToCheck.length} files. Missing icons: ${missingCount}`);
if (missingCount > 0) {
  process.exit(1);
}
