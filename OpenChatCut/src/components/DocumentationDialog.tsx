import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { theme } from '../theme';
import overview from '../../docs/README.md?raw';
import capabilities from '../../docs/CAPABILITIES.md?raw';
import manual from '../../docs/MANUAL_EDITING.md?raw';
import agents from '../../docs/AGENT_EDITING.md?raw';
import localization from '../../docs/LOCALIZATION.md?raw';

const pages = [
  { id: 'overview', label: 'Overview', body: overview },
  { id: 'capabilities', label: 'Capabilities', body: capabilities },
  { id: 'manual', label: 'Manual editing', body: manual },
  { id: 'agents', label: 'Codex & Claude Code', body: agents },
  { id: 'localization', label: 'Localization', body: localization },
] as const;

export function DocumentationDialog({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState<string>('overview');
  const [query, setQuery] = useState('');
  const matches = useMemo(() => pages.filter(p => !query.trim() ||
    (p.label + '\n' + p.body).toLowerCase().includes(query.trim().toLowerCase())), [query]);
  const current = matches.find(p => p.id === selected) ?? matches[0];
  return (
    <div role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#000a', display: 'grid', placeItems: 'center', padding: 18 }}>
      <section role="dialog" aria-modal="true" aria-label="OpenChatCut documentation"
        onKeyDown={e => { if (e.key === 'Escape') onClose(); }}
        style={{ width: 'min(1100px, 100%)', height: 'min(760px, 92vh)', display: 'flex', flexDirection: 'column',
          background: theme.panel, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 10, overflow: 'hidden' }}>
        <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: `1px solid ${theme.border}` }}>
          <strong>Documentation</strong>
          <input aria-label="Search documentation" placeholder="Search all documentation…" value={query}
            onChange={e => setQuery(e.target.value)}
            style={{ flex: 1, minWidth: 0, padding: 8, background: theme.bg, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 6 }} />
          <button onClick={onClose} aria-label="Close documentation" style={{ cursor: 'pointer', background: theme.panelAlt, color: theme.text, border: `1px solid ${theme.border}`, borderRadius: 5, padding: '5px 10px' }}>Close</button>
        </header>
        <div style={{ display: 'flex', minHeight: 0, flex: 1 }}>
          <nav aria-label="Documentation pages" style={{ width: 205, flexShrink: 0, borderRight: `1px solid ${theme.border}`, overflowY: 'auto', padding: 10 }}>
            {matches.map(page => <button key={page.id} onClick={() => setSelected(page.id)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 8px', marginBottom: 4, border: 0, borderRadius: 5,
                background: current?.id === page.id ? theme.panelAlt : 'transparent', color: theme.text, cursor: 'pointer' }}>{page.label}</button>)}
            {matches.length === 0 && <small>No matching pages</small>}
          </nav>
          <article style={{ overflowY: 'auto', flex: 1, minWidth: 0, padding: '14px 28px', lineHeight: 1.65, overflowWrap: 'anywhere' }}>
            {current && <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
              a: ({ href, children }) => {
                if (href && !/^(https?:|mailto:|#)/i.test(href)) {
                  const name = href.split('/').pop()?.replace(/\.md(?:#.*)?$/i, '');
                  const page = pages.find(p => p.id.toLowerCase() === name?.toLowerCase() ||
                    (name === 'README' && p.id === 'overview') ||
                    (name === 'MANUAL_EDITING' && p.id === 'manual') ||
                    (name === 'AGENT_EDITING' && p.id === 'agents') ||
                    (name === 'LOCALIZATION' && p.id === 'localization'));
                  if (page) return <a href="#" onClick={e => { e.preventDefault(); setSelected(page.id); }}>{children}</a>;
                }
                return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
              },
              table: ({ children }) => <div style={{ overflowX: 'auto' }}><table style={{ borderCollapse: 'collapse', width: '100%' }}>{children}</table></div>,
              th: ({ children }) => <th style={{ border: `1px solid ${theme.border}`, padding: 7, textAlign: 'left' }}>{children}</th>,
              td: ({ children }) => <td style={{ border: `1px solid ${theme.border}`, padding: 7 }}>{children}</td>,
              code: ({ children }) => <code style={{ background: theme.panelAlt, padding: '2px 4px', borderRadius: 3 }}>{children}</code>,
            }}>{current.body}</ReactMarkdown>}
          </article>
        </div>
      </section>
    </div>
  );
}
