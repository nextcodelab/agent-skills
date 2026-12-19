import {VoiceShelf} from './VoiceShelf';
import {SkillShelf} from './SkillShelf';
import {useEffect,useState} from 'react';
import type {MediaAsset} from '../editor/types';
import './local-library.css';

type Entry={file:string;type:string;description?:string};
type Catalog={entries:Entry[];dirs:string[]};
const base='/api/local-library';
const headers={'x-editor-local':'1'};
const url=(e:Entry)=>base+'?file='+encodeURIComponent(e.file);
const title=(e:Entry)=>e.file.split('/').pop()!;
const pretty=(s:string)=>s.replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
export function LocalLibrary({onImport}:{onImport:(file:File)=>Promise<MediaAsset>}){
  const [data,setData]=useState<Catalog>();
  const [skillsOpened,setSkillsOpened]=useState(false);
  const [group,setGroup]=useState('');
  const [search,setSearch]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [limit,setLimit]=useState(32);
  const [active,setActive]=useState('');
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setNote('Loading local library…');
    fetch(base+(refresh?'?refresh=1':''),{headers,signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(d=>{if(!controller.signal.aborted){setData(d);setNote('');}})
      .catch(()=>{if(!controller.signal.aborted)setNote('Keep media-tools-skills beside OpenChatCut, then refresh.');});
    return ()=>controller.abort();
  },[refresh]);
  const entries=data?.entries??[];
  const tools=entries.filter(e=>e.type==='tool').length;
  const rows=entries.filter(e=>(group==='tools'?e.type==='tool':e.type!=='tool'&&(!group||e.file.startsWith('assets/'+group+'/')))&&
    (e.file+' '+(e.description??'')).toLowerCase().includes(search.trim().toLowerCase()));
  function choose(v:string){setGroup(v);setActive('');setLimit(32);setSearch('');setNote('');}
  async function add(e:Entry){
    setBusy(true);setNote('Importing '+title(e));
    try{
      const r=await fetch(url(e),{headers});
      if(!r.ok)throw Error();
      await onImport(new File([await r.blob()],title(e),{type:e.type}));
      setNote('Added '+title(e)+' to My Media');
    }catch{setNote('Could not add this file. Refresh or check the media format.');}
    finally{setBusy(false);}
  }
  return <div className="local-shelf">
    <div className="ls-bar">
      <button aria-pressed={group!=='tools'&&group!=='skills'&&group!=='voices'} onClick={()=>choose('')}>Assets · {entries.length-tools}</button>
      <button aria-pressed={group==='tools'} onClick={()=>choose('tools')}>Tools · {tools}</button>
      <button aria-pressed={group==='skills'} onClick={()=>{setSkillsOpened(true);choose('skills');}}>Skills</button>
      <button aria-pressed={group==='voices'} onClick={()=>choose('voices')}>Voices</button>
      <button disabled={busy} style={{marginLeft:'auto'}} onClick={()=>{setActive('');setRefresh(v=>v+1);}}>↻ Refresh</button>
    </div>
    {skillsOpened&&<div style={{display:group==="skills"?"contents":"none"}}><SkillShelf refresh={refresh}/></div>}
    {group==='voices'&&<VoiceShelf refresh={refresh}/>}
    {group!=='skills'&&group!=='voices'&&<>
    <div className="ls-bar">
      <input type="search" aria-label="Search local library" placeholder="Search local files…" value={search} onChange={e=>{setSearch(e.target.value);setLimit(32);setActive('');}}/>
      {group!=='tools'&&<select aria-label="Asset category" value={group} onChange={e=>choose(e.target.value)}>
        <option value="">All folders</option>
        {data?.dirs.map(d=><option key={d} value={d}>{pretty(d)}</option>)}
      </select>}
    </div>
    <div role="status">{note||(group==='tools'?'Tool folders · Copy a path for your agent':rows.length+' files · Select to preview')}</div>
    <div className="ls-list" key={group+search}>
      {!rows.length&&data&&<p>No matches in this folder.</p>}
      {rows.slice(0,limit).map(e=>{
        const open=active===e.file,src=url(e);
        return <div className="ls-item" key={e.file}>
          <button className="ls-row" aria-expanded={open} onClick={()=>setActive(open?'':e.file)}>
            {e.type.startsWith('image')?<img src={src} loading="lazy" alt=""/>:<b>{e.type==='tool'?'⚙':title(e).split('.').pop()?.toUpperCase()}</b>}
            <span><strong>{e.type==='tool'?pretty(title(e)):title(e)}</strong><small>{e.description??e.file}</small></span>
            {open?'−':'+'}
          </button>
          {open&&<div className="ls-preview">
            {e.type.startsWith('image')?<img src={src} alt={title(e)}/>:e.type.startsWith('video')?<video controls preload="metadata" src={src}/>:e.type.startsWith('audio')?<audio controls preload="metadata" src={src}/>:null}
            <small>media-tools-skills/{e.file}</small>
            <div className="ls-bar">
              {e.type&&e.type!=='tool'&&<button aria-pressed="true" disabled={busy} onClick={()=>void add(e)}>+ Add to My Media</button>}
              <button onClick={()=>void navigator.clipboard.writeText('../media-tools-skills/'+e.file).then(()=>setNote('Relative path copied'),()=>setNote('Copy the path shown above.'))}>Copy path</button>
            </div>
          </div>}
        </div>;
      })}
      {limit<rows.length&&<button onClick={()=>setLimit(v=>v+32)}>Show more · {rows.length-limit} remaining</button>}
    </div>
    </>}
  </div>;
}
