import type {EditPin} from './editPin';

import {findSkill} from './skills/skills-catalog';
type Context={
  creativeMode?:string|null;
  workspace:"Editor"|"Reels";origin:string;folder?:string;connected?:boolean;
  projectName?:string; projectId?:string; sequence?:string;
  kind:string; width:number; height:number; locked:boolean;
  zoneIn:number|null; zoneOut:number|null;
};

export function framePrompt(p:EditPin,c:Context){
  const time=(frame:number)=>new Date(Math.round(frame*1000/p.fps)).toISOString().slice(11,23);
  const stamp=(frame:number)=>'frame '+frame+' ('+time(frame)+')';
  const lines=[
    'OpenChatCut · Live edit request',
    'Edit directly in the running OpenChatCut desktop editor. Keep the result editable. Do not export, render a replacement, or overwrite source media.',
    'Workspace tab: '+c.workspace,
    'Editor folder: '+(c.folder??'OpenChatCut (verify location)'),
    'Connection at copy time: '+(c.connected===undefined?'unverified':c.connected?'connected':'disconnected'),
    'Local MCP: '+c.origin+'/api/external-mcp/mcp',
    'Project location: '+c.origin+'/#/editor/'+encodeURIComponent(c.projectId??''),
    'From the editor folder, check node codex-editor.mjs call openchatcut_status. Verify the project, active sequence, clip and frame before editing. If unavailable or mismatched, stop and ask me.',
    'Project '+JSON.stringify(c.projectName??'')+' · '+(c.projectId??''),
    'Sequence tab '+JSON.stringify(c.sequence??'')+' · '+p.timelineId,
    c.width+' × '+c.height+' · '+p.fps+' fps · zero-based frames',
    'Clip '+JSON.stringify(p.name)+' · '+c.kind+' · '+p.id,
    'Track '+p.trackLabel+' · '+p.track+(c.locked?' · locked':''),
    'Clicked timeline '+stamp(p.frame),
    'Clip offset '+stamp(p.localFrame),
    'Clip spans timeline frames '+p.startFrame+'–'+(p.startFrame+p.durationInFrames-1)+' inclusive'
  ];
  if(p.sourceFrame!==undefined){
    lines.push('Source position '+stamp(p.sourceFrame)+' at project fps · source in '+p.srcInFrame+' · speed '+p.playbackRate+'×');
  }
  if(c.zoneIn!==null&&c.zoneOut!==null&&c.zoneOut>c.zoneIn)
    lines.push('Optional I/O range '+stamp(c.zoneIn)+' to '+stamp(c.zoneOut)+' (out exclusive)');
  const skill=findSkill(c.creativeMode);
  if(skill?.id.startsWith('doc-')) lines.push('', 'Read all selected editing guides before editing. Use them only within the requested scope.','Editing guide: '+JSON.stringify({name:skill.name,instructions:skill.body}));
  return [...lines,'','Use the clicked frame as the target. Keep other layers unchanged.','My comment or edit request: '].join('\n');
}
