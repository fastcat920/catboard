import {cp,mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {icons} from './src/icons.js';

const src=new URL('./src/',import.meta.url),dist=new URL('./dist/',import.meta.url);
const original=new URL('MaterialIcons-Regular.otf',src);
const subset=new URL('FastCatIcons.woff2',src);
const signatureFile=new URL('./icon-font.sha256',import.meta.url);
const points=[...new Set(Object.values(icons))].sort((a,b)=>a-b).map(n=>'U+'+n.toString(16)).join(',');
const signature=createHash('sha256').update(await readFile(original)).update(points).digest('hex');
const recorded=await readFile(signatureFile,'utf8').catch(()=>'');
if(recorded.trim()!==signature || !await access(subset).then(()=>true,()=>false)){
  execFileSync('pyftsubset',[fileURLToPath(original),'--unicodes='+points,'--flavor=woff2','--output-file='+fileURLToPath(subset)],{stdio:'inherit'});
  await writeFile(signatureFile,signature+'\n');
}
await mkdir(dist,{recursive:true});
await cp(src,dist,{recursive:true,filter:path=>!path.endsWith('MaterialIcons-Regular.otf')});

// Laravel serves the entry at the panel root; keep hash navigation on that URL.
const themeDir=new URL('../public/theme/fastcat-web/',import.meta.url);
const assets=new URL('assets/',themeDir);
await mkdir(assets,{recursive:true});
await cp(dist,assets,{recursive:true,filter:path=>!path.endsWith('/index.html')&&!path.endsWith('MaterialIcons-Regular.otf')});
const entry=(await readFile(new URL('index.html',src),'utf8')).replace(
  /(href|src)="(logo\.png|app\.css|app\.js)"/g,'$1="/theme/fastcat-web/assets/$2"');
await writeFile(new URL('dashboard.blade.php',themeDir),entry);
