import {showEdits} from '../../agent/editMotion';
import { validPin, type EditPin } from '../../agent/editPin';
import './studio-chat.css';
import { useEffect, useRef, useState } from 'react';
import { theme } from '../../theme';
import { useT } from '../../i18n/locale';
import type { AgentContext } from '../../agent/context';
import type { MediaAsset, TimelineState } from '../../editor/types';
import { kindOf } from '../../media/upload';
import { useAgent } from '../../agent/useAgent';
import { thinkingPhrase } from './thinkingPhrases';
import { onSelectionRef, refPromptToken, setSelectionRefMode } from '../../agent/selection-refs';
import { shouldBlockAutoApply } from '../../agent/skills/skillGuard';
import { ProposalCard } from './ProposalCard';
import { ChatMessage } from './ChatMessage';
import { ToolGroupRow } from './ToolGroupRow';
import { groupMessages } from './message-groups';
import { ChatComposer, type ChatMode, type RefItem } from './ChatComposer';
import { BrandMark, Icon, OpenChatCutWordmark } from '../icons';
import {
  clearComposerDraft,
  loadChatAutoApply,
  loadChatMode,
  loadComposerDraft,
  saveChatAutoApply,
  saveChatMode,
  saveComposerDraft,
} from '../../persist/sessionPrefs';

const EMPTY_PROJECT_STARTERS = [
  { label: '口播净剪', description: '去停顿、赘词并同步字幕', prompt: '精剪当前口播：去掉无效停顿和赘词，并生成同步字幕', icon: 'scissors' as const },
  { label: '动态包装', description: '标题、数据卡与转场动效', prompt: '为当前内容设计动态包装，包含标题、信息卡和转场动效', icon: 'film' as const },
  { label: '长片拆条', description: '提炼高光并重排为短视频', prompt: '从当前长视频中提炼高光，重排成适合发布的短视频', icon: 'video' as const },
  { label: '产品故事', description: '围绕卖点组织脚本和镜头', prompt: '围绕产品卖点组织脚本和镜头，制作一支产品宣传短片', icon: 'sparkles' as const },
  { label: 'AI 影像', description: '从概念生成镜头与声音', prompt: '根据我的概念策划一支 AI 影像，补全镜头、声音和节奏', icon: 'image' as const },
  { label: '知识成片', description: '把主题整理成清晰讲解', prompt: '把主题整理成结构清晰、带字幕和视觉提示的讲解视频', icon: 'play' as const },
];

interface ChatPanelProps {
  currentPosition: () => {frame:number;zone?:unknown};
  ctx: AgentContext;
  /** the current project's id — chat history is persisted per project */
  projectId: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** show a proposal's draft result in the player (null = show committed state) */
  onPreviewState: (state: TimelineState | null) => void;
  /** prefill the composer (library「用 AI 生成」); bump the number to re-seed */
  seed?: { pin?: EditPin; text: string; nonce: number; reference?: RefItem } | null;
  /** active creative-mode skill id (agent_skill), or null */
  creativeMode: string | null;
  onCreativeModeChange: (id: string | null) => void;
  /** Import a pasted/attached file into the media pool (same pipeline as 我的素材 upload). */
  onImportMedia: (file: File) => Promise<MediaAsset>;
}

// 运行计时:AI 思考/执行期间实时跳动的秒数(保留两位小数)。挂载即起表,
// 随 running 指示行卸载;一位小数 100ms 刷新即可,tabular-nums 防抖动。
function ElapsedTimer() {
  const [now, setNow] = useState(() => performance.now());
  const startRef = useRef(performance.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(id);
  }, []);
  const secs = Math.max(0, (now - startRef.current) / 1000);
  return (
    <span style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.75, flexShrink: 0 }}>
      {secs.toFixed(1)}s
    </span>
  );
}

// 前置 skill_guard 卡上的技能中文名(受 gate 的 3 个生成技能)
const GUARD_SKILL_LABELS = {
  'image-gen': '图像生成',
  'motion-graphic-gen': 'MG 动画生成',
  'video-gen': '视频生成',
} as const;

