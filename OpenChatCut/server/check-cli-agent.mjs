import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  optimizeDeps: {noDiscovery:true},
  server: { middlewareMode:true, hmr:false, watch:null },
  appType:'custom',
  plugins:[{name:'shader',transform(code,id){
    if(id.endsWith('.frag')) return 'export default '+JSON.stringify(code);
  }}],
});
try {
  await server.ssrLoadModule('/src/agent/cliAgent.check.ts');
} finally {
  await server.close();
}
