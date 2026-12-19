import {constants} from 'node:fs';
import {copyFile, mkdir, writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {extname, join} from 'node:path';
import {getKey} from './keystore.ts';
import {expandMediaDir} from './media-dir.ts';
import {sanitizeFileName} from './file-name.ts';

export function configuredExportDir(): string | null {
  return expandMediaDir(getKey('EXPORT_DIR'));
}

async function saveUnique(directory: string, name: string, write: (path: string) => Promise<void>): Promise<string> {
  const safeName = sanitizeFileName(name, 'export');
  const extension = extname(safeName);
  const stem = safeName.slice(0, safeName.length - extension.length);
  await mkdir(directory, {recursive: true});
  let destination = join(directory, safeName);
  try {
    await write(destination);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    destination = join(directory, stem + '-' + randomUUID().slice(0, 8) + extension);
    await write(destination);
  }
  return destination;
}

export function saveExportCopy(source: string, directory: string, name: string): Promise<string> {
  return saveUnique(directory, name, path => copyFile(source, path, constants.COPYFILE_EXCL));
}

export function saveTextExport(directory: string, name: string, text: string): Promise<string> {
  return saveUnique(directory, name, path => writeFile(path, text, {encoding: 'utf8', flag: 'wx'}));
}
