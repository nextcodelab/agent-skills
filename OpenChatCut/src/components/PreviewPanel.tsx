import { memo, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Player, type CallbackListener, type PlayerRef } from '@remotion/player';
import { theme } from '../theme';
import { TimelineComposition } from '../editor/TimelineComposition';
import { STICKERS, type StickerName } from '../editor/stickers';
import { sampleKeyframes } from '../editor/keyframes';
import { timelineDuration, type ClipTransform, type TimelineItem, type TimelineState } from '../editor/types';
import { canvasRegionRef, emitSelectionRef, regionFromDrag, useSelectionRefMode } from '../agent/selection-refs';
import { CaptionPreviewEditor } from '../captions/CaptionPreviewEditor';
import type { CaptionsData } from '../captions/types';
import { Icon } from './icons';
import { useT } from '../i18n/locale';

const SHARED_AUDIO_TAGS = 32;

interface PreviewPanelProps {
  state: TimelineState;
  playerRef: RefObject<PlayerRef | null>;
  onImport: (file: File) => Promise<void>;
  /** 画布字幕直编(选中框+浮动工具条)。未传(如提案预览态)则只读。 */
  onUpdateCaptions?: (patch: Partial<CaptionsData>) => void;
  onSeedChat?: (text: string) => void;
  onTransformItem?: (id: string, patch: ClipTransform, localFrame: number) => void;
  onAddText?: () => void;
  onAddSticker?: (name:StickerName)=>void;
  onEditText?: (id: string, text: string) => void;
}

