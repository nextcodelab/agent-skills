import {useEffect, useRef, useState} from 'react';
import {findSkill, guideIds, guideSelection, setCustomSkills} from '../../agent/skills/skills-catalog';
import {importGuides, loadCustomSkills, type CustomSkill} from '../../persist/skillStore';
import './TimelineSkillPicker.css';

export function documentText(name:string, raw:string) {
  if (/\.docx$/i.test(name) && raw) {
    const xml = new DOMParser().parseFromString(raw,'application/xml');
    if (xml.querySelector('parsererror')) throw Error('Invalid Word file');
    raw = Array.from(xml.getElementsByTagNameNS('*','p'), p =>
      Array.from(p.getElementsByTagNameNS('*','*'), node => {
        switch(node.localName) {
          case 't': return node.textContent;
          case 'tab': return '\t';
          case 'br': case 'cr': return '\n';
          default: return '';
        }
      }).join('')
    ).join('\n');
  }
  const body=raw.trim();
  if (!body || body.includes('\0')) throw Error('No readable text. Scans need OCR.');
  if (body.length>32000) throw Error('Split into guides under 32,000 characters.');
  return body;
}

export function TimelineSkillPicker({active,select}:{active:string|null;select:(id:string|null)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [skills,setSkills]=useState<CustomSkill[]>([]);
  const [preview,setPreview]=useState('');
  const [query,setQuery]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [errors,setErrors]=useState<string[]>([]);
  useEffect(()=>{
    let mounted=true;
    void loadCustomSkills().then(list=>{
      if(mounted){setCustomSkills(list);setSkills(list);}
    });
    return ()=>{mounted=false;};
  },[]);
  const [checked,setChecked]=useState<string[]>([]);
  const current=findSkill(active);
  function openPicker(){
    const ids=guideIds(active).filter(id=>skills.some(s=>s.id===id));
    setChecked(ids);setPreview(ids[0]??'');setQuery('');dialog.current?.showModal();
  }
  function toggleGuide(id:string){
    setPreview(id);
    setChecked(old=>old.includes(id)?old.filter(key=>key!==id):[...old,id]);
  }
  const shown=skills.filter(s=>s.id.startsWith('doc-') && s.name.toLowerCase().includes(query.toLowerCase()));
  const guide=shown.find(s=>s.id===preview)??shown[0];
  async function pick(mode:'files'|'folder'){
    const picker=window.openChatCutDesktop?.skillDocuments;
    if(!picker){setNotice('Restart the updated OpenChatCut desktop app to import documents.');return;}
    setBusy(true);
    try{
      const docs=await picker(mode);
      if(!docs)return;
      const valid:{name:string;body:string}[]=[];
      const skipped=[];
      for(const {name,text,error} of docs){
        try{
          if(error) throw Error(error);
          valid.push({name,body:documentText(name,text)});
        }catch(e){skipped.push(name+' — '+(e as Error).message);}
      }
      const {skills:list,added}=await importGuides(valid);
      setCustomSkills(list);
      setSkills(list);
      setQuery('');
      setPreview(list.find(s=>s.body===valid[0]?.body)?.id??'');
      setErrors(skipped);
      setNotice(docs.length ? added+' imported · '+(valid.length-added)+' duplicates · '+skipped.length+' skipped' : 'No supported documents found.');
    }catch(e){setNotice((e as Error).message);}
    finally{setBusy(false);}
  }
  return <>
    <button className="cc-import-guides" onClick={openPicker}>+ Import Skills</button>
    {current?.id.startsWith('doc-') && <button className="cc-import-guides cc-guide-active" title={current.summary} onClick={openPicker}>{current.name}</button>}
    <dialog ref={dialog} className="cc-guides" aria-label="Import Skills">
      <header><strong>Editing skills</strong><button onClick={()=>dialog.current?.close()}>Close</button></header>
      <p>Import DOCX, PDF, TXT or Markdown. Each document becomes a reusable skill.</p>
      <section><button disabled={busy} onClick={()=>void pick('files')}>+ Choose files</button>
        <button disabled={busy} onClick={()=>void pick('folder')}>Choose folder</button>
        <input aria-label="Search skills" placeholder="Search skills" value={query} onChange={e=>setQuery(e.target.value)}/></section>
      <p role="status">{busy?'Reading documents…':notice}</p>
      {!!errors.length && <details><summary>Skipped documents</summary><pre>{errors.join('\n')}</pre></details>}
      <section className="cc-guide-selection">
        <strong aria-live="polite">{checked.length} selected</strong>
        <button disabled={!shown.length} onClick={()=>setChecked(old=>[...new Set([...old,...shown.map(s=>s.id)])])}>
          {query?'Select results':'Select all'}
        </button>
        <button disabled={!checked.length} onClick={()=>setChecked([])}>Clear selection</button>
      </section>
      <main><nav aria-label="Imported skills">{shown.map(s=>
        <div key={s.id} className="cc-guide-row" data-preview={guide===s} data-checked={checked.includes(s.id)}>
          <input type="checkbox" aria-label={'Use '+s.name} checked={checked.includes(s.id)} onChange={()=>toggleGuide(s.id)} />
          <button aria-label={'Preview '+s.name} aria-pressed={guide===s} onClick={()=>setPreview(s.id)}>{s.name}</button>
        </div>)}
        {!shown.length && 'No matching skills'}</nav>
        <pre key={guide?.id}>{guide?.body??'Select a document to review its instructions.'}</pre></main>
      <p>Only activate trusted instructions. The selected text goes to the editing agent and is included in copied live edit requests.</p>
      <section>{active?.startsWith('doc-') && <button disabled={busy} onClick={()=>{select(null);setChecked([]);dialog.current?.close();}}>Remove active skills</button>}
        <button className="use" disabled={!checked.length||busy} onClick={()=>{
          const id=guideSelection(checked);
          if(id && findSkill(id)){select(id);dialog.current?.close();}
        }}>Use selected skills ({checked.length})</button></section>
    </dialog>
  </>;
}
