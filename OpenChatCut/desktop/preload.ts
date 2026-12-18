import { contextBridge, ipcRenderer } from 'electron';

export interface OpenChatCutDesktopApi {
  selectDirectory(defaultPath?: string): Promise<string | null>;
  capturePreviewFrame(rect: { x: number; y: number; width: number; height: number }): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }>;
}

const api: OpenChatCutDesktopApi = {
  selectDirectory: (defaultPath) =>
    ipcRenderer.invoke('openchatcut:select-directory', defaultPath) as Promise<string | null>,
  capturePreviewFrame: (rect) =>
    ipcRenderer.invoke('openchatcut:capture-preview-frame', rect) as ReturnType<OpenChatCutDesktopApi['capturePreviewFrame']>,
};

contextBridge.exposeInMainWorld('openChatCutDesktop', api);
