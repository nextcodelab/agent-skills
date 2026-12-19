import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir, readFile, readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import unzipper from 'unzipper';

const run = promisify(execFile);
export async function readDocument(file) {
  if ((await stat(file)).size > 32*1024*1024) throw Error('Over 32 MB');
  if (/\.pdf$/i.test(file)) {
    const gitTool = 'C:\\Program Files\\Git\\mingw64\\bin\\pdftotext.exe';
    const tool = process.platform === 'win32' && await stat(gitTool).catch(()=>null) ? gitTool : 'pdftotext';
    const options={windowsHide:true,timeout:20000,maxBuffer:1024*1024};
    try {
      return (await run(tool,['-enc','UTF-8','-nopgbrk',file,'-'],options)).stdout;
    } catch {
      const script = 'import sys,pypdf; pdf=pypdf.PdfReader(sys.argv[1]); [print(page.extract_text()) for page in pdf.pages]';
      return (await run(process.platform==='win32'?'python':'python3',
        ['-P','-X','utf8','-c',script,file],options)).stdout;
    }
  }
  if (/\.docx$/i.test(file)) {
    const zip = await unzipper.Open.file(file);
    const part = zip.files.find(f=>f.path==='word/document.xml');
    if (!part || part.uncompressedSize > 8*1024*1024) throw Error('Invalid or oversized DOCX');
    const chunks = [];
    let size = 0;
    for await (const chunk of part.stream()) {
      if ((size+=chunk.length)>8*1024*1024) throw Error('Oversized DOCX');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  return readFile(file,'utf8');
}

export function registerSkillPicker({ipcMain,dialog,BrowserWindow},origin,folder) {
  ipcMain.handle('openchatcut:skill-documents',async(event,mode)=>{
    const parent = BrowserWindow.fromWebContents(event.sender);
    if (!parent || event.senderFrame !== event.sender.mainFrame || new URL(event.senderFrame.url).origin!==origin) throw Error('Invalid window');
    await mkdir(folder,{recursive:true});
    const directory = mode==='folder';
    const result = await dialog.showOpenDialog(parent,{
      title:directory?'Choose a skill folder':'Import skill documents',
      defaultPath:folder,properties:directory?['openDirectory']:['openFile','multiSelections'],
      filters:directory?[]:[{name:'Editing instructions',extensions:['docx','pdf','txt','md']}]
    });
    if(result.canceled) return null;
    const docs=[];
    let total=0;
    async function scan(file,name,depth){
      if(depth>16 || docs.length>=500 || total>32*1024*1024) throw Error('Choose a smaller folder (500 documents, 32 MB extracted).');
      const info=await stat(file);
      if(info.isDirectory()){
        for(const entry of await readdir(file,{withFileTypes:true})){
          if(entry.isSymbolicLink()||/^(?:\.|~\$)/.test(entry.name)) continue;
          if(entry.isDirectory() || (entry.isFile() && /\.(docx|pdf|txt|md)$/i.test(entry.name)))
            await scan(path.join(file,entry.name),name+'/'+entry.name,depth+1);
        }
      }else if(/\.(docx|pdf|txt|md)$/i.test(name)){
        try{
          const text=await readDocument(file);
          total+=text.length;
          if(total>32*1024*1024) throw Error();
          docs.push({name,text});
        }catch(error){
          docs.push({name,text:'',error:error.code==='ENOENT'?'Install pdftotext':'Unreadable or too large'});
        }
      }
    }
    for(const file of result.filePaths) await scan(file,path.basename(file),0);
    return docs;
  });
}
