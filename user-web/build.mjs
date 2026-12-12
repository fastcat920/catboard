import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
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

const themeDir=new URL('../public/theme/fastcat-web/',import.meta.url);
const assets=new URL('assets/',themeDir);
await mkdir(assets,{recursive:true});

// Hash the emitted bytes, including versioned imports, so changes propagate
// up to the entry without invalidating unrelated modules.
const versions=new Map(),building=new Set();
function emit(name){
  if(versions.has(name))return versions.get(name);
  if(building.has(name))throw Error('Circular asset reference: '+[...building,name].join(' -> '));
  building.add(name);
  let data=readFileSync(new URL(name,src));
  if(name.endsWith('.js')){
    data=data.toString().replace(
      /(\b(?:from\s*|import\s*(?:\(\s*)?)['"]\.\/)([\w.-]+\.js)(?=['"])/g,
      (_,prefix,file)=>prefix+emit(file));
  }else if(name.endsWith('.css')){
    data=data.toString().replace(/(url\(\s*['"]?(?:\.\/)?)([\w.-]+\.[a-z0-9]+)(?=['"]?\s*\))/gi,
      (_,prefix,file)=>prefix+emit(file));
  }
  const version=createHash('sha256').update(data).digest('hex').slice(0,16);
  for(const dir of [dist,assets])writeFileSync(new URL(name,dir),data);
  versions.set(name,name+'?v='+version);
  building.delete(name);
  return versions.get(name);
}
for(const file of readdirSync(src,{withFileTypes:true})){
  if(file.isFile()&&!['index.html','MaterialIcons-Regular.otf'].includes(file.name))emit(file.name);
}
const template=await readFile(new URL('index.html',src),'utf8');
function entry(base){
  return template.replace(/((?:href|src)=")([\w.-]+\.[a-z0-9]+)"/gi,
    (_,prefix,file)=>prefix+base+emit(file)+'"');
}
await writeFile(new URL('index.html',dist),entry(''));
await writeFile(new URL('dashboard.blade.php',themeDir),entry('/theme/fastcat-web/assets/'));
