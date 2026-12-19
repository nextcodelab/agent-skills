import {useEffect, useRef, useState} from 'react';
import {theme} from '../theme';
import {Icon} from './icons';

type FileType = 'image' | 'video' | 'audio' | 'document' | 'project';
type WorkspaceFile = {
  source: 'assets' | 'exports' | 'projects';
  path: string; name: string; type: FileType; bytes: number; modified: number;
};
const tabs: {id: 'all' | FileType; label: string}[] = [
  {id:'all',label:'All'}, {id:'image',label:'Images'}, {id:'video',label:'Videos'},
  {id:'audio',label:'Audio'}, {id:'document',label:'Documents'}, {id:'project',label:'Projects'},
];
const sources = {assets:'Assets',exports:'Exports',projects:'Projects'};
const headers = {'x-editor-local':'1'};
const directoryKey = (file: WorkspaceFile) => file.source + '/' + file.path;
const previewUrl = (file: WorkspaceFile) =>
  '/api/workspace-files?' + new URLSearchParams({source:file.source,file:file.path});
const sizeLabel = (bytes: number) => bytes >= 1_048_576
  ? (bytes / 1_048_576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes/1024)) + ' KB';

interface ProjectPoster {name: string; image?: string}

export function WorkspaceBrowser({onClose, projectPosters}: {
  onClose: () => void;
  projectPosters?: Record<string, ProjectPoster>;
}) {
  function projectInfo(file: WorkspaceFile): ProjectPoster | undefined {
    if (file.type !== 'project') return undefined;
    const id = /^project%3a([a-z0-9_-]+)\.json$/i.exec(file.name)?.[1];
    return id ? projectPosters?.[id] : undefined;
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [files,setFiles] = useState<WorkspaceFile[]>([]);
  const [tab,setTab] = useState<(typeof tabs)[number]['id']>('all');
  const [source,setSource] = useState('');
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState('');
  const [limit,setLimit] = useState(80);
  const [revision,setRevision] = useState(0);
  const [message,setMessage] = useState('Loading workspace files…');
  const [previewError,setPreviewError] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/workspace-files', {headers,signal:controller.signal})
      .then(res => {if (!res.ok) throw Error();return res.json() as Promise<{files:WorkspaceFile[];truncated:boolean}>;})
      .then(data => {
        if (controller.signal.aborted) return;
        setFiles(data.files);
        setMessage(data.truncated ? 'Showing the first 3,500 files in the workspace.' : '');
      })
      .catch(() => {if (!controller.signal.aborted) setMessage('Could not open workspace files.');});
    return () => controller.abort();
  },[revision]);

  const view = files.filter(file => (!source || file.source === source) && (tab === 'all' || file.type === tab) &&
    (file.name + ' ' + file.path + ' ' + (projectInfo(file)?.name ?? '')).toLowerCase().includes(query.trim().toLowerCase()));
  const file = view.find(entry => directoryKey(entry) === selected) ?? view[0];
  function changeView() {setSelected('');setLimit(80);setPreviewError(false);}

  return <dialog ref={dialog} className="cc-workspace-browser" aria-labelledby="workspace-browser-title"
    style={{background:theme.panel,color:theme.text,borderColor:theme.border}}
    onCancel={onClose} onClick={event => {if(event.target===event.currentTarget)onClose();}}>
    <div className="cc-workspace-browser-content">
      <header>
        <strong id="workspace-browser-title">Browse Workspace</strong>
        <button type="button" onClick={onClose} aria-label="Close workspace browser"><Icon name="x" size={15}/></button>
      </header>
      <div className="cc-workspace-browser-toolbar">
        <div role="group" aria-label="File types">
          {tabs.map(entry => <button type="button" key={entry.id} aria-pressed={tab===entry.id} onClick={() => {
            setTab(entry.id);changeView();
          }}>{entry.label}</button>)}
        </div>
        <select aria-label="Workspace folder" value={source} onChange={event => {setSource(event.target.value);changeView();}}>
          <option value="">All folders</option>
          {Object.entries(sources).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <input type="search" placeholder="Find files…" aria-label="Find files" value={query} onChange={event => {setQuery(event.target.value);changeView();}}/>
        <button type="button" onClick={() => {setMessage('Refreshing…');setRevision(value=>value+1);}}>Refresh</button>
      </div>
      <div className="cc-workspace-browser-main">
        <div className="cc-workspace-file-list" aria-label="Files">
          <div className="cc-workspace-count" role="status">{message || view.length + ' files'}</div>
          {view.slice(0,limit).map(entry => <button className="cc-workspace-file" type="button" key={directoryKey(entry)}
            aria-pressed={file===entry} onClick={() => {setSelected(directoryKey(entry));setPreviewError(false);}}>
            <strong>{projectInfo(entry)?.name ?? entry.name}</strong><small>{sources[entry.source]} · {sizeLabel(entry.bytes)}</small>
          </button>)}
          {view.length>limit && <button type="button" onClick={() => setLimit(value=>value+80)}>Show more</button>}
        </div>
        <div className="cc-workspace-file-preview" key={file ? directoryKey(file) : 'empty'}>
          {!file ? <p>No files to preview.</p> : <>
            <div className="cc-workspace-preview-stage">
              {previewError ? <p>This format can’t be previewed in the editor.</p>
                : file.type === 'image' ? <img src={previewUrl(file)} alt={file.name} onError={() => setPreviewError(true)}/>
                : file.type === 'video' ? <video src={previewUrl(file)+'#t=0.1'} controls preload="metadata" onError={() => setPreviewError(true)}/>
                : file.type === 'audio' ? <audio src={previewUrl(file)} controls preload="metadata" onError={() => setPreviewError(true)}/>
                : projectInfo(file)?.image ? <img src={projectInfo(file)?.image} alt={projectInfo(file)?.name ?? file.name}/>
                : <span className="cc-workspace-file-badge">{file.type==='project' ? 'Project' : file.name.split('.').pop()?.toUpperCase()}</span>}
            </div>
            <strong>{projectInfo(file)?.name ?? file.name}</strong>
            <div className="cc-workspace-file-meta">{sources[file.source]}/{file.path} · {sizeLabel(file.bytes)}</div>
          </>}
        </div>
      </div>
    </div>
  </dialog>;
}
