const { app, BrowserWindow } = require('electron');

console.log('app:', typeof app, app ? 'exists' : 'undefined');
console.log('BrowserWindow:', typeof BrowserWindow, BrowserWindow ? 'exists' : 'undefined');

if (app) {
  app.whenReady().then(() => {
    console.log('App is ready!');
    const win = new BrowserWindow({ width: 200, height: 200 });
    win.loadURL('data:text/html,<h1>Test</h1>');
    setTimeout(() => app.quit(), 3000);
  });
} else {
  console.log('app is undefined - electron not loaded properly');
  process.exit(1);
}
