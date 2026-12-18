import { contextBridge, ipcRenderer } from 'electron';

export interface ZplBridge {
  printZpl(host: string, port: number, zpl: string): Promise<{ ok: boolean; error?: string }>;
  testPrinter(host: string, port: number): Promise<{ ok: boolean; error?: string }>;
  saveZplFile(zpl: string): Promise<{ saved: boolean; filePath?: string }>;
  templates: {
    list(): Promise<unknown[]>;
    save(t: unknown): Promise<void>;
    remove(id: string): Promise<void>;
  };
}

const bridge: ZplBridge = {
  printZpl: (host, port, zpl) => ipcRenderer.invoke('printer:send', { host, port, zpl }),
  testPrinter: (host, port) => ipcRenderer.invoke('printer:test', { host, port }),
  saveZplFile: (zpl) => ipcRenderer.invoke('file:saveZpl', zpl),
  templates: {
    list: () => ipcRenderer.invoke('templates:list'),
    save: (t) => ipcRenderer.invoke('templates:save', t),
    remove: (id) => ipcRenderer.invoke('templates:remove', id),
  },
};

contextBridge.exposeInMainWorld('zpl', bridge);

// Lets the stylesheet adapt per OS (e.g. the macOS traffic-light spacer).
window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.dataset.platform = process.platform;
});
