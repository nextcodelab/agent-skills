export {};

declare global {
  interface Window {
    openChatCutDesktop?: {
      selectDirectory(defaultPath?: string): Promise<string | null>;
      capturePreviewFrame(rect: { x: number; y: number; width: number; height: number }): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }>;
    };
  }
}
