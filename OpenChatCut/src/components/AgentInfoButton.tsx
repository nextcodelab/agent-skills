import {useEffect, useRef, useState} from 'react';
import {theme} from '../theme';
import './agent-info.css';

const skill = '../media-tools-skills/.agents/skills/openchatcut-live-edit/SKILL.md';
const agentPrompt = [
  'Work directly in the running Frameweave editor (OpenChatCut) using its MCP connection.',
  'Read the project skill at '+skill+' and the currently selected editing guides with manage_skill current.',
  'Check openchatcut_status, read_project, read_timeline and live_preview status. Verify the active project and sequence.',
  'For visual edits use capture_preview_frame at the target timeline frame. Inspect the frame, edit the live timeline, and verify the result.',
  'Keep source media intact. Save editable changes. Follow the current Output folder selection for any requested exports.',
  'My editing request: '
].join('\n');
export function AgentInfoButton() {
  const [helpNotice, setHelpNotice] = useState('');
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) ref.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <details ref={ref} className="cc-agent-info">
      <summary aria-label="Agent skills and MCP" title="Agent skills and MCP">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/></svg>
      </summary>
      <div className="cc-agent-info-panel" style={{background:theme.panel,borderColor:theme.border,color:theme.text}}>
        <div className="cc-agent-heading">
          <span className="cc-agent-heading-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h2m-2 9h2"/></svg></span>
          <div><strong>Agent skills and MCP</strong><p>Connect Codex to the running editor.</p></div>
        </div>
        <div className="cc-agent-field"><b>MCP endpoint</b><code>{location.origin}/api/external-mcp/mcp</code></div>
        <div className="cc-agent-field"><b>Editing skill</b><code>{skill}</code></div>
        <label className="cc-agent-field"><b>Agent prompt</b>
          <textarea aria-label="Copyable agent prompt" readOnly value={agentPrompt} rows={6} />
        </label>
        <button className="cc-agent-action cc-agent-primary" type="button" onClick={()=>void navigator.clipboard.writeText(agentPrompt)
          .then(()=>setHelpNotice('Agent prompt copied.'),()=>setHelpNotice('Select and copy the prompt above.'))}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/></svg>
          Copy agent prompt
        </button>
        {window.openChatCutDesktop?.restart && <div className="cc-agent-desktop">
          <div><b>Desktop controls</b><p>Reconnect the local MCP server.</p></div>
          <button className="cc-agent-action" type="button" onClick={()=>void window.openChatCutDesktop?.restart?.()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 8a9 9 0 1 0 1 7M20 3v5h-5"/></svg>
            Restart app
          </button>
        </div>}
        {helpNotice && <p role="status">{helpNotice}</p>}
      </div>
    </details>
  );
}
