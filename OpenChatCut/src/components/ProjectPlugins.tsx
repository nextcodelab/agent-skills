import {useT} from '../i18n/locale';
import {useLocalTools} from './settings/localTools';
import {useEffect, useState} from 'react';
import {theme} from '../theme';
import {SETTINGS_CATEGORIES, vendorConfigured, type KeyStatusResponse} from './settings/settingsSchema';

const labels: Record<string, string> = {
  transcription: 'Transcription', voice: 'Voice & Narration', animation: 'Animation', editing: 'Media Tools',
  llm: 'Agent Models', image: 'Image Generation', video: 'Video Generation', music: 'Music Generation',
  stock: 'Stock Media', storage: 'Storage', sandbox: 'Sandbox', web: 'Web Tools',
};
const groups = SETTINGS_CATEGORIES.flatMap(category => category.groups);
const groupKeys = [...new Set([...['transcription', 'voice', 'animation', 'editing'], ...groups.map(group => group.key)])];

export function ProjectPlugins({onConfigure, refresh}: {onConfigure: (group: string, vendor: string) => void; refresh: number}) {
  const t = useT();
  const [status, setStatus] = useState<KeyStatusResponse | null>(null);
  const tools = useLocalTools();
  const [notice, setNotice] = useState('');
  const [section, setSection] = useState('transcription');

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    fetch('/api/keys', {signal})
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then(setStatus).catch(() => {});
    return () => controller.abort();
  }, [refresh]);

  const group = groups.find(entry => entry.key === section);
  const providers = group?.vendors.filter(vendor => vendor.fields.some(field => field.kind === 'secret')) ?? [];
  return <section id="project-plugins" aria-label="Plugins" className="project-plugins">
    <div className="project-plugin-tabs" role="group" aria-label="Plugin categories">
      {groupKeys.map(key => <button key={key} type="button" aria-pressed={key === section}
        onClick={() => { setSection(key); setNotice(''); }}>{labels[key] ?? groups.find(entry => entry.key === key)?.title ?? key}</button>)}
    </div>
    <div className="project-plugin-rows">
      {(tools ?? []).filter(tool => tool.group === section).map(tool => (
        <div className="project-plugin-row" key={tool.folder}>
          <span><strong>{tool.name}</strong><code title={tool.path}>{tool.path}</code></span>
          <small>Local folder found</small>
          <button type="button" onClick={() => void navigator.clipboard.writeText(tool.path)
            .then(() => setNotice('Path copied.'), () => setNotice(tool.path))}>Copy path</button>
        </div>
      ))}
      {providers.map(vendor => {
        const configured = vendorConfigured(status, vendor);
        return <div className="project-plugin-row" key={vendor.key}>
          <span><strong>{t(vendor.title)}</strong><small>Online provider</small></span>
          <small>{!status ? 'Status unavailable' : configured ? 'Key saved' : 'Key required'}</small>
          <button type="button" onClick={() => onConfigure(section, vendor.key)}>{configured ? 'Configure' : 'Add key'}</button>
        </div>;
      })}
    </div>
    {section === 'transcription' && <small style={{color: theme.textDim}}>The Transcript tab uses local Whisper.</small>}
    {notice && <div role="status" style={{color: theme.textDim}}>{notice}</div>}
  </section>;
}
