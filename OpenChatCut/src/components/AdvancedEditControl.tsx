import { useState } from 'react';
import type { TimelineItem } from '../editor/types';
import { useT } from '../i18n/locale';

export function AdvancedEditControl({item,overlays,run}:{item:TimelineItem;overlays:TimelineItem[];run:(name:string,args:Record<string,unknown>)=>Promise<void>}){
  const t=useT(),[busy,setBusy]=useState(''),[error,setError]=useState('');
  const [knots,setKnots]=useState('0:2, 0.5:0.5, 1:2');
  const [target,setTarget]=useState(''),[rect,setRect]=useState('0.3, 0.3, 0.4, 0.4');
  const [replace,setReplace]=useState(false);
  async function apply(name:string,args:Record<string,unknown>){
    setBusy(name);setError('');
    try{await run(name,{itemId:item.id,...args});}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy('');}
  }
  return <div className="cc-insp-stack">
    <button type="button" disabled={!!busy} onClick={()=>void apply('remove_background',{action:item.cutoutSrc?'clear':'apply'})}>{t(item.cutoutSrc?'Restore background':'AI remove background')}</button>
    {item.kind==='video'&&<>
      <label>{t('Continuous speed curve (position:rate)')}<input value={knots} onChange={e=>setKnots(e.target.value)} disabled={!!busy||!!item.speedCurve}/></label>
      <button type="button" disabled={!!busy} onClick={()=>void apply('set_continuous_speed_curve',item.speedCurve?{action:'clear'}:{action:'apply',knots:knots.split(',').map(v=>{const [position,rate]=v.split(':').map(s=>Number(s.trim()));return {position,rate};})})}>{t(item.speedCurve?'Restore original speed':'Render continuous curve')}</button>
      <label>{t('Motion tracking overlay')}<select value={target} onChange={e=>setTarget(e.target.value)} disabled={!!busy}><option value="">{t('Select an aligned overlay')}</option>{overlays.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
      <label>{t('Source region (x, y, width, height; 0–1)')}<input value={rect} onChange={e=>setRect(e.target.value)} disabled={!!busy}/></label>
      <label><input type="checkbox" checked={replace} onChange={e=>setReplace(e.target.checked)} disabled={!!busy}/>{t('Replace overlay position keyframes')}</label>
      <button type="button" disabled={!!busy||!target} onClick={()=>{const [x,y,width,height]=rect.split(',').map(v=>Number(v.trim()));void apply('track_motion',{targetItemId:target,region:{x,y,width,height},replace});}}>{t('Track motion')}</button>
    </>}
    {busy&&<small role="status">{t('Processing local media…')}</small>}{error&&<small role="alert">{error}</small>}
  </div>;
}
