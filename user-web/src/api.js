const pending=new Map(),cache=new Map();
const ttl=new Map([
  ['guest/comm/config',60000],['user/comm/config',60000],
  ['user/comm/downloads',60000],['user/notice/fetch',30000],['user/info',5000],['user/getSubscribe',5000]
]);
let scope='',epoch=0;
export function invalidate(){
  epoch++;pending.clear();cache.clear();
}
export function clearSession(){
  invalidate();
  for(const k of Object.keys(sessionStorage))if(k.startsWith('fc.ticket.draft.'))sessionStorage.removeItem(k);
  sessionStorage.removeItem('fc.web.auth');
  sessionStorage.removeItem('fc.chat.scope');
  window.dispatchEvent(new Event('fc:session'));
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
// The user middleware returns localized 403s for expired credentials.
const expiredMessages=new Set([
  'Unauthenticated.',
  '未登录或登录已过期，请重新登录',
  'You are not signed in or your session has expired',
  'You are not signed in or your session has expired. Please sign in again.'
]);
let expired=false;
export function takeExpiryNotice(){
  const value=expired;
  expired=false;
  return value;
}
async function fetchData(path,{method,body,query,token,language}){
  const url=new URL('/api/v1/'+path,location.origin);
  if(query) url.search=new URLSearchParams(query);
  const headers={Accept:'application/json','X-Locale':language};
  if(token&&path!=='guest/comm/config') headers.Authorization=token;
  const multipart=body instanceof FormData;
  if(body&&!multipart) headers['Content-Type']='application/json';
  const response=await fetch(url,{method,headers,signal:path==='guest/comm/config'?AbortSignal.timeout(5000):undefined,body:multipart?body:body&&JSON.stringify(body)});
  const result=await response.json().catch(()=>({}));
  const authFailure=response.status===401||(response.status===403&&expiredMessages.has(result.message));
  if(token&&path.startsWith('user/')&&authFailure){
    // Only the first failure for the current login may redirect.
    if(token===sessionStorage.getItem('fc.web.auth')){
      clearSession();
      expired=true;
      location.replace('#/login');
    }
    throw Object.assign(Error(result.message||'Unauthenticated.'),{status:response.status,sessionExpired:true});
  }
  if(!response.ok) throw Object.assign(Error(result.message||'请求失败，请重试'),{status:response.status});
  return result;
}
export async function get(path,query,fresh=false){return (await request(path,{query,fresh})).data}
export async function post(path,body){return (await request(path,{method:'POST',body})).data}
