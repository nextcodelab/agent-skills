import { useRef, useState } from 'react';
import { parseCapCut } from '../persist/capcut';
import type { TimelineState } from '../editor/types';

export function CapCutImport({open,style}:{open:(name:string,state:TimelineState)=>Promise<void>;style:React.CSSProperties}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<ReturnType<typeof parseCapCut>>();
  const [files,setFiles]=useState<File[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const missing=draft?.files.filter(k=>!files.some(f=>f.name.toLowerCase()===k))??[];
  async function read(file:File){
    setDraft(undefined); setFiles([]); setError(''); setBusy(true);
    try{setDraft(parseCapCut(await file.text()));}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function create(){
    if(!draft||busy)return;
    setBusy(true); setError('');
    try{
      const {importMedia}=await import('../media/upload');
      await open(draft.name,await draft.build(files,importMedia));
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <>
    <button style={style} onClick={()=>dialog.current?.showModal()}>Import CapCut</button>
    <dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault()}} style={{background:'#181b22',color:'#eee',border:'1px solid #434854',borderRadius:14,width:490,padding:26,lineHeight:1.55}}>
      <strong style={{fontSize:19}}>Import a CapCut timeline</strong>
      <p>Choose a readable draft_content.json or draft_info.json. For multiple timelines, choose the JSON inside the timeline folder.</p>
      <input type="file" disabled={busy} accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value='';}}/>
      {draft&&<>
        <p>{draft.name} · {draft.count} clips · {draft.skipped} skipped</p>
        <p>Creates a separate copy with basic cuts, audio and plain text. Effects, transitions, styling, transforms and speed curves may differ or be missing.</p>
        {!!draft.files.length&&<>
          <p>Select original media from one or more folders. Matched by filename.</p>
          <input type="file" multiple disabled={busy} accept="video/*,audio/*,image/*" onChange={e=>{
            const add=Array.from(e.target.files??[]).filter(f=>draft.files.includes(f.name.toLowerCase()));
            setFiles(old=>[...old,...add]);e.target.value='';setError('');
          }}/>
          <button disabled={busy} onClick={()=>{setFiles([]);setError('');}}>Clear files</button>
          <p style={{maxHeight:120,overflow:'auto'}}>{missing.length?'Needed — '+missing.join(', '):'All sources selected'}</p>
        </>}
      </>}
      {error&&<p role="alert" style={{color:'#ffab92'}}>{error}</p>}
      <div style={{display:'flex',justifyContent:'flex-end',gap:10,marginTop:22}}>
        <button style={style} disabled={busy} onClick={()=>dialog.current?.close()}>Cancel</button>
        <button style={{...style,opacity:!draft||missing.length||busy ? 0.55 : 1}} disabled={!draft||!!missing.length||busy} onClick={create}>{busy?'Working…':'Open editable copy'}</button>
      </div>
    </dialog>
  </>;
}
