import {useEffect,useState} from 'react';

type Skill={name:string;path:string;relative:string;content:string};
export function SkillShelf({refresh}:{refresh:number}){
  const [list,setList]=useState<Skill[]>([]);
  const [query,setQuery]=useState('');
  const [open,setOpen]=useState('');
  const [drafts,setDrafts]=useState<Record<string,string>>({});
  const [note,setNote]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    setNote('Reading local skills…');
    fetch('/api/local-library?skills=1',{headers:{'x-editor-local':'1'},signal:controller.signal})
      .then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(data=>{if(!controller.signal.aborted){setList(data);setNote('');}})
      .catch(()=>{if(!controller.signal.aborted)setNote('Could not read .agents/skills. Check your portable folder.');});
    return ()=>controller.abort();
  },[refresh]);
  const rows=list.filter(s=>(s.name+' '+s.content).toLowerCase().includes(query.trim().toLowerCase()));
  async function copy(value:string,label:string){
    try{await navigator.clipboard.writeText(value);setNote(label+' copied');}
    catch{setNote('Clipboard unavailable. Select the text and press Ctrl+C.');}
  }
  return <>
    <div className="ls-bar">
      <input type="search" aria-label="Search skills" placeholder="Search skill names and instructions…" value={query} onChange={e=>{setQuery(e.target.value);setNote('');}}/>
    </div>
    <div role="status">{note||rows.length+' skills · .agents/skills'}</div>
    <div className="ls-list">
      {rows.map(s=>{
        const active=open===s.name;
        const content=drafts[s.name]??s.content;
        const edited=content!==s.content;
        const desc=s.content.match(/^description:\s*(.+)$/m)?.[1]?.replace(/^["']|["']$/g,'')||'SKILL.md';
        return <div className="ls-item" key={s.name}>
          <button className="ls-row" aria-expanded={active} onClick={()=>{setOpen(active?'':s.name);setNote('');}}>
            <b>MD</b><span><strong>{s.name}{edited?' · Draft':''}</strong><small title={desc}>{desc}</small></span>{active?'−':'+'}
          </button>
          {active&&<div className="ls-preview">
            <small style={{userSelect:'text'}}>{s.path}</small>
            <div className="ls-bar">
              <button onClick={()=>void copy(s.path,'Full path')}>Copy full path</button>
              <button title={s.relative} onClick={()=>void copy(s.relative,'Relative path')}>Copy relative path</button>
              <button aria-pressed="true" onClick={()=>void copy(content,edited?'Draft':'Content')}>{edited?'Copy draft':'Copy content'}</button>
            </div>
            <textarea aria-label={'Instructions for '+s.name} spellCheck={false} value={content}
              style={{resize:'vertical',minHeight:150,height:205,background:'#151719',color:'#e2e6eb',border:'1px solid #40454b',borderRadius:5,padding:9,font:'12px/1.55 Consolas,monospace',userSelect:'text'}}
              onChange={e=>{setDrafts({...drafts,[s.name]:e.target.value});setNote('');}}/>
            <small>Temporary draft. Copy before leaving Local. The original SKILL.md stays unchanged.</small>
            {edited&&<div className="ls-bar">
              <button onClick={()=>void copy(s.content,'Original content')}>Copy original</button>
              <button onClick={()=>{const next={...drafts};delete next[s.name];setDrafts(next);setNote('');}}>Reset draft</button>
            </div>}
          </div>}
        </div>;
      })}
    </div>
  </>;
}
