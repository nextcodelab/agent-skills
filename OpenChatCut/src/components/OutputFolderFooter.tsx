import {WorkspaceBrowser} from './WorkspaceBrowser';
import {useEffect, useState} from 'react';
import {theme} from '../theme';

type Folders = {PROJECTS_DIR: string; MEDIA_DIR: string; EXPORT_DIR: string};
type FolderStatus = {models?: Partial<Folders>};
const emptyFolders: Folders = {PROJECTS_DIR: '', MEDIA_DIR: '', EXPORT_DIR: ''};
const skill = '../media-tools-skills/.agents/skills/openchatcut-live-edit/SKILL.md';
const paths = (status: FolderStatus): Folders => ({
  PROJECTS_DIR: status.models?.PROJECTS_DIR ?? '',
  MEDIA_DIR: status.models?.MEDIA_DIR ?? '',
  EXPORT_DIR: status.models?.EXPORT_DIR ?? '',
});

export function OutputFolderFooter({setup = false, projectPosters}: {
  setup?: boolean;
  projectPosters?: Record<string, {name: string; image?: string}>;
}) {
  const [saved, setSaved] = useState<Folders>(emptyFolders);
  const [browsing, setBrowsing] = useState(false);
  const [pending, setPending] = useState<Folders | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [restartRequired, setRestartRequired] = useState(false);
  const [helpNotice, setHelpNotice] = useState('');
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (!(event.target instanceof Node)) return;
      document.querySelectorAll<HTMLDetailsElement>('details.cc-output-help[open]').forEach(panel => {
        if (!panel.contains(event.target as Node)) panel.open = false;
      });
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      document.querySelectorAll<HTMLDetailsElement>('details.cc-output-help[open]').forEach(panel => {
        panel.open = false;
        panel.querySelector('summary')?.focus();
      });
    }
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const picker = window.openChatCutDesktop?.selectDirectory;
  const visible = pending ?? saved;
  const rootLabel = (visible.EXPORT_DIR || visible.MEDIA_DIR || visible.PROJECTS_DIR)
    .replace(/[\\/](?:Assets|Exports|Projects)[\\/]?$/i, '') || 'Default folders';

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/keys', {signal: controller.signal})
      .then(res => { if (!res.ok) throw Error(); return res.json() as Promise<FolderStatus>; })
      .then(status => { if (!controller.signal.aborted) setSaved(paths(status)); })
      .catch(() => { if (!controller.signal.aborted) setNotice('Could not load the saved output folder.'); });
    return () => controller.abort();
  }, []);

  async function chooseFolder() {
    if (!picker || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const previousRoot = visible.EXPORT_DIR.replace(/[\\/]Exports[\\/]?$/i, '');
      const folder = await picker(previousRoot || undefined);
      if (!folder) return;
      const separator = folder.includes('\\') ? '\\' : '/';
      const root = folder.replace(/[\\/]+$/, '');
      setPending({
        PROJECTS_DIR: root + separator + 'Projects',
        MEDIA_DIR: root + separator + 'Assets',
        EXPORT_DIR: root + separator + 'Exports',
      });
      setNotice('Click Save to use this folder.');
    } catch {
      setNotice('Could not open the folder picker.');
    } finally {
      setBusy(false);
    }
  }

  async function saveFolders() {
    if (!pending || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await fetch('/api/keys', {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(pending),
      });
      const result = await response.json() as FolderStatus & {error?: string};
      if (!response.ok) throw Error(result.error || 'Could not save the output folder.');
      const projectsChanged = saved.PROJECTS_DIR !== pending.PROJECTS_DIR;
      setSaved(paths(result));
      setRestartRequired(projectsChanged || restartRequired);
      setPending(null);
      setNotice(projectsChanged ? 'Saved. Restart to copy projects to the new location.' : 'Output folder saved.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save the output folder.');
    } finally {
      setBusy(false);
    }
  }

  const savedRoot = (saved.EXPORT_DIR || saved.MEDIA_DIR || saved.PROJECTS_DIR)
    .replace(/[\\/](?:Assets|Exports|Projects)[\\/]?$/i, '');
  async function openFolder() {
    try {
      const error = await window.openChatCutDesktop?.openFolder?.(savedRoot);
      if (error) setNotice(error);
    } catch {
      setNotice('Could not open the workspace folder.');
    }
  }

  return <footer className="cc-home-output" style={{background: theme.panel, borderColor: theme.border}}>
    <strong>Output folder</strong>
    <details className="cc-output-help">
      <summary aria-label="About output folders" title="About output folders">ⓘ</summary>
      <div className="cc-output-help-panel" style={{background: theme.panel, borderColor: theme.border}}>
        <strong>Workspace folders</strong>
        <p><b>Projects</b> · {visible.PROJECTS_DIR || 'Default project store'}</p>
        <p><b>Assets</b> · {visible.MEDIA_DIR || 'Default media folder'}</p>
        <p><b>Exports</b> · {visible.EXPORT_DIR || 'Default downloads folder'}</p>
        <p>Reusable media stays in Assets. New generated files are grouped by engine. Temporary previews live in Assets/.cache.</p>
        <p>Organize reusable files in <b>My Media</b> using Voice, Audio, Images, and Video folders. The editor manages the files on disk.</p>
        <p><b>Exports</b> contains finished video and audio files.</p>
        <button type="button" onClick={() => void navigator.clipboard.writeText(skill)
          .then(() => setHelpNotice('Skill path copied.'), () => setHelpNotice(skill))}>Copy editing skill path</button>
        {helpNotice && <p role="status">{helpNotice}</p>}
      </div>
    </details>
    <div className="cc-home-output-paths" style={{color: theme.textDim}}>
      <span title={rootLabel}>{rootLabel}</span>
    </div>
    {notice && <span className="cc-home-output-status" role="status" title={notice}>{notice}</span>}
    {!setup && <>
      <button type="button" onClick={() => setBrowsing(true)}>Browse</button>
      <button type="button" disabled={!savedRoot || !window.openChatCutDesktop?.openFolder}
        onClick={() => void openFolder()}>Open Folder</button>
      {browsing && <WorkspaceBrowser projectPosters={projectPosters} onClose={() => setBrowsing(false)}/>}
    </>}
    <button type="button" disabled={!picker || busy || (setup && restartRequired)} onClick={() => void chooseFolder()}>Choose folder</button>
    {!pending && (saved.PROJECTS_DIR || saved.MEDIA_DIR || saved.EXPORT_DIR) && <button type="button" disabled={busy}
      onClick={() => { setPending(emptyFolders); setNotice('Click Save to restore the default folders.'); }}>Reset</button>}
    {pending && <>
      <button type="button" disabled={busy} onClick={() => { setPending(null); setNotice(''); }}>Cancel</button>
      <button type="button" disabled={busy} onClick={() => void saveFolders()}>Save</button>
    </>}
  </footer>;
}