export function ChatPanel({ currentPosition, ctx, projectId, collapsed, onToggleCollapse, onPreviewState, seed, creativeMode, onCreativeModeChange, onImportMedia }: ChatPanelProps) {
  const t = useT();
  const { messages, hydrated, running, send, stop, enhance, proposal, applyProposal, rejectProposal, clearHistory, proposalStale, forceApplyProposal, reProposeStale, pendingGuard, liveTool } = useAgent(ctx, projectId);
  const [pin,setPin]=useState<EditPin>();
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ChatMode>('agent');
  const [autoApply, setAutoApply] = useState(false);
  const [enhancing, setEnhancing] = useState(false);
  const [selectedRefs, setSelectedRefs] = useState<RefItem[]>([]);
  // Restore composer draft / mode when switching projects (session continuity).
  useEffect(() => {
    setInput(loadComposerDraft(projectId));
    setMode(loadChatMode(projectId));
    setAutoApply(loadChatAutoApply(projectId));
    setSelectedRefs([]);
  }, [projectId]);
  // Debounced draft persist — empty clears the key.
  useEffect(() => {
    const id = window.setTimeout(() => saveComposerDraft(projectId, input), 350);
    return () => window.clearTimeout(id);
  }, [input, projectId]);
  useEffect(() => { saveChatMode(projectId, mode); }, [mode, projectId]);
  useEffect(() => { saveChatAutoApply(projectId, autoApply); }, [autoApply, projectId]);
  // 选择模式: panels pick clips/regions/words as refs
  const [selecting, setSelecting] = useState(false);
  const [pasting, setPasting] = useState(0);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  // one film-crew "thinking…" phrase per running turn
  const runSeedRef = useRef(0);
  if (running && runSeedRef.current === 0) runSeedRef.current = messages.length + 1;
  if (!running) runSeedRef.current = 0;
  // 正在收 thinking(本轮助手气泡只有思考、还没正文)→ 底部指示换成微光「思考中…」;
  // 无 thinking 数据时保留原随机片场短语。
  const lastMsg = messages[messages.length - 1];
  const streamingThinking = running && lastMsg?.role === 'assistant' && !!lastMsg.thinking && !lastMsg.text;

  // @-referenceable things: media-pool assets + template library
  const references: RefItem[] = [
    ...ctx.getDoc().assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind })),
    ...ctx.templates.slice(0, 40).map((tpl) => ({ id: tpl.id, name: tpl.name, kind: 'template' as const })),
  ];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, running, proposal]);

  // library「用 AI 生成」seeds the composer (attaches the template as a chat ref)
  useEffect(() => {
    if (seed && !collapsed) {
      setPin(seed.pin);
      if(seed.pin){

        setIssue("");
        requestAnimationFrame(()=>taRef.current?.focus());
      }else setInput(seed.text);
      setSelectedRefs(seed.reference ? [seed.reference] : []);
      taRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed?.nonce]);

  // clear any preview when the proposal is resolved (applied/rejected)
  useEffect(() => { if (!proposal) onPreviewState(null); }, [proposal, onPreviewState]);

  // 设置·自动应用: when on, apply the proposal (all ops) as soon as it arrives.
  // skill_guard: high-cost tools still require the proposal card.
  useEffect(() => {
    if (!proposal || !autoApply) return;
    if (shouldBlockAutoApply(proposal, autoApply)) return;
    const all = new Set(proposal.options[0].operations.map((_, i) => i));
    applyProposal(all);
  }, [proposal, autoApply, applyProposal]);

  const [route, setRoute] = useState(() => localStorage.getItem('frameweave.agent') || 'codex');
  const local = route === 'local';
  const cli = route === 'codex' || route === 'claude';
  const cliOptions = () => cli
    ? {provider:route as 'codex'|'claude',position:currentPosition(),pin,preview:onPreviewState} : undefined;
  const [inbox,setInbox] = useState<{id:string,message:string,reply:string,context?:{position?:{frame?:number,zone?:{inFrame?:number|null,outFrame?:number|null}}}}[]>([]);
  const [issue,setIssue] = useState('');
  const historyRef = useRef<HTMLDivElement>(null);
  const lastReply=inbox.at(-1)?.reply;
  useEffect(()=>{const el=historyRef.current;if(el) el.scrollTop=el.scrollHeight;},[inbox.length,lastReply,local]);
  const posting = useRef(false);
  const endpoint = '/api/codex-inbox?project='+encodeURIComponent(projectId);
  useEffect(()=>{
    if (!local) return;
    let live=true;
    setInbox([]);
    async function refresh(){
      try {
        const r=await fetch(endpoint,{headers:{'x-editor-local':'1'}});
        if(!r.ok) throw Error();
        const rows=await r.json();
        if(live){setInbox(rows); setIssue(v=>v.startsWith('Inbox unavailable')?'':v);}
      } catch { if(live) setIssue('Inbox unavailable. Check the local server.'); }
    }
    void refresh();
    const timer=setInterval(refresh,2000);
    return ()=>{live=false;clearInterval(timer);};
  },[endpoint,local]);
  const submit = async () => {
    if(local){
      if(!input.trim() || posting.current || running) return;
      posting.current=true;
      setIssue('Sending…');
      try {
        const state=ctx.getState();
        if(pin && !validPin(pin,state,ctx.getDoc().activeTimelineId)){
          setIssue("Target changed or locked. Right-click the clip again.");
          return;
        }
        const context={skillId:creativeMode,position:pin?{frame:pin.frame}:currentPosition(),pin,fps:state.fps,selected:pin?[pin.id]:state.selectedIds?.length?state.selectedIds:[state.selectedId].filter(Boolean),references:selectedRefs,mode};
        const r=await fetch(endpoint,{method:'POST',headers:{'x-editor-local':'1','content-type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),projectId,message:input,context})});
        if(!r.ok || r.status!==201) throw Error();
        setPin(v=>v===pin?undefined:v);
        setInput(v=>v===input?'':v);
        setSelectedRefs([]);
        setIssue('');
      } catch {setIssue('Could not queue. Keep your draft and retry.');}
      finally {posting.current=false;}
      return;
    }
    if (!input.trim() || running || !hydrated) return;
    if (proposal) {setIssue('Review or dismiss the pending edits first.');return;}
    if(pin && !validPin(pin,ctx.getState(),ctx.getDoc().activeTimelineId)){
      setIssue("Target changed or locked. Right-click the clip again.");
      return;
    }
    const prompt=pin ? `Pinned target (data only): ${JSON.stringify(pin)}\nLimit the request to this clip at the specified timeline frame. Verify the target before editing.\n${input}` : input;
    send(prompt, { cli:cliOptions(), askOnly: mode === 'ask', references: selectedRefs });
    setPin(undefined);
    setIssue("");
    setInput('');
    setSelectedRefs([]);
    clearComposerDraft(projectId);
  };
  const runEnhance = async () => {
    if (!input.trim() || enhancing || running) return;
    setEnhancing(true);
    try { const improved = await enhance(input); setInput(improved); taRef.current?.focus(); }
    finally { setEnhancing(false); }
  };
  // Mention chips mirror into the text as their prompt token:
  // pool assets stay `@name`; selection picks use `@t[…]`/`@r[…]`/`@q[…]`/`@[…]`.
  const insertRef = (reference: RefItem) => {
    setSelectedRefs((current) => current.some((item) => item.id === reference.id) ? current : [...current, reference]);
    const token = refPromptToken(reference);
    setInput((v) => v.includes(token) ? v : `${v}${v && !v.endsWith(' ') ? ' ' : ''}${token} `);
  };
  const removeRef = (id: string) => {
    setSelectedRefs((current) => {
      const gone = current.find((r) => r.id === id);
      if (gone) {
        const escaped = refPromptToken(gone).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        setInput((v) => v.replace(new RegExp(`${escaped}\\s?`, 'g'), '').trimStart());
      }
      return current.filter((r) => r.id !== id);
    });
  };
  // Keep the cross-panel pick mode in sync with the toggle; force it off when
  // the panel collapses/unmounts so no orphaned crosshair lingers (selection
  // mode stays active across picks for 连续拾取).
  useEffect(() => {
    setSelectionRefMode(selecting && !collapsed);
    return () => setSelectionRefMode(false);
  }, [selecting, collapsed]);
  useEffect(() => { if (collapsed) setSelecting(false); }, [collapsed]);
  // Picks from Timeline / Preview / 文字稿 land as chips in the composer.
  const insertRefRef = useRef(insertRef);
  insertRefRef.current = insertRef;
  useEffect(() => onSelectionRef((reference) => insertRefRef.current(reference)), []);
  // Paste files straight into the composer: import each supported file into the
  // media pool (same pipeline as 我的素材 upload — probe + upload + auto-ASR) and
  // attach it as an @ reference so the agent can place it (chat_context_entry).
  const importPastedFiles = async (files: File[]) => {
    const supported = files.filter((f) => kindOf(f) !== null);
    setPasteError(supported.length < files.length ? t('已忽略不支持的文件（仅支持 视频 / 图片 / 音频 / GIF / SVG）') : null);
    for (const file of supported) {
      setPasting((n) => n + 1);
      try {
        const asset = await onImportMedia(file);
        insertRef({ id: asset.id, name: asset.name, kind: asset.kind });
      } catch (reason) {
        setPasteError(reason instanceof Error ? reason.message : t('导入失败'));
      } finally {
        setPasting((n) => n - 1);
      }
    }
  };

  if (collapsed) {
    return (
      <aside className={local ? "studio-chat" : undefined} style={{ gridColumn: 1, gridRow: '2 / 5', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: '10px 0', borderRight: `0.5px solid ${theme.border}`, background: theme.panel }}>
        <button onClick={onToggleCollapse} title={'Expand agent'} style={{ background: 'none', border: 'none', color: theme.textDim, cursor: 'pointer', fontSize: 14 }}><span style={{ transform: 'rotate(-90deg)', display: 'inline-flex' }}><Icon name="chevronDown" size={14} /></span></button>
        <div className="cc-chat-collapsed-brand">Frameweave</div>
      </aside>
    );
  }

  return (
    <aside className={local ? "studio-chat" : undefined} style={{ gridColumn: 1, gridRow: '2 / 5', display: 'flex', flexDirection: 'column', borderRight: `0.5px solid ${theme.border}`, background: theme.panel, minHeight: 0, minWidth: 0 }}>
      <div className="cc-chat-header">
        <div className="cc-chat-brand">
          <BrandMark size={20} />
          <span className="cc-chat-brand-copy">
            <OpenChatCutWordmark width={102} />
            <small>{t('Agent 工作台')}</small>
          </span>
        </div>
        {!local && messages.length > 0 && (
          <button onClick={clearHistory} disabled={running} title={t('清空对话')}
            style={{ background: 'none', border: 'none', color: theme.textDim, cursor: running ? 'default' : 'pointer', opacity: running ? 0.4 : 1, padding: 2, lineHeight: 0 }}>
            <Icon name="trash" size={14} />
          </button>
        )}
        <button onClick={onToggleCollapse} title={'Collapse agent'} style={{ background: 'none', border: 'none', color: theme.textDim, cursor: 'pointer', fontSize: 13 }}><span style={{ transform: 'rotate(90deg)', display: 'inline-flex' }}><Icon name="chevronDown" size={14} /></span></button>
      </div>

      {local && <div className="studio-history" ref={historyRef} role="log" aria-label="Agent conversation">
        {!inbox.length && <div className="studio-start"><strong>Edit with an agent</strong><p>Right-click a clip and choose Tell agent what to do here… to pin a frame. You can also mark a range with I and O.</p>
          {['Split the selected clip here','Review the marked range','Suggest a tighter cut'].map(label=><button key={label} onClick={()=>{setInput(label);taRef.current?.focus();}}>{label}</button>)}</div>}
        {inbox.map(row=>{
          const pos=row.context?.position;
          const z=pos?.zone;
          return <section key={row.id}>
            <header>You <code>Frame {pos?.frame ?? '–'} {z?.inFrame!=null && z.outFrame!=null ? ' · '+z.inFrame+'–'+z.outFrame : ''}</code></header>
            <p>{row.message}</p>
            <header><span aria-hidden>✦</span> Codex</header>
            {row.reply ? <p>{row.reply}</p> : <small>Waiting for Codex…</small>}
          </section>;
        })}
      </div>}
      {!local && <>
      <div ref={scrollRef} className={`cc-chat-messages${messages.length === 0 ? ' empty' : ''}`}>
        {!messages.length && cli && <div className="fw-start">
          <h2>What should we edit?</h2>
          <p>Select clips or pin a frame with a right-click. Review each change, or enable auto-apply for live edits.</p>
          {['Split the selected clip at the playhead','Animate a slow push-in on the selected clip','Add a three-second title at the playhead','Fade out the last second of the selected clip'].map(label =>
            <button key={label} onClick={()=>{setInput(label);taRef.current?.focus();}}>{label}</button>)}
        </div>}
        {messages.length === 0 && !cli && (
          <div className="cc-chat-onboarding">
            <div className="cc-chat-onboarding-kicker">{t('从这里开工')}</div>
            <h2>{t('从一个剪辑目标开始')}</h2>
            <p>{t('选择工作流，或直接描述你想得到的成片。')}</p>
            <div className="cc-chat-starter-list">
              {EMPTY_PROJECT_STARTERS.map((starter) => (
                <button key={starter.label} onClick={() => { setInput(t(starter.prompt)); requestAnimationFrame(() => taRef.current?.focus()); }}>
                  <span className="cc-chat-starter-icon"><Icon name={starter.icon} size={16} /></span>
                  <span className="cc-chat-starter-copy">
                    <strong>{t(starter.label)}</strong>
                    <small>{t(starter.description)}</small>
                  </span>
                  <span className="cc-chat-starter-arrow" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {groupMessages(messages).map((item) =>
          item.kind === 'toolgroup' ? (
            <ToolGroupRow key={item.index} name={item.name} items={item.items} />
          ) : (
            <ChatMessage key={item.index} msg={item.msg}
              streaming={running && item.index === messages.length - 1 && item.msg.role === 'assistant'}
              onContinue={item.msg.role === 'continue' && item.index === messages.length - 1 && !running
                ? () => send('Continue',{cli:cliOptions(),askOnly:mode==='ask'}) : null}
              onWidgetSubmit={(answer) => { if (!running) send(answer, { cli:cliOptions(), askOnly: mode === 'ask' }); }} />
          ),
        )}
        {running && liveTool && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, margin: '9px 0', color: theme.textDim, fontSize: 12.5 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: theme.accent, flexShrink: 0, marginTop: 5, animation: 'cc-rec-pulse 1.2s ease-out infinite' }} />
            <span style={{ minWidth: 0, lineHeight: 1.45 }}>
              <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', letterSpacing: 0.2 }}>{liveTool.name}</span>
              <span style={{ opacity: 0.8 }}> · {t('正在编写参数…')}</span>
              {liveTool.partial.length > 40 && (
                <span style={{ display: 'block', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, opacity: 0.55, overflowWrap: 'anywhere', maxHeight: 48, overflow: 'hidden' }}>
                  …{liveTool.partial.slice(-160)}
                </span>
              )}
            </span>
          </div>
        )}
        {running && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: theme.textDim, fontSize: 12.5, margin: '10px 0' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: theme.accent, animation: 'cc-rec-pulse 1.2s ease-out infinite', flexShrink: 0 }} />
            {streamingThinking ? (
              <>
                <style>{'@keyframes cc-think-glow{0%,100%{opacity:.4}50%{opacity:1}}'}</style>
                <span style={{ animation: 'cc-think-glow 1.4s ease-in-out infinite' }}>{t('思考中…')}</span>
              </>
            ) : (
              <>{t(thinkingPhrase(runSeedRef.current))}…</>
            )}
            <ElapsedTimer />
          </div>
        )}
        {proposal && (proposalStale || !autoApply || shouldBlockAutoApply(proposal, autoApply)) && (
          <ProposalCard proposal={proposal} onApply={applyProposal} onReject={rejectProposal}
            stale={proposalStale} onForceApply={forceApplyProposal} onRePropose={cli ? ()=>{rejectProposal();setInput([...messages].reverse().find(m=>m.role==='user')?.text || '');taRef.current?.focus();} : reProposeStale}
            onPreview={(on) => onPreviewState(on ? proposal.resultState : null)} />
        )}
        {pendingGuard && (
          <div style={{ margin: '10px 0', padding: '10px 12px', border: `0.5px solid ${theme.border}`, borderRadius: 4, background: theme.panelAlt }}>
            <div style={{ fontSize: 12.5, color: theme.text, marginBottom: 8, lineHeight: 1.5 }}>
              {t('AI 请求运行生成技能：{name}', { name: t(GUARD_SKILL_LABELS[pendingGuard.skill]) })}
              <span style={{ color: theme.textDim }}>（{pendingGuard.tool}）</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => pendingGuard.resolve('allow-once')}
                style={{ border: `0.5px solid ${theme.accent}`, background: theme.accent, color: theme.onAccent, borderRadius: 6, padding: '5px 14px', fontSize: 12.5, cursor: 'pointer' }}>
                {t('仅本次允许')}
              </button>
              <button type="button" onClick={() => pendingGuard.resolve('allow-scope')}
                style={{ border: `0.5px solid ${theme.border}`, background: 'transparent', color: theme.text, borderRadius: 6, padding: '5px 14px', fontSize: 12.5, cursor: 'pointer' }}>
                {pendingGuard.skill === 'motion-graphic-gen' ? t('所有工程不再询问') : t('本工程不再询问')}
              </button>
              <button type="button" onClick={() => pendingGuard.resolve('deny')}
                style={{ border: `0.5px solid ${theme.border}`, background: 'transparent', color: theme.textDim, borderRadius: 6, padding: '5px 14px', fontSize: 12.5, cursor: 'pointer' }}>
                {t('拒绝')}
              </button>
            </div>
          </div>
        )}
      </div>

      </>}
      {/* composer — minWidth:0 so narrow chat column can't force send-btn overflow */}
      <div style={{ padding: '12px 12px 12px 12px', borderTop: `0.5px solid ${theme.border}`, minWidth: 0, flexShrink: 0, boxSizing: 'border-box' }}>
        <div className="studio-route">
          <select aria-label="Chat destination" disabled={running || !!proposal} value={route} onChange={e=>{
            setRoute(e.target.value); localStorage.setItem('frameweave.agent',e.target.value);setIssue('');
          }}>
            <option value="codex">Codex CLI</option>
            <option value="claude">Claude Code</option>
            <option value="local">Codex · Local inbox</option>
            <option value="cloud">Claude · Built-in API</option>
          </select>
          <button type="button" className="fw-motion" title="Preview agent motion without changing your timeline" onClick={()=>{
            const state=ctx.getState();
            const count=showEdits(state,state,true);
            setIssue(count?"":"Scroll to a visible clip to preview motion.");
          }}>✦ Preview motion</button>
          {local && <span title="Waiting for an external agent">Manual pickup</span>}
        </div>
        {cli && <div className="fw-status" role="status">
          <b>{running ? 'Working' : mode==='ask' ? 'Read only' : autoApply ? 'Auto-apply' : 'Review edits'}</b>
          <span>Chat and timeline metadata go to {route==='codex'?'Codex':'Claude'}.</span>
        </div>}
        {pin && <div className="edit-pin">
          <button aria-label="Remove pinned target" style={{float:'right'}} onClick={()=>{setPin(undefined);setIssue('');}}>×</button>
          <strong title={pin.name}>{pin.trackLabel} · {pin.name}</strong>
          <div>Frame {pin.frame} · {(pin.frame/pin.fps).toFixed(3)}s · Clip +{pin.localFrame}f</div>
          <button onClick={()=>{
            setInput(v=>v+(v.trim()?' ':'')+'Add a subtle bounce to this clip starting here for 0.5 seconds. Keep the other layers unchanged.');
            taRef.current?.focus();
          }}>+ Bounce here</button>
        </div>}
        {issue && <div role="status" style={{fontSize:12,paddingBottom:6}}>{issue}</div>}        <ChatComposer
          value={input} onChange={(value) => {
            setInput(value);
            setSelectedRefs((current) => current.filter((reference) => value.includes(refPromptToken(reference))));
          }} onSubmit={submit} onStop={stop}
          onEnhance={local || cli ? ()=>setIssue('Prompt enhancement is available with the built-in API.') : runEnhance} enhancing={enhancing} running={running}
          mode={mode} onModeChange={setMode}
          autoApply={autoApply} onAutoApplyChange={setAutoApply}
          selecting={selecting} onToggleSelecting={() => setSelecting((v) => !v)}
          creativeMode={creativeMode} onCreativeModeChange={onCreativeModeChange}
          references={references} onInsertRef={insertRef}
          selectedRefs={selectedRefs} onRemoveRef={removeRef}
          onPasteFiles={importPastedFiles} pasting={pasting > 0}
          pasteError={pasteError} onDismissPasteError={() => setPasteError(null)}
          taRef={taRef}
          placeholder={pin ? "Describe the edit at the pinned frame…" : local || cli ? 'Describe an edit or mention a clip with @…' : messages.length === 0 ? t('描述你想要创建的内容...') : t('告诉 AI 要做哪些修改 - @ 引用素材')} />
      </div>
    </aside>
  );
}


