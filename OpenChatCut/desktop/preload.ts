import { contextBridge, ipcRenderer } from 'electron';

export interface OpenChatCutDesktopApi {
  localPoll?(projectId:string):Promise<{id:string;name:string;arguments:Record<string,unknown>}|null>;
  localResult?(projectId:string,id:string,ok:boolean,value:unknown):Promise<void>;
  skillDocuments?(mode:'files'|'folder'): Promise<Array<{name:string;text:string;error?:string}> | null>;
      selectDirectory(defaultPath?: string): Promise<string | null>;
  restart(projectId?:string): Promise<void>;
  openFolder(path: string): Promise<string>;
  capturePreviewFrame(rect: { x: number; y: number; width: number; height: number }): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }>;
}

const api: OpenChatCutDesktopApi = {
  localPoll: id=>ipcRenderer.invoke('openchatcut:local-poll',id),
  localResult: (project,id,ok,value)=>ipcRenderer.invoke('openchatcut:local-result',project,id,ok,value),
  skillDocuments: mode => ipcRenderer.invoke("openchatcut:skill-documents",mode),
  selectDirectory: (defaultPath) =>
    ipcRenderer.invoke('openchatcut:select-directory', defaultPath) as Promise<string | null>,
  openFolder: (path) => ipcRenderer.invoke('openchatcut:open-folder', path) as Promise<string>,
  restart: projectId => ipcRenderer.invoke('openchatcut:restart',projectId) as Promise<void>,
  capturePreviewFrame: (rect) =>
    ipcRenderer.invoke('openchatcut:capture-preview-frame', rect) as ReturnType<OpenChatCutDesktopApi['capturePreviewFrame']>,
};

contextBridge.exposeInMainWorld('openChatCutDesktop', api);
