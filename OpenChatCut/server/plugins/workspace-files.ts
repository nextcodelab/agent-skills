import type {Plugin} from 'vite';
import {readdir, realpath, stat} from 'node:fs/promises';
import {basename, extname, isAbsolute, join, relative, sep} from 'node:path';
import {activeProjectsDirectory} from './project-store.ts';
import {configuredExportDir} from '../export-folder.ts';
import {mimeFor, serveDiskFile, uploadDir} from '../media-dir.ts';

type Source = 'assets' | 'exports' | 'projects';
const mediaTypes: Record<string, string> = {
  '.jpg':'image', '.jpeg':'image', '.png':'image', '.webp':'image', '.gif':'image', '.avif':'image', '.svg':'image',
  '.mp4':'video', '.mov':'video', '.m4v':'video', '.webm':'video',
  '.mp3':'audio', '.wav':'audio', '.m4a':'audio', '.aac':'audio', '.ogg':'audio', '.flac':'audio', '.opus':'audio',
  '.srt':'document', '.txt':'document', '.vtt':'document', '.fcpxml':'document', '.xml':'document',
};
function rootFor(source: Source): string | null {
  if (source === 'assets') return uploadDir();
  if (source === 'exports') return configuredExportDir();
  return activeProjectsDirectory();
}
function category(source: Source, name: string): string | undefined {
  const lower = name.toLowerCase();
  if (source === 'projects') return (lower.endsWith('.ccproj.json') || /^project%3a[a-z0-9_-]+\.json$/.test(lower)) ? 'project' : undefined;
  return mediaTypes[extname(lower)];
}

export function workspaceFilesPlugin(): Plugin {
  return {name:'openchatcut-workspace-files', configureServer(server) {
    server.middlewares.use('/api/workspace-files', async (req, res) => {
      const host = req.headers.host ?? '';
      const local = ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
      const media = req.headers['sec-fetch-site'] === 'same-origin'
        && ['image','audio','video'].includes(String(req.headers['sec-fetch-dest']));
      const fail = (code: number) => {res.statusCode=code;res.end();};
      if (!local || !/^(?:localhost|127\.0\.0\.1):\d+$/.test(host)
        || (req.headers.origin && req.headers.origin !== 'http://' + host)
        || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
        || (req.headers['x-editor-local'] !== '1' && !media)) return fail(403);
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cross-Origin-Resource-Policy','same-origin');
      res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
      const query = new URL(req.url ?? '/', 'http://' + host).searchParams;
      const requested = query.get('file');
      try {
        if (requested !== null) {
          const source = query.get('source');
          if (source !== 'assets' && source !== 'exports') return fail(404);
          const type = category(source, basename(requested));
          if (!type || type === 'document' || requested.split('/').some(part => !part || part.startsWith('.') || /[\\:\x00-\x1f]/.test(part))) return fail(404);
          const root = rootFor(source);
          if (!root) return fail(404);
          const physicalRoot = await realpath(root);
          const file = await realpath(join(root, ...requested.split('/')));
          const inside = relative(physicalRoot, file);
          if (!inside || inside === '..' || inside.startsWith('..' + sep) || isAbsolute(inside) || !(await stat(file)).isFile()) return fail(404);
          if (mimeFor(file) === 'application/octet-stream') return fail(404);
          await serveDiskFile(req, res, file);
          return;
        }
        if (req.headers['x-editor-local'] !== '1') return fail(403);
        const files: {source: Source; path: string; name: string; type: string; bytes: number; modified: number}[] = [];
        let truncated = false;
        for (const source of ['assets','exports','projects'] as const) {
          const root = rootFor(source);
          if (!root) continue;
          const scan = async (directory: string, prefix: string, depth: number): Promise<void> => {
            if (depth > 6) { truncated = true; return; }
            const entries = await readdir(directory, {withFileTypes:true}).catch(() => []);
            for (const entry of entries) {
              if (entry.isSymbolicLink() || entry.name.startsWith('.')) continue;
              if (files.length >= 3500) { truncated = true; return; }
              const absolute = join(directory, entry.name);
              const path = prefix ? prefix + '/' + entry.name : entry.name;
              if (entry.isDirectory()) { await scan(absolute, path, depth + 1); continue; }
              const type = category(source, entry.name);
              if (!entry.isFile() || !type) continue;
              const info = await stat(absolute).catch(() => null);
              if (!info) continue;
              files.push({source,path,name:entry.name,type,bytes:info.size,modified:info.mtimeMs});
            }
          };
          await scan(root, '', 0);
        }
        files.sort((a,b) => b.modified - a.modified);
        res.setHeader('Content-Type','application/json');
        res.setHeader('Cache-Control','no-store');
        res.end(JSON.stringify({files,truncated}));
      } catch {
        if (res.headersSent) res.end();
        else fail(404);
      }
    });
  }};
}