export const PreviewPanel = memo(function PreviewPanel({ state, playerRef, onImport, onUpdateCaptions, onSeedChat, onTransformItem, onAddText, onAddSticker, onEditText }: PreviewPanelProps) {
  const t = useT();
  const duration = timelineDuration(state);
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [editingText, setEditingText] = useState<string | null>(null);
  const [gesture, setGesture] = useState<{ id: string; patch: ClipTransform } | null>(null);
  const renderedState = gesture && gesture.id === state.selectedId ? { ...state, items: state.items.map(item => {
    if (item.id !== gesture.id) return item;
    const keyframes = { ...item.keyframes };
    for (const prop of Object.keys(gesture.patch) as (keyof ClipTransform)[]) delete keyframes[prop];
    return { ...item, transform: { ...item.transform, ...gesture.patch }, keyframes };
  }) } : state;
  const [showSafe, setShowSafe] = useState(false);
  // 全屏预览(` 快捷键/时间线工具栏按钮把 Player 全屏)时露出 Player
  // 自带控制条;编辑态仍走时间线 transport,不显示双套控制。
  // 必须听 Remotion 自己的 fullscreenchange:它在 Chrome 走 webkit 遗留 API,
  // document 标准事件不保证跟着响,SDK emitter 才是真源。
  const [fullscreen, setFullscreen] = useState(false);
  const hasItems = state.items.length > 0;
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onChange: CallbackListener<'fullscreenchange'> = (e) => setFullscreen(e.detail.isFullscreen);
    player.addEventListener('fullscreenchange', onChange);
    return () => player.removeEventListener('fullscreenchange', onChange);
  }, [playerRef, hasItems]);
  // 选择模式 (canvas-region-marked): drag a marquee → region reference
  const pickMode = useSelectionRefMode();
  const importFiles = async (files: FileList | File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    try { for (const file of Array.from(files)) await onImport(file); }
    finally { setBusy(false); }
  };
  return (
    <section style={{ display: 'flex', flex: 1, flexDirection: 'column', background: theme.panel, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
      <div style={{ height: 30, padding: '0 12px', display: 'flex', alignItems: 'center', borderBottom: `0.5px solid ${theme.border}`, flexShrink: 0 }}>
        <span style={{ fontSize: 12, color: theme.text }}>{t('预览')}</span>
        {pickMode && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginLeft: 10, fontSize: 11, color: theme.accent }}>
            <Icon name="cursor" size={11} />
            {t('选择模式：在画面上拖框选区作为引用')}
          </span>
        )}
        {onAddText && <button type="button" onClick={onAddText} title="Add editable text clip at the playhead" style={{marginLeft:12,fontSize:11,border:`1px solid ${theme.border}`,background:theme.panelAlt,color:theme.text,borderRadius:5,padding:'3px 9px',cursor:'pointer'}}>+ Text</button>}
        {onAddSticker && <select aria-label={t('Add sticker')} value="" onChange={e=>{if(Object.hasOwn(STICKERS,e.target.value))onAddSticker(e.target.value as StickerName);}} style={{marginLeft:5,maxWidth:110,background:theme.panelAlt,color:theme.text,border:`1px solid ${theme.border}`,borderRadius:5,fontSize:11}}><option value="">{t('+ Sticker')}</option>{Object.entries(STICKERS).map(([name,symbol])=><option key={name} value={name}>{symbol} {t(name)}</option>)}</select>}
        {state.items.length > 0 && (
          <button type="button" onClick={() => setShowSafe((v) => !v)}
            title={t('切换标题/动作安全区参考框（竖屏成片构图辅助）')}
            style={{
              marginLeft: 'auto', fontSize: 11, lineHeight: 1, padding: '3px 8px', borderRadius: 5, cursor: 'pointer',
              border: `0.5px solid ${theme.border}`, background: showSafe ? theme.panelAlt : 'transparent',
              color: showSafe ? theme.text : theme.textDim,
            }}>
            {t('安全框')}
          </button>
        )}
      </div>
      <div className="cc-preview-stage"
        // Suppress the browser's native <video> context menu (download / picture-in-picture
        // / loop) because the preview is a canvas, not an exposed HTML5 video element.
        onContextMenu={(event) => event.preventDefault()}
        onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void importFiles(event.dataTransfer.files); }}>
        {state.items.length === 0 ? (
          <>
            <input ref={inputRef} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={(event) => { if (event.target.files) void importFiles(event.target.files); event.target.value = ''; }} />
            <button className="cc-preview-empty" disabled={busy} onClick={() => inputRef.current?.click()}>
              <Icon name="upload" size={24} />
              <span>{busy ? t('正在导入媒体…') : t('拖拽媒体到这里')}</span>
            </button>
          </>
        ) : (
          // Wrapper carries the sizing so the safe-zone overlay lines up exactly
          // on the video rect (Player fills the wrapper).
          <div style={{
            position: 'relative', width: 'auto', height: '100%',
            maxWidth: '100%', maxHeight: '100%',
            aspectRatio: `${state.width} / ${state.height}`,
          }}>
            <Player
              ref={playerRef}
              component={TimelineComposition}
              inputProps={{ state: renderedState }}
              durationInFrames={duration}
              fps={state.fps}
              compositionWidth={state.width}
              compositionHeight={state.height}
              numberOfSharedAudioTags={SHARED_AUDIO_TAGS}
              // 全屏铺黑:webkit 遗留全屏对 div 不自动垫黑底,两侧会透出页面棋盘格
              style={{ width: '100%', height: '100%', backgroundColor: fullscreen ? '#000' : undefined }}
              controls={fullscreen}
              // Playback runs only through the timeline transport
              // (play/pause button + Space shortcut), not the player itself. clickToPlay
              // off = clicking the frame doesn't toggle; spaceKeyToPlayOrPause off = the app
              // shortcut is the single Space handler (the Player's own handler would
              // double-toggle it to a no-op).
              clickToPlay={fullscreen}
              spaceKeyToPlayOrPause={false}
              loop
            />
            {showSafe && <SafeZoneOverlay />}
            {!pickMode && !fullscreen && onTransformItem && state.items.filter(item => item.id === state.selectedId && ['video','image','text','solid'].includes(item.kind)).map(item => (
              <TouchTransformOverlay key={item.id} item={item} state={state} playerRef={playerRef} onCommit={onTransformItem} onDraft={setGesture} onEditText={onEditText ? () => setEditingText(item.id) : undefined} />
            ))}
            {editingText && onEditText && <div style={{position:'absolute',inset:0,zIndex:6,display:'grid',placeItems:'center',background:'#0008'}}><textarea autoFocus aria-label="Edit text clip" defaultValue={String(state.items.find(i=>i.id===editingText)?.props?.text??'')} onKeyDown={e=>{if(e.key==='Escape')setEditingText(null);if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){onEditText(editingText,e.currentTarget.value);setEditingText(null);}}} onBlur={e=>{onEditText(editingText,e.currentTarget.value);setEditingText(null);}} style={{width:'75%',minHeight:85,background:'#202329',color:'#fff',fontSize:20,padding:12,border:'1px solid #68b8a7',borderRadius:6}} /></div>}
            {pickMode && <RegionPickOverlay state={state} playerRef={playerRef} />}
            {!pickMode && !fullscreen && onUpdateCaptions && (
              <CaptionPreviewEditor state={state} playerRef={playerRef} onUpdateCaptions={onUpdateCaptions} onSeedChat={onSeedChat} />
            )}
          </div>
        )}
      </div>
    </section>
  );
});

