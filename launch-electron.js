#!/usr/bin/env node
/**
 * Electron Launcher Script
 *
 * This script works around the ELECTRON_RUN_AS_NODE issue that causes
 * require('electron') to return the path to electron.exe instead of
 * the Electron runtime API.
 *
 * The issue: When ELECTRON_RUN_AS_NODE=1 is set in the environment,
 * Electron runs as a plain Node.js process instead of loading the
 * Electron runtime.
 */

const proc = require('child_process');
const path = require('path');

// Get the path to electron.exe
const electronPath = path.join(__dirname, 'node_modules', 'electron', 'dist', 'electron.exe');

// Clone current environment and remove ELECTRON_RUN_AS_NODE
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

// Get the app path (current directory by default, or first argument)
const appPath = process.argv[2] || '.';

console.log('Launching Electron with ELECTRON_RUN_AS_NODE unset...');
console.log('Electron path:', electronPath);
console.log('App path:', appPath);

const child = proc.spawn(electronPath, [appPath, ...process.argv.slice(3)], {
  stdio: 'inherit',
  windowsHide: false,
  env: env,
  cwd: __dirname
});

child.on('close', function (code, signal) {
  if (code === null) {
    console.error(electronPath, 'exited with signal', signal);
    process.exit(1);
  }
  process.exit(code);
});

child.on('error', function (err) {
  console.error('Failed to start Electron:', err);
  process.exit(1);
});

const handleTerminationSignal = function (signal) {
  process.on(signal, function signalHandler () {
    if (!child.killed) {
      child.kill(signal);
    }
  });
};

handleTerminationSignal('SIGINT');
handleTerminationSignal('SIGTERM');
