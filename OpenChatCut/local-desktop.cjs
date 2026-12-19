const {app,BrowserWindow,session,dialog,ipcMain,shell}=require('electron');
const path=require('node:path');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const root=__dirname;
require('./desktop/local-commands.cjs').registerLocalCommands({ipcMain},'http://127.0.0.1:5199');
const profile=path.join(root,'.portable-profile');
fs.mkdirSync(profile,{recursive:true});
app.setPath('userData',profile);
app.setAppUserModelId('OpenChatCut.Local');
const origin='http://127.0.0.1:5199';
let child,win;
import('./desktop/skill-documents.mjs').then(({registerSkillPicker}) =>
  registerSkillPicker({ipcMain,dialog,BrowserWindow},origin,path.resolve(root,'../media-tools-skills/assets/skills')));
ipcMain.handle('openchatcut:open-folder', async (event, directory) => {
  if (!event.senderFrame || new URL(event.senderFrame.url).origin !== origin ||
    typeof directory !== 'string' || !path.isAbsolute(directory) || directory.startsWith('\\')) return 'Folder unavailable';
  const info = await fs.promises.stat(directory).catch(() => null);
  return info?.isDirectory() ? shell.openPath(directory) : 'Folder unavailable';
});
ipcMain.handle('openchatcut:restart', (event,projectId) => {
  if (!event.senderFrame || new URL(event.senderFrame.url).origin !== origin) return;
  const args=[path.join(root,'local-desktop.cjs')];
  if(projectId!==undefined){
    if(typeof projectId!=='string'||!/^[a-f0-9-]{36}$/i.test(projectId)||new URL(event.senderFrame.url).hash!=='#/editor/'+projectId) throw Error('Wrong project');
    args.push(projectId);
  }
  app.relaunch({args});
  app.quit();
});
ipcMain.handle('openchatcut:select-directory', async (event, requestedPath) => {
  const parent = BrowserWindow.fromWebContents(event.sender);
  if (!parent || !event.senderFrame || new URL(event.senderFrame.url).origin !== origin) return null;
  const defaultPath = typeof requestedPath === 'string' && path.isAbsolute(requestedPath)
    ? requestedPath : app.getPath('videos');
  const chosen = await dialog.showOpenDialog(parent, {
    title: 'Choose an OpenChatCut output folder', defaultPath,
    properties: ['openDirectory', 'createDirectory'],
  });
  return chosen.canceled ? null : chosen.filePaths[0] ?? null;
});
ipcMain.handle('openchatcut:capture-preview-frame', async (event, requested) => {
  const owner=BrowserWindow.fromWebContents(event.sender);
  if(!owner||!requested||typeof requested!=='object')throw Error('Preview capture is unavailable');
  const {width:contentWidth,height:contentHeight}=owner.getContentBounds();
  const x=Math.floor(Number(requested.x)),y=Math.floor(Number(requested.y));
  const width=Math.floor(Number(requested.width)),height=Math.floor(Number(requested.height));
  if(![x,y,width,height].every(Number.isFinite)||x<0||y<0||width<32||height<32||width>2560||height>1440||x+width>contentWidth||y+height>contentHeight)throw Error('Preview capture bounds are invalid');
  const image=await owner.webContents.capturePage({x,y,width,height});
  const resized=image.resize({width:Math.min(960,image.getSize().width)});
  return {base64:resized.toJPEG(76).toString('base64'),mimeType:'image/jpeg',width:resized.getSize().width,height:resized.getSize().height};
});
async function ready(){
  try{
    const res=await fetch(origin+'/api/codex-inbox',{headers:{'x-editor-local':'1'},signal:AbortSignal.timeout(1500)});
    return res.ok && Array.isArray(await res.json());
  }catch{return false;}
}
async function launch(){
  if(!await ready()){
    const node=path.resolve(root,'../media-tools-skills/tools/hyperframes/runtime/node-v26.8.1-win-x64/node.exe');
    if(!fs.existsSync(node)) throw Error('Keep media-tools-skills beside OpenChatCut.');
    child=spawn(node,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--strictPort'],{cwd:root,windowsHide:true,stdio:'ignore'});
    for(let n=0;n<90 && !await ready();n++){
      if(child.exitCode!==null)throw Error('Local server failed. Check port 5199.');
      await new Promise(r=>setTimeout(r,1000));
    }
    if(!await ready())throw Error('Local editor startup timed out.');
  }
  session.defaultSession.webRequest.onBeforeRequest((details,cb)=>{
    const u=new URL(details.url);
    cb({cancel:!(u.origin===origin || u.origin==='ws://127.0.0.1:5199' || ['blob:','data:','about:'].includes(u.protocol))});
  });
  win=new BrowserWindow({icon:path.join(root,'public','openchatcut.ico'),title:'OpenChatCut',show:false,backgroundColor:'#181818',autoHideMenuBar:true,webPreferences:{preload:path.join(root,'desktop-dist','preload.cjs'),backgroundThrottling:false,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(e,url)=>{if(new URL(url).origin!==origin)e.preventDefault()});
  if(process.platform==='win32'){
    const {shell}=require('electron');
    const appId='OpenChatCut.Local';
    const icon=path.join(root,'public','openchatcut.ico');
    const args='"'+path.join(root,'local-desktop.cjs')+'"';
    win.setAppDetails({appId,appIconPath:icon,appIconIndex:0,relaunchCommand:'"'+process.execPath+'" '+args,relaunchDisplayName:'OpenChatCut'});
    win.setIcon(icon);
    if(process.argv.includes('--refresh-shortcuts')){
      for(const link of [path.join(app.getPath('desktop'),'OpenChatCut.lnk'),path.join(app.getPath('appData'),'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar/Electron.lnk')]){
        if(!fs.existsSync(link))continue;
        const old=shell.readShortcutLink(link);
        if(old.target.toLowerCase()!==process.execPath.toLowerCase())continue;
        shell.writeShortcutLink(link,'update',{target:process.execPath,cwd:root,args,icon,iconIndex:0,appUserModelId:appId,description:'OpenChatCut'});
      }
    }
  }
  win.maximize();
  win.show();
  const id=process.argv.find(arg=>/^[a-f0-9-]{36}$/i.test(arg));
  await win.loadURL(origin+'/'+(id?'#/editor/'+id:''));
}
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{win?.restore();win?.focus()});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',()=>child?.kill());
  app.whenReady().then(launch).catch(err=>{dialog.showErrorBox('OpenChatCut',err.message);app.quit()});
}