// Selection-mode marquee over the video rect: drag a rectangle → canvas-region
// reference in COMPOSITION coordinates, with the visual clips it covers at the
// current frame (emits openchatcut:canvas-region-marked).
function RegionPickOverlay({ state, playerRef }: { state: TimelineState; playerRef: RefObject<PlayerRef | null> }) {
  const t = useT();
  const boxRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const pos = (event: React.PointerEvent) => {
    const rect = boxRef.current!.getBoundingClientRect();
    return {
      x: Math.min(Math.max(event.clientX - rect.left, 0), rect.width),
      y: Math.min(Math.max(event.clientY - rect.top, 0), rect.height),
    };
  };
  return (
    <div
      ref={boxRef}
      title={t('拖拽框选画面区域作为引用')}
      onPointerDown={(event) => {
        if (event.button !== 0) return; // left button only
        event.currentTarget.setPointerCapture(event.pointerId);
        const p = pos(event);
        setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
      }}
      onPointerMove={(event) => {
        if (!drag) return;
        const p = pos(event);
        setDrag((d) => (d ? { ...d, x1: p.x, y1: p.y } : d));
      }}
      onPointerUp={() => {
        if (!drag || !boxRef.current) return;
        const rect = boxRef.current.getBoundingClientRect();
        const region = regionFromDrag(
          { x: drag.x0, y: drag.y0 }, { x: drag.x1, y: drag.y1 },
          rect.width, rect.height, state.width, state.height,
        );
        if (region) {
          emitSelectionRef(canvasRegionRef(region, Math.round(playerRef.current?.getCurrentFrame() ?? 0), state));
        }
        setDrag(null);
      }}
      style={{ position: 'absolute', inset: 0, zIndex: 5, cursor: 'crosshair', touchAction: 'none' }}
    >
      {drag && (
        <div style={{
          position: 'absolute',
          left: Math.min(drag.x0, drag.x1),
          top: Math.min(drag.y0, drag.y1),
          width: Math.abs(drag.x1 - drag.x0),
          height: Math.abs(drag.y1 - drag.y0),
          border: `0.5px solid ${theme.accent}`,
          background: 'rgba(220,112,54,0.14)', // theme.accent @ 14%
          pointerEvents: 'none',
        }} />
      )}
    </div>
  );
}

// Broadcast-style safe areas over the video rect: action-safe (~5% inset) +
// title-safe (~10% inset) + center guides. A pure composition aid for framing
// vertical/short-form cuts; overlay only, never burned into the export.
function SafeZoneOverlay() {
  const frame = (inset: string, opacity: number): CSSProperties => ({
    position: 'absolute', inset, border: `0.5px dashed rgba(255,255,255,${opacity})`, borderRadius: 2,
  });
  const line: CSSProperties = { position: 'absolute', background: 'rgba(255,255,255,0.18)' };
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={frame('5%', 0.55)} />
      <div style={frame('10%', 0.35)} />
      <div style={{ ...line, left: '50%', top: '46%', width: 1, height: '8%' }} />
      <div style={{ ...line, top: '50%', left: '46%', height: 1, width: '8%' }} />
    </div>
  );
}

/** Surface/tablet gestures edit the selected visual clip, not the Player viewport.
 * Pointer Events also support pen and mouse. Commit once per gesture for undo.
 * This overlay is disabled while the region picker or fullscreen is active. */
