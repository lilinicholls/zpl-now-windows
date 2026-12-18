import { app, BrowserWindow, ipcMain, dialog, nativeTheme } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import Store from 'electron-store';
import { sendZpl, testConnection } from './printer';

interface TemplateRecord {
  id: string;
  [key: string]: unknown;
}

const templateStore = new Store<{ templates: TemplateRecord[] }>({
  name: 'templates',
  defaults: { templates: [] },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isMac = process.platform === 'darwin';

function createWindow() {
  // macOS gets the inset title bar and translucent sidebar. Windows and Linux
  // don't support those options, so they get a standard framed window with an
  // opaque background matching the app theme (see --bg in index.css).
  const platformOptions: Electron.BrowserWindowConstructorOptions = isMac
    ? {
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 16, y: 17 },
        vibrancy: 'sidebar',
        backgroundColor: '#00000000',
      }
    : {
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#232326' : '#f2f2f4',
        autoHideMenuBar: true,
      };

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    title: 'ZPL Label Editor',
    ...platformOptions,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      // Spellcheck makes Chromium fetch dictionaries from Google on Windows/Linux;
      // this app is meant to make no network calls besides the printer.
      spellcheck: false,
      sandbox: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  ipcMain.handle('printer:send', (_e, opts: { host: string; port: number; zpl: string }) =>
    sendZpl(opts),
  );
  ipcMain.handle('printer:test', (_e, opts: { host: string; port: number }) =>
    testConnection(opts),
  );
  ipcMain.handle('file:saveZpl', async (_e, zpl: string) => {
    const win = BrowserWindow.getFocusedWindow();
    if (!win) return { saved: false };
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      defaultPath: 'label.zpl',
      filters: [{ name: 'ZPL', extensions: ['zpl', 'txt'] }],
    });
    if (canceled || !filePath) return { saved: false };
    await fs.writeFile(filePath, zpl, 'utf8');
    return { saved: true, filePath };
  });

  ipcMain.handle('templates:list', () => templateStore.get('templates'));
  ipcMain.handle('templates:save', (_e, t: TemplateRecord) => {
    const all = templateStore.get('templates').filter((x) => x.id !== t.id);
    all.push(t);
    templateStore.set('templates', all);
  });
  ipcMain.handle('templates:remove', (_e, id: string) => {
    templateStore.set(
      'templates',
      templateStore.get('templates').filter((x) => x.id !== id),
    );
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when the last window closes, except on macOS where apps stay in the Dock.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
