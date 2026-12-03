// one-time setup: checks ffmpeg, makes .venv with the aligner's Python packages, writes templates.json
// usage: npm run setup            (uses CUDA when an NVIDIA GPU is found)
//        npm run setup -- --cpu   (force the CPU build of torch)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './core.mjs';

const say = (s) => console.log(`\n▸ ${s}`);
const ok = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8' }).status === 0;
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error(`\n✗ failed: ${cmd} ${args.join(' ')}`);
    process.exit(1);
  }
};
const win = process.platform === 'win32';

say('ffmpeg');
if (process.env.VERSECRAFT_FFMPEG || ok('ffmpeg', ['-version'])) console.log('  found');
else {
  console.log('  ffmpeg is not on PATH. Install it:');
  console.log('    Windows: winget install Gyan.FFmpeg    macOS: brew install ffmpeg    Linux: sudo apt install ffmpeg');
  console.log('  or put {"ffmpeg": "C:/path/to/ffmpeg.exe"} in versecraft.config.json');
}

say('Python 3.10–3.12');
const pyCandidates = win ? [['py', ['-3.12']], ['py', ['-3.11']], ['py', ['-3.10']], ['python', []]] : [['python3.12', []], ['python3.11', []], ['python3.10', []], ['python3', []]];
const py = pyCandidates.find(([c, a]) => {
  const r = spawnSync(c, [...a, '-c', 'import sys; print(sys.version_info[:2] >= (3, 10) and sys.version_info[:2] <= (3, 12))'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() === 'True';
});
if (!py) {
  console.error('  no Python 3.10–3.12 found. Install one from https://python.org and run this again.');
  process.exit(1);
}
const venv = path.join(ROOT, '.venv');
const vpy = path.join(venv, win ? 'Scripts/python.exe' : 'bin/python');
if (!fs.existsSync(vpy)) run(py[0], [...py[1], '-m', 'venv', venv]);
console.log('  ' + vpy);

say('torch');
const cuda = !process.argv.includes('--cpu') && ok('nvidia-smi', []);
run(vpy, ['-m', 'pip', 'install', '--upgrade', 'pip']);
run(vpy, ['-m', 'pip', 'install', 'torch', 'torchaudio', '--index-url', cuda ? 'https://download.pytorch.org/whl/cu128' : 'https://download.pytorch.org/whl/cpu']);
console.log(cuda ? '  CUDA build (NVIDIA GPU found)' : '  CPU build (aligning takes a few minutes per clip)');

say('aligner packages');
run(vpy, ['-m', 'pip', 'install', '-r', path.join(ROOT, 'python', 'requirements.txt')]);

say('template list');
run(process.execPath, [path.join(ROOT, 'cli', 'catalog.mjs')]);

console.log('\n✓ ready. Start the app with:  npm run ui\n  or from the terminal:       npx versecraft render --help');
console.log('  The first alignment downloads the Whisper and Demucs models (about 2 GB).');
