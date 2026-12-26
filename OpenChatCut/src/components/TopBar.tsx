import {AgentInfoButton} from './AgentInfoButton';
import { useState } from 'react';
import './editor-toolbar.css';
import { BrandMark, Icon, type IconName } from './icons';
import { ExportHistory } from './ExportHistory';
import { SkinPicker } from './settings/SkinPicker';
import { useT } from '../i18n/locale';
import { invokeAction } from '../shortcuts/actionRegistry';

interface TopBarProps {
  projectName: string;
  canUndo: boolean;
  canRedo: boolean;
  exporting?: boolean;
  onHome?: () => void;
  onRename?: (name: string) => void;
  onDocumentation?: () => void;
}

// one right-side icon button (monochrome lucide, hover-lit)
function TBtn({ icon, title, onClick, disabled }: { icon: IconName; title: string; onClick?: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="fw-tool" aria-label={title} title={title} onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={16} />
    </button>
  );
}

export function TopBar({ projectName, canUndo, canRedo, exporting, onHome, onRename, onDocumentation }: TopBarProps) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(projectName);
  const commit = () => { setEditing(false); if (onRename && draft.trim() && draft.trim() !== projectName) onRename(draft.trim()); };

  return (
    <header className="fw-toolbar">
      <button type="button" className="fw-tool" aria-label={t('返回工程列表')} title={'Frameweave · '+t('返回工程列表')} onClick={onHome}>
        <BrandMark size={22} />
      </button>
      <div className="fw-project-title">
        {editing ? (
          <input autoFocus aria-label={t('双击重命名')} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setEditing(false); }} />
        ) : (
          <button type="button" disabled={!onRename} title={projectName + ' · ' + t('双击重命名')}
            onDoubleClick={() => { setDraft(projectName); setEditing(true); }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setDraft(projectName); setEditing(true); } }}>
            {projectName}
          </button>
        )}
      </div>
      <TBtn icon="undo" title={t('撤销')} onClick={() => invokeAction('undo', undefined, 'toolbar')} disabled={!canUndo} />
      <TBtn icon="redo" title={t('重做')} onClick={() => invokeAction('redo', undefined, 'toolbar')} disabled={!canRedo} />
      <span className="fw-divider" />
      <TBtn icon="bookOpen" title="Documentation" onClick={onDocumentation} />
      <TBtn icon="keyboard" title={t('编辑快捷键')} onClick={() => invokeAction('keyboard-shortcuts', undefined, 'toolbar')} />
      <TBtn icon="palette" title={t('设计风格(品牌)')} onClick={() => invokeAction('open-design', undefined, 'toolbar')} />
      <AgentInfoButton />
      <SkinPicker />
      <span className="fw-divider" />
      <TBtn icon="history" title={t('历史版本')} onClick={() => invokeAction('open-history', undefined, 'toolbar')} />
      {/* self-contained: trigger + popover, global export history, zero props */}
      <ExportHistory />

      <TBtn icon="layoutPanel" title={t('切换面板布局')} onClick={() => invokeAction('toggle-layout', undefined, 'toolbar')} />
      <button className="fw-export" type="button" onClick={() => invokeAction('open-export', undefined, 'toolbar')} disabled={exporting} title={t('导出 MP4')}>
        {exporting ? t('导出中…') : t('导出')}
      </button>
    </header>
  );
}
