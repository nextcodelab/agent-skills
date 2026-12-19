import type { ClipEffect, TimelineItem } from './types';

const ID='builtin:fx-chroma-key';
export interface ChromaSettings { enabled: boolean; color?: string; similarity?: number; smoothness?: number; spill?: number }
export function chromaKeyEffects(item: TimelineItem, input: ChromaSettings): ClipEffect[] | null {
  if ((item.kind!=='video'&&item.kind!=='image')||typeof input.enabled!=='boolean')return null;
  const effects=item.effects??[];
  if(!input.enabled)return effects.filter(effect=>effect.assetId!==ID);
  const existing=effects.find(effect=>effect.assetId===ID);
  const overrides={...existing?.overrides};
  if(input.color!==undefined){if(typeof input.color!=='string'||!/^#[0-9a-f]{6}$/i.test(input.color))return null;overrides.keyColor=[1,3,5].map(i=>parseInt(input.color!.slice(i,i+2),16)/255);}
  for(const [key,min,max] of [['similarity',0,.6],['smoothness',.001,.4],['spill',0,1]] as const){
    const v=input[key];if(v===undefined)continue;if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)return null;overrides[key]=v;
  }
  const effect:ClipEffect={id:existing?.id??'fx_'+crypto.randomUUID(),assetId:ID,overrides};
  return existing?effects.map(e=>e.id===existing.id?effect:e):[...effects,effect];
}
