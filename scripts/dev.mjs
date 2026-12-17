import { spawn } from 'node:child_process';
import process from 'node:process';

const isWindows = process.platform === 'win32';

const server = spawn(process.execPath, ['server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT || '3001' },
});

const vite = spawn(
  isWindows ? 'npx.cmd' : 'npx',
  ['vite', '--host'],
  {
    stdio: 'inherit',
    shell: isWindows,
  }
);

function shutdown() {
  server.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
server.on('exit', (code) => {
  if (code && code !== 0) {
    vite.kill();
    process.exit(code);
  }
});
vite.on('exit', (code) => {
  if (code && code !== 0) {
    server.kill();
    process.exit(code);
  }
});
