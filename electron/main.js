'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, dialog, shell } = require('electron');

// Allow self-contained desktop startup without requiring a separate .env file.
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'festforge-desktop-local-secret';
}
if (app.isPackaged && !process.env.DB_FILE) {
  process.env.DB_FILE = path.join(app.getPath('userData'), 'festforge.db');
}

const config = require('../server/src/config');
const { openDatabase } = require('../server/src/db');
const { seedIfEmpty } = require('../server/src/seed');
const { createApp } = require('../server/src/app');

let mainWindow = null;
let httpServer = null;
let db = null;

function listenOnFreePort(expressApp) {
  return new Promise((resolve, reject) => {
    // Always use an ephemeral localhost port so desktop mode never collides with a separate :4000 web server.
    const server = expressApp.listen(0, '127.0.0.1', () => resolve(server));
    server.on('error', reject);
  });
}

async function startBackend() {
  db = openDatabase(config.dbFile);
  if (config.seedOnEmpty) {
    seedIfEmpty(db, config);
  }

  const expressApp = createApp({ db, config });
  httpServer = await listenOnFreePort(expressApp);
  const { port } = httpServer.address();
  return `http://127.0.0.1:${port}`;
}

function createMainWindow(startUrl) {
  const iconPath = path.join(__dirname, '..', 'client', 'public', 'icons', 'icon-512.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 880,
    minHeight: 600,
    title: 'FestForge – TechnoVaganza 2026',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(startUrl);
}

function cleanup() {
  if (httpServer) {
    try {
      httpServer.close();
    } catch {
      /* ignore */
    }
    httpServer = null;
  }
  if (db) {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    db = null;
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.exit(0);
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      if (!fs.existsSync(path.join(config.clientDist, 'index.html'))) {
        dialog.showErrorBox(
          'FestForge – Build Missing',
          'The frontend bundle (client/dist) was not found. Run "npm run build" first, or launch with "npm run app".',
        );
        app.quit();
        return;
      }

      const baseUrl = await startBackend();
      createMainWindow(baseUrl);
    } catch (err) {
      dialog.showErrorBox('FestForge Startup Error', err.stack || err.message || String(err));
      cleanup();
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    cleanup();
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', cleanup);
}
