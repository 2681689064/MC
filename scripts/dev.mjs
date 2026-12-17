import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const viteEntrypoint = resolve(projectRoot, 'node_modules/vite/bin/vite.js');
const vitePort = process.env.VITE_PORT || '3000';
const children = [];
let stopping = false;

function start(label, command, args) {
  const child = spawn(command, args, {
    cwd: projectRoot,
    env: process.env,
    stdio: 'inherit',
    windowsHide: true,
  });
  children.push(child);
  child.on('error', (error) => {
    console.error(`[${label}] 启动失败：${error.message}`);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (stopping) return;
    console.error(`[${label}] 已退出 (${signal || code || 'unknown'})，正在停止其他服务。`);
    stop(code ?? 1);
  });
  return child;
}

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill();
  }
  process.exitCode = exitCode;
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));

start('api', process.execPath, ['--env-file-if-exists=.env', 'server/index.mjs']);
start('web', process.execPath, [viteEntrypoint, '--host', '0.0.0.0', '--port', vitePort, '--strictPort']);
