export type StabilizeStrength='light'|'medium'|'strong';
export async function stabilizeVideoOnSrc(src:string,strength:StabilizeStrength='medium'):Promise<string>{
  if(!src.startsWith('/media/uploads/'))throw Error('Upload the source video to the media pool before stabilizing.');
  const response=await fetch('/api/stabilize-video',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({src,strength})});
  const result=await response.json() as {path?:string;error?:string};
  if(!response.ok||!result.path)throw Error(result.error??'Video stabilization failed');
  return result.path;
}
