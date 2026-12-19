import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAgentActivity } from '../agent/activity-store';
import { isActiveActivity, type AgentActivity } from '../agent/activity-types';
import { useT } from '../i18n/locale';
import './AgentActivityFooter.css';

const label = (row: AgentActivity) => row.command.replace(/_/g, ' ');
export function AgentActivityFooter({ projectId }: { projectId: string }) {
  const rows = useAgentActivity(projectId);
  const t = useT();
  const [open, setOpen] = useState(false);
  const running = rows.filter(isActiveActivity);
  const current = running.find(row => row.phase === 'running') ?? running[0] ?? rows[0];
  return <div className="cc-agent-activity">
    <div role="status" aria-live="polite" className="cc-agent-current" data-phase={current?.phase}>
      {current ? <><span>{t(current.phase === 'running' ? 'Running' : current.phase === 'queued' ? 'Queued' : current.phase === 'completed' ? 'Completed' : current.phase === 'timed-out' ? 'Timed out' : current.phase === 'failed' ? 'Failed' : current.phase === 'cancelled' ? 'Cancelled' : 'Interrupted')}: {label(current)}{current.note ? ' · '+current.note : ''}</span>
        {running.length > 1 && <small>+{running.length-1}</small>}</> : <span>{t('Ready')}</span>}
      {running.length > 0 && <i className="cc-agent-progress-line" />}
    </div>
    <button type="button" className="cc-agent-history-button" onClick={() => setOpen(v=>!v)} aria-expanded={open} title={t('AI command history')}>{t('Activity')} <span>{rows.length}</span></button>
    {open && createPortal(<section role="dialog" aria-label={t('AI command history')} className="cc-agent-history">
      <header><strong>{t('AI command history')}</strong><button type="button" onClick={()=>setOpen(false)} aria-label={t('Close')}>×</button></header>
      {rows.length === 0 ? <p>{t('No commands yet')}</p> : <ol>{rows.map(row=><li key={row.id} data-phase={row.phase}>
        <span className="cc-agent-history-state">{t(row.phase)}</span><div><strong>{label(row)}</strong><small>{row.source === 'mcp' ? 'MCP' : t('Editor AI')} · {new Date(row.createdAt).toLocaleTimeString()}{row.finishedAt !== undefined ? ' · '+((row.finishedAt-row.createdAt)/1000).toFixed(1)+'s' : ''}</small>{row.note && <small>{row.note}</small>}</div>
      </li>)}</ol>}
    </section>, document.body)}
  </div>;
}
