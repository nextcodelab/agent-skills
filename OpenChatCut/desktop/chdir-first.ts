// 打包版把 cwd 钉到 userData:keystore 的 .env.local 路径与默认上传目录都锚在
// process.cwd()(模块顶层求值),一次 chdir 让两者自然落进用户可写区,server 侧
// 零改造。必须先于 embedded-server 的 import 链求值——main.ts 里保持本模块是
// 第一个 import(ESM 按声明序深度优先执行)。dev(未打包)沿用启动 cwd(worktree 根)。
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';

if (app.isPackaged) {
  // Preserve the original profile after rebranding, including IndexedDB and media.
  const dir = join(app.getPath('appData'), 'OpenChatCut');
  mkdirSync(dir, { recursive: true });
  app.setPath('userData', dir);
  process.chdir(dir);
}
