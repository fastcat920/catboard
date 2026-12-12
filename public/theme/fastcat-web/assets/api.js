const pending=new Map(),cache=new Map();
const ttl=new Map([
  ['guest/comm/config',60000],['user/comm/config',60000],['user/comm/support',60000],
  ['user/comm/downloads',60000],['user/notice/fetch',30000],['user/info',5000],['user/getSubscribe',5000]
]);
let scope='',epoch=0;
export function invalidate(){
  epoch++;pending.clear();cache.clear();
}
export function clearSession(){
  invalidate();
  for(const k of Object.keys(sessionStorage))if(k.startsWith('fc.ticket.draft.'))sessionStorage.removeItem(k);
  document.querySelector('#support-dialog')?.close();
  sessionStorage.removeItem('fc.web.auth');
}
export async function request(path,{method='GET',body,query,fresh=false}={}){
  const token=sessionStorage.getItem('fc.web.auth')||'';
  const language=localStorage.getItem('fc.web.locale')||'zh-CN';
  const context=JSON.stringify([token,language]);
  if(context!==scope){invalidate();scope=context}
  const read=method==='GET'&&path!=='user/invite/save';
  const key=JSON.stringify([path,query||null]);
  const entry=cache.get(key);
  if(read&&!fresh&&entry?.until>Date.now())return entry.value;
  if(read&&pending.has(key))return pending.get(key);
  const version=epoch;
  const work=fetchData(path,{method,body,query,token,language});
  if(read)pending.set(key,work);
  try{
    const result=await work;
    if(!read&&scope===context)invalidate();
    if(read&&epoch===version&&ttl.has(path)&&!query)cache.set(key,{value:result,until:Date.now()+ttl.get(path)});
    return result;
  }finally{if(pending.get(key)===work)pending.delete(key)}
}
async function fetchData(path,{method,body,query,token,language}){
  const url=new URL('/api/v1/'+path,location.origin);
  if(query) url.search=new URLSearchParams(query);
  const headers={Accept:'application/json','X-Locale':language};
  if(token&&path!=='guest/comm/config') headers.Authorization=token;
  if(body) headers['Content-Type']='application/json';
  const response=await fetch(url,{method,headers,signal:path==='guest/comm/config'?AbortSignal.timeout(5000):undefined,body:body&&JSON.stringify(body)});
  const result=await response.json().catch(()=>({}));
  if(token===(sessionStorage.getItem('fc.web.auth')||'')&&(response.status===401||response.status===403&&result.message==='Unauthenticated.')){
    clearSession();location.hash='/login';
  }
  if(!response.ok) throw Object.assign(Error(result.message||'请求失败，请重试'),{status:response.status});
  return result;
}
export async function get(path,query,fresh=false){return (await request(path,{query,fresh})).data}
export async function post(path,body){return (await request(path,{method:'POST',body})).data}
