const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const appRoot = path.resolve(__dirname, '..');
const tscBin = path.join(
  appRoot,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tsc.cmd' : 'tsc'
);

function run(cmd, args) {
  if (process.platform === 'win32' && cmd.endsWith('.cmd')) {
    execFileSync('cmd.exe', ['/c', cmd, ...args], {
      cwd: appRoot,
      stdio: 'inherit',
    });
    return;
  }
  execFileSync(cmd, args, {
    cwd: appRoot,
    stdio: 'inherit',
  });
}

function collectTestFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) {
      collectTestFiles(full, out);
    } else if (entry.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

console.log('1/4 Verificando tipos TypeScript (app)...');
run(tscBin, ['-p', 'tsconfig.json', '--noEmit']);

console.log('2/4 Verificando tipos TypeScript (tests)...');
run(tscBin, ['-p', 'tsconfig.test.json', '--noEmit']);

console.log('3/4 Verificando integridad de íconos...');
run(process.execPath, [path.join('scripts', 'verify-icons.js')]);

console.log('4/4 Ejecutando suite de pruebas automatizadas...');
const testFiles = collectTestFiles(path.join(appRoot, 'tests'));
if (testFiles.length === 0) {
  throw new Error('No test files found in tests/');
}

run(process.execPath, [
  '--test',
  '--require',
  path.join(appRoot, 'tests', 'setup-mocks.cjs'),
  ...testFiles,
]);