function TouchTransformOverlay({item,state,playerRef,onCommit,onDraft,onEditText}:{
  item:TimelineItem; state:TimelineState; playerRef:RefObject<PlayerRef|null>;
  onCommit:(id:string,patch:ClipTransform,localFrame:number)=>void;
  onDraft:(draft:{id:string;patch:ClipTransform}|null)=>void;
  onEditText?:()=>void;
}) {
  const pointers=useRef(new Map<number,{x:number;y:number}>());
  const baseline=useRef<{centerX:number;centerY:number;distance:number;angle:number;transform:Required<ClipTransform>}|null>(null);
  const draft=useRef<Required<ClipTransform>>({x:0,y:0,scale:1,rotation:0});
  const [live,setLive]=useState<Required<ClipTransform>|null>(null);
  const initial=useRef<Required<ClipTransform>>({x:0,y:0,scale:1,rotation:0});
  const localFrame=useRef(0);
  useEffect(() => () => onDraft(null), [onDraft]);
  const changed = (value: Required<ClipTransform>): ClipTransform => {
    const patch: ClipTransform = {};
    for (const prop of ['x','y','scale','rotation'] as const) if (Math.abs(value[prop]-initial.current[prop]) > 0.00001) patch[prop]=value[prop];
    return patch;
  };
  const active=()=>{
    const frame=playerRef.current?.getCurrentFrame()??0;
    return frame>=item.startFrame&&frame<item.startFrame+item.durationInFrames&&!state.tracks?.[item.track]?.locked;
  };
  const metrics=(node:HTMLElement)=>{
    const rect=node.getBoundingClientRect();
    const pts=[...pointers.current.values()];
    const a=pts[0],b=pts[1];
    const centerX=b?(a.x+b.x)/2:a.x;
    const centerY=b?(a.y+b.y)/2:a.y;
    return {centerX,centerY,distance:b?Math.hypot(b.x-a.x,b.y-a.y):0,
      angle:b?Math.atan2(b.y-a.y,b.x-a.x):0,width:rect.width,height:rect.height};
  };
  const restart=(node:HTMLElement)=>{
    if(!pointers.current.size){baseline.current=null;return;}
    const m=metrics(node);
    baseline.current={...m,transform:{...draft.current}};
  };
  return <div aria-label="Drag, pinch or rotate selected clip" title="Drag to move; pinch to scale; twist to rotate"
    style={{position:'absolute',inset:0,zIndex:3,touchAction:'none',cursor:'move',
      border:'1px solid rgba(80,220,200,.7)',boxSizing:'border-box'}}
    onDoubleClick={item.kind==='text'?onEditText:undefined}
    onPointerDown={e=>{
      if(!active()||pointers.current.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
      if(!pointers.current.size){
        playerRef.current?.pause();
        localFrame.current=Math.round((playerRef.current?.getCurrentFrame()??0)-item.startFrame);
        const base={x:item.transform?.x??0,y:item.transform?.y??0,scale:item.transform?.scale??1,rotation:item.transform?.rotation??0};
        for(const prop of ['x','y','scale','rotation'] as const){
          const points=item.keyframes?.[prop];
          if(points?.length)base[prop]=sampleKeyframes(points,localFrame.current);
        }
        initial.current=base;draft.current={...base};setLive({...base});
      }
      pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
      restart(e.currentTarget);
    }}
    onPointerMove={e=>{
      if(!pointers.current.has(e.pointerId)||!baseline.current)return;
      pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const m=metrics(e.currentTarget),b=baseline.current;
      const t=b.transform;
      const next={x:Math.max(-100,Math.min(100,t.x+(m.centerX-b.centerX)/m.width*100)),
        y:Math.max(-100,Math.min(100,t.y+(m.centerY-b.centerY)/m.height*100)),
        scale:Math.max(.05,Math.min(10,t.scale*(b.distance>0&&m.distance>0?m.distance/b.distance:1))),
        rotation:Math.max(-3600,Math.min(3600,t.rotation+(b.distance>0&&m.distance>0?Math.atan2(Math.sin(m.angle-b.angle),Math.cos(m.angle-b.angle))*180/Math.PI:0)))};
      draft.current=next;setLive(next);onDraft({id:item.id,patch:changed(next)});
    }}
    onPointerUp={e=>{
      if(!pointers.current.has(e.pointerId))return;
      pointers.current.delete(e.pointerId);
      if(!pointers.current.size){
        const patch=changed(draft.current);
        if(active()&&Object.keys(patch).length) onCommit(item.id,patch,localFrame.current);
        baseline.current=null;setLive(null);onDraft(null);
      }else restart(e.currentTarget);
    }}
    onPointerCancel={e=>{
      pointers.current.delete(e.pointerId);
      pointers.current.clear();baseline.current=null;setLive(null);onDraft(null);
    }}>
    {live&&<span style={{position:'absolute',bottom:5,left:5,pointerEvents:'none',background:'#152024dc',
      color:'#fff',fontSize:11,padding:'3px 6px',borderRadius:4}}>
      {Math.round(live.scale*100)}% · {Math.round(live.rotation)}°
    </span>}
  </div>;
}

