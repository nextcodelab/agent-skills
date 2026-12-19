// 时间线顶部工具栏(逐字搬自 Timeline.tsx):编辑模式簇 / 落轨模式 / 旁白录音 /
// 播放+时间码 / 缩放簇 / 画幅比例 / 字幕显示 / 全屏。时间码 span 由播放头绘制器经
// timecodeRef 直写(rAF 合帧),这里只渲初值。
import { useRef, useState, type RefObject } from 'react';
import { theme } from '../../theme';
import { Icon, type IconName } from '../icons';
import { ASPECT_PRESETS, type TimelineState } from '../../editor/types';
import type { EditorCommands } from '../../editor/store';
import { useT } from '../../i18n/locale';
import { invokeAction } from '../../shortcuts/actionRegistry';
import { MIN_TIME_ZOOM, fmt } from './timelineUtil';
import { TimelineSpeedControl } from './TimelineSpeedControl';

// Group spacing between toolbar clusters uses gaps without a visible divider.
function ToolSep() {
  return <span style={{ width: 0, margin: '0 6px', flexShrink: 0 }} />;
}

// One icon toolbar button: monochrome line glyphs, active = accent.
// 提示走 cc-tip 即时 tooltip(原生 title 有 ~1s 固有延迟);tipRight = 近右缘右对齐
function TB({ icon, title, onClick, active, disabled, tipRight }: {
  icon: IconName; title: string; onClick?: () => void; active?: boolean; disabled?: boolean; tipRight?: boolean;
}) {
  return (
    <button className={`cc-tip${tipRight ? ' cc-tip-r' : ''}`} data-tip={title} aria-label={title} onClick={onClick} disabled={disabled}
      style={{ width: 24, height: 24, background: 'none', border: 'none', cursor: disabled ? 'default' : 'pointer', padding: 0, borderRadius: 4, display: 'grid', placeItems: 'center', lineHeight: 0, color: disabled ? theme.textDim : active ? theme.accent : theme.textMuted, opacity: disabled ? 0.4 : 1 }}
      onMouseEnter={(e) => { if (!disabled && !active) e.currentTarget.style.background = theme.panelAlt; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}>
      <Icon name={icon} size={16} />
    </button>
  );
}

export type EditMode = 'selection' | 'blade' | 'trim' | 'pen';

interface TimelineToolbarProps {
  doc: import('../../editor/types').ProjectDoc;
  resetPlayer: () => void;
  state: TimelineState;
  commands: EditorCommands;
  editMode: EditMode;
  placeMode: 'insert' | 'overwrite';
  setPlaceMode: (m: 'insert' | 'overwrite') => void;
  snapping: boolean;
  recorder: { recording: boolean; error: string | null; toggle: () => void };
  canRecord: boolean;
  playing: boolean;
  /** painted imperatively by the playhead painter */
  timecodeRef: RefObject<HTMLSpanElement | null>;
  playheadFrame: number;
  total: number;
  captionsVisible: boolean;
  zoom: number;
  setZoom: (z: number) => void;
}

export function TimelineToolbar({
  doc, resetPlayer, state, commands, editMode, placeMode, setPlaceMode, snapping,
  recorder, canRecord, playing, timecodeRef, playheadFrame, total, captionsVisible,
  zoom, setZoom,
}: TimelineToolbarProps) {
  const t = useT();
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=useRef<TimelineState|null>(null);
  const pendingDoc=useRef<typeof doc|null>(null);
  const [allSequences,setAllSequences]=useState(false);
  const empty=!state.items.length&&!state.captions&&!state.markers?.length&&!state.transitions?.length;
  const locked=state.items.some(item=>state.tracks?.[item.track]?.locked);
  function confirmClear(){
    dialog.current?.close();
    const prior=pending.current;
    pending.current=null;
    if(!prior||recorder.recording||(!allSequences&&empty))return;
    if(prior.items!==state.items||prior.markers!==state.markers||prior.tracks!==state.tracks||prior.captions!==state.captions||prior.transitions!==state.transitions){
      window.alert('The timeline changed. Review it and try again.');
      return;
    }
    if(allSequences && pendingDoc.current?.timelines!==doc.timelines){
      window.alert('The sequences changed. Review them and try again.');
      return;
    }
    resetPlayer();
    if(allSequences){
      commands.applyDoc({...doc,timelines:doc.timelines.map(t=>({...t,items:[],selectedId:null,selectedIds:[],transitions:[],markers:[],captions:null}))});
      return;
    }
    commands.applyState({...state,items:[],selectedId:null,selectedIds:[],transitions:[],markers:[],captions:null});
  }
  const speedItem = state.items.find((item) => (
    item.id === state.selectedId && (item.kind === 'video' || item.kind === 'audio')
  )) ?? null;
  return (
    <div className="cc-timeline-toolbar">
      <div className="cc-timeline-tool-group">
        <select aria-label="Add track" title="Add a track to this sequence" value=""
          style={{background:'#25272a',color:'#eee',border:'1px solid #414448',borderRadius:5,fontSize:12,height:26,width:88,cursor:'pointer'}}
          onChange={e=>{
            const kind=e.currentTarget.value;
            if(kind==='video'||kind==='audio')commands.createTrack(kind);
          }}>
          <option disabled value="">＋ Track</option>
          <option value="video">Add Video Track</option>
          <option value="audio">Add Audio Track</option>
        </select>
        <TB icon="trash" title="Clear timeline…" disabled={(empty&&!doc.timelines.some(t=>t.items.length||t.captions||t.markers?.length||t.transitions?.length))||recorder.recording} onClick={()=>{
          setAllSequences(false);
          pendingDoc.current=doc;
          pending.current=state;
          dialog.current?.showModal();
          dialog.current?.querySelector('button')?.focus();
        }}/>
        <dialog ref={dialog} aria-labelledby="clear-heading" onKeyDown={e=>e.stopPropagation()} onClose={()=>{pending.current=null;}}
          style={{background:'#202125',border:'1px solid #47494f',borderRadius:12,color:'#eee',padding:22,width:360,whiteSpace:'normal',lineHeight:1.5}}>
          <strong id="clear-heading" style={{fontSize:17}}>{allSequences?"Clear all sequences?":"Clear this timeline?"}</strong>
          <p>{allSequences
            ? `Remove clips, transitions, captions and markers from all ${doc.timelines.length} sequences?`
            : `Remove all ${state.items.length} clips, transitions, captions and markers from the current sequence?`}</p>
          <label style={{display:'flex',alignItems:'center',gap:9,cursor:'pointer'}}>
            <input type="checkbox" checked={allSequences} onChange={e=>setAllSequences(e.target.checked)} />
            Clear all sequences
          </label>
          {locked&&<p style={{color:'#ffbd79'}}>This includes clips on locked tracks.</p>}
          <p style={{color:'#bfc3cd'}}>Your media files and sequence tabs stay intact. Press Ctrl+Z to undo.</p>
          <div style={{display:'flex',justifyContent:'flex-end',gap:10}}>
            <button type="button" style={{background:'#363940',border:0,color:'white',padding:'8px 14px',borderRadius:6,cursor:'pointer'}} onClick={()=>dialog.current?.close()}>Cancel</button>
            <button type="button" style={{background:'#bd3835',border:0,color:'white',padding:'8px 14px',borderRadius:6,cursor:'pointer'}} onClick={confirmClear}>{allSequences?"Clear all sequences":"Clear timeline"}</button>
          </div>
        </dialog>
        <ToolSep />
        <TB icon="cursor" title={t('选择模式 (V)：拖动移动 / 裁剪首尾')} active={editMode === 'selection'} onClick={() => invokeAction('interaction-mode-selection', undefined, 'toolbar')} />
        <TB icon="trim" title={t('修剪模式 (N)：裁剪片段边缘，后续片段自动跟随合缝（波纹）')} active={editMode === 'trim'} onClick={() => invokeAction('interaction-mode-trim', undefined, 'toolbar')} />
        <TB icon="blade" title={t('刀片模式 (B)：点击片段在该处切分')} active={editMode === 'blade'} onClick={() => invokeAction('interaction-mode-blade', undefined, 'toolbar')} />
        <TB icon="pencil" title={t('钢笔模式 (P)：在选中片段上点击绘制透明度关键帧（纵向=不透明度，拖点改帧/值，右键删点）')} active={editMode === 'pen'} onClick={() => invokeAction('interaction-mode-pen', undefined, 'toolbar')} />
        <TB icon="scissors" title={t('在播放头切分选中片段 (C)')} onClick={() => invokeAction('split', undefined, 'toolbar')} />
        <TB icon="magnet" title={snapping ? t('磁性吸附：开 (S)') : t('磁性吸附：关 (S)')} active={snapping} onClick={() => invokeAction('snapping', undefined, 'toolbar')} />
        <ToolSep />
        <TB
          icon="insert"
          title={t('插入落轨：库素材/模板拖入时把后续片段后推（波纹插入）')}
          active={placeMode === 'insert'}
          onClick={() => setPlaceMode('insert')}
        />
        <TB
          icon="film"
          title={t('覆盖落轨：库素材/模板按帧位叠放，不推后续片段（默认）')}
          active={placeMode === 'overwrite'}
          onClick={() => setPlaceMode('overwrite')}
        />
        <ToolSep />
        <span className="cc-mic-group">
          <TB icon="mic" active={recorder.recording}
            title={recorder.recording ? t('● 录音中，点击停止') : recorder.error ? t('录音失败：{error}', { error: recorder.error }) : t('录制旁白（麦克风 → 音频轨）')}
            disabled={!canRecord} onClick={recorder.toggle} />
          <Icon name="chevronDown" size={13} />
        </span>
        {recorder.recording && <span title={t('录音中')} style={{ width: 8, height: 8, borderRadius: '50%', background: theme.accent, animation: 'cc-rec-pulse 1.2s ease-out infinite', flexShrink: 0 }} />}
        <TimelineSpeedControl
          item={speedItem}
          onChange={(rate) => { if (speedItem) commands.setItemSpeed(speedItem.id, rate); }}
        />
      </div>
      <span style={{ flex: 1 }} />
      <TB
        icon={playing ? 'pause' : 'play'}
        title={playing ? t('暂停 (空格)') : t('播放 (空格)')}
        active={playing}
        onClick={() => invokeAction('play-pause', undefined, 'toolbar')}
      />
      <span ref={timecodeRef} className="cc-timeline-timecode">{fmt(playheadFrame, state.fps)} / {fmt(total, state.fps)}</span>
      <span style={{ flex: 1 }} />
      <TB icon="zoomOut" title={t('缩小时间轴 (⌘−)')} tipRight onClick={() => invokeAction('zoom-out', undefined, 'toolbar')} />
      <input type="range" min={MIN_TIME_ZOOM} max={6} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))}
        title={t('缩放时间轴')} className="cc-timeline-zoom" />
      <TB icon="zoomIn" title={t('放大时间轴 (⌘＋)')} tipRight onClick={() => invokeAction('zoom-in', undefined, 'toolbar')} />
      <TB icon="fit" title={t('适配视图 (⇧Z)')} tipRight onClick={() => invokeAction('zoom-fit', undefined, 'toolbar')} />
      <label className="cc-aspect-select cc-tip cc-tip-r" data-tip={t('画幅比例')}>
        <Icon name="aspect" size={16} />
        <select aria-label={t('画幅比例')} value={ASPECT_PRESETS.find((preset) => preset.width === state.width && preset.height === state.height)?.label ?? ''}
          onChange={(event) => {
            if (event.target.value === '__contain__' || event.target.value === '__cover__') {
              commands.setAspect(state.width, state.height, event.target.value === '__cover__' ? 'cover' : 'contain');
              return;
            }
            const preset = ASPECT_PRESETS.find((entry) => entry.label === event.target.value);
            if (preset) commands.setAspect(preset.width, preset.height, state.fit);
          }}>
          <optgroup label={t('画幅比例')}>{ASPECT_PRESETS.map((preset) => <option key={preset.label} value={preset.label}>{preset.label}</option>)}</optgroup>
          <optgroup label={t('内容适配')}><option value="__contain__">{t('留边')}</option><option value="__cover__">{t('裁切')}</option></optgroup>
        </select>
      </label>
      <button className={`cc-caption-toggle cc-tip cc-tip-r${captionsVisible ? ' active' : ''}`} data-tip={state.captions ? t('字幕显示') : t('字幕显示（当前还没有字幕，先转写或让 Agent 生成）')} aria-label={t('字幕显示')} disabled={!state.captions} onClick={() => state.captions && commands.updateCaptions({ enabled: !captionsVisible })}><Icon name="captions" size={17} /><span>{captionsVisible ? t('开启') : t('未开启')}</span><Icon name="chevronDown" size={13} /></button>
      <TB icon="fullscreen" title={t('全屏预览')} tipRight onClick={() => invokeAction('fullscreen', undefined, 'toolbar')} />
    </div>
  );
}
