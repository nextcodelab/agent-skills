import type { Plugin } from 'vite';

// Session only. Never execute text from the editor as a shell command.
export function codexInbox(): Plugin {
  return { name: 'local-codex-inbox', configureServer(server) {
    const entries = new Map<string, {projectId:string, message:string, context:unknown, reply:string}>();
    server.middlewares.use('/api/codex-inbox', async (req,res) => {
      const host = req.headers.host ?? '';
      const origin = req.headers.origin;
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Content-Type','application/json');
      const finish = (status:number, value:unknown) => { res.statusCode=status; res.end(JSON.stringify(value)); };
      if (!/^(127\.0\.0\.1|localhost):5199$/.test(host) ||
          !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
          (origin && origin !== 'http://'+host) || req.headers['x-editor-local'] !== '1' ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return finish(403,{});
      if(req.method==='GET'){
        const project = new URL(req.url ?? '/', 'http://'+host).searchParams.get('project');
        return finish(200, Array.from(entries,([id,e])=>({id,...e})).filter(e=>project ? e.projectId===project : !e.reply));
      }
      if(req.method!=='POST') return finish(405,{});
      try {
        let raw='';
        req.setEncoding('utf8');
        for await(const chunk of req){ raw+=chunk; if(raw.length>65536) return finish(413,{}); }
        const {id,projectId,message,context,reply}=JSON.parse(raw);
        if(typeof id!=='string'||id.length>64) return finish(400,{});
        const prior=entries.get(id);
        if(reply && typeof reply==='string' && prior && !origin && !req.headers['sec-fetch-site']){
          prior.reply=reply;
          return finish(200,{id});
        }
        if(prior || typeof projectId!=='string'||typeof message!=='string'||!message.trim()) return finish(400,{});
        if(entries.size>=200){
          const old=Array.from(entries).find(([,e])=>e.reply);
          if(!old) return finish(409,{});
          entries.delete(old[0]);
        }
        entries.set(id,{projectId,message,context,reply:''});
        finish(201,{id});
      } catch {finish(400,{});}
    });
  }};
}
