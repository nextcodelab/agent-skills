export {};

declare global {
  interface Window {
    openChatCutDesktop?: {
      skillDocuments?(mode:'files'|'folder'): Promise<Array<{name:string;text:string;error?:string}> | null>;
      selectDirectory(defaultPath?: string): Promise<string | null>;
      restart?(projectId?:string): Promise<void>;
      openFolder?(path: string): Promise<string>;
      capturePreviewFrame(rect: { x: number; y: number; width: number; height: number }): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }>;
    };
  }
}
