import http from 'node:http';
import {readFile} from 'node:fs/promises';
const liveApi=process.env.FASTCAT_PREVIEW_API?new URL(process.env.FASTCAT_PREVIEW_API):null;
if(liveApi && (liveApi.protocol!=='https:' || liveApi.pathname.replace(/\/$/,'')!=='/api/v1' || liveApi.username || liveApi.password || liveApi.search || liveApi.hash)){
 throw Error('FASTCAT_PREVIEW_API 需要 HTTPS /api/v1 地址');
}
const port=liveApi?48169:48168;
const localOrigin='http://127.0.0.1:'+port;

async function forwardApi(req,res,url){
 if(!/^\/api\/v1\/(guest|passport|user)\//.test(url.pathname) ||
    !['GET','POST','DELETE'].includes(req.method) ||
    (req.headers.origin && req.headers.origin!==localOrigin)){
   res.writeHead(403).end();return;
 }
 const headers={accept:'application/json','x-locale':req.headers['x-locale']||'zh-CN'};
 if(req.headers.authorization)headers.authorization=req.headers.authorization;
 let body;
 if(req.method==='POST'){
   if(!req.headers['content-type']?.startsWith('application/json')){res.writeHead(415).end();return}
   const chunks=[];let length=0;
   for await(const chunk of req){length+=chunk.length;if(length>1048576){res.writeHead(413).end();return}chunks.push(chunk)}
   body=Buffer.concat(chunks);headers['content-type']='application/json';
 }
 try{
   const upstream=await fetch(new URL(url.pathname+url.search,liveApi.origin),{
     method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(30000)
   });
   if(!upstream.headers.get('content-type')?.includes('json')){
     res.writeHead(upstream.ok?502:upstream.status,{'Content-Type':'application/json'}).end(JSON.stringify({message:'后端未返回 JSON，请检查接口是否已部署'}));return;
   }
   res.writeHead(upstream.status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(Buffer.from(await upstream.arrayBuffer()));
 }catch{
   if(!res.headersSent)res.writeHead(502,{'Content-Type':'application/json'});
   res.end(JSON.stringify({message:'无法连接后端 API，请检查网络或证书'}));
 }
}
const plan={id:2,name:'白银套餐',transfer_enable:100,month_price:3000,quarter_price:8100,year_price:25200};
const user={email:'demo@example.com',plan_id:2,balance:1200};
const sub={...user,plan,expired_at:1801670400,reset_day:27,transfer_enable:100*2**30,u:8*2**30,d:60*2**30};
const orders=[],tickets=[{id:1,subject:'在哪里查看下次流量重置？',status:0,reply_status:1,level:1,created_at:Math.floor(Date.now()/1000),message:[{message:'在哪里查看下次流量重置？',is_me:true},{message:'在用户中心的流量使用卡片中可以查看。',is_me:false}]}];
const data={'user/notice/fetch':[{title:'FastCat 客户端更新',content:'请在商店查看套餐，在我的页面管理设备和订单。'}],'user/invite/users':[{email:'de***@example.com',status:'effective'}],'user/invite/ledger':[],'user/stat/getTrafficLog':[],'user/coupon/wallet':[],'user/knowledge/fetch':{},'user/info':user,'user/getSubscribe':sub,'user/plan/fetch':[plan],'user/comm/config':{features:{device_gateway:true}},'user/order/fetch':orders,'user/balance/records':[{description:'佣金划转',amount:1200}],'user/panel/devices':[{id:'sample',device_name:'iPhone'}],'user/invite/fetch':{codes:[{code:'FASTCAT'}],stat:[4,1800,0,22]},'user/invite/program':{program:{level:{name:'中级会员'},effective_invites:4,next_level:{name:'高级会员'}}}};
data['guest/comm/config']={app_name:'FastCat',is_email_verify:1,is_invite_force:0,tos_url:'/#/article/13'};
const themeSchema=JSON.parse(await readFile(new URL('../public/theme/fastcat-web/config.json',import.meta.url),'utf8'));
data['guest/comm/config'].web_theme=Object.fromEntries(themeSchema.configs.map(field=>[field.field_name,field.default_value]));
data['user/comm/support']={customer_service_enabled:0};
Object.assign(data['user/comm/config'],{deposit_bounus:['50:5','100:12'],withdraw_methods:['Alipay','PayPal'],min_withdraw_amount:1000});
data['user/invite/fetch'].stat[4]=1500;
Object.assign(data['user/invite/program'].program.next_level,{required_invites:5,required_revenue:0,reward:{reward_type:'commission_balance',reward_value:1000}});
data['user/giftcard/redemptions']=[];
data['user/coupon/wallet']=[{id:1,status:'available',source:'demo',starts_at:1780000000,expires_at:1890000000,template:{name:'演示优惠券',discount_type:'fixed',discount_value:500}}];
data['user/knowledge/fetch']={'安装指南':[{id:13,title:'iOS'},{id:2,title:'Android'}]};
data['user/stat/getTrafficLog']=[{record_at:Math.floor(Date.now()/1000),u:2**30,d:3*2**30}];
const guides={13:'iOS',2:'Android',5:'macOS',3:'Windows'};
data['user/comm/downloads']=[13,2,5,3].map(id=>({name:guides[id],url:'/#/docs/'+id,version:id===13?'2.2.0':'3.5.9'}));
const demoDevices=[
 {id:'sample',device_name:'iPhone',platform:'iOS',app_version:'3.6.1',status:'active',is_online:true,last_seen_at:new Date().toISOString()},
 {id:'desktop',device_name:'Windows PC',platform:'Windows',app_version:'3.6.1',status:'active',is_online:false,last_seen_at:new Date(Date.now()-86400000).toISOString()}
];
function quote({period,disable_auto_coupon}){
 const price=plan[period];
 if(!['month_price','quarter_price','year_price'].includes(period))throw Error('请选择计费周期');
 const discount=disable_auto_coupon?0:500;
 return {original_amount:price,available_coupons:[{id:1,template:{name:'演示优惠券'},calculated_discount:500}],coupon_discount:discount,balance_amount:Math.min(user.balance,price-discount),payable_amount:Math.max(0,price-discount-user.balance)};
}
async function handle(req,res){
 if(liveApi && req.headers.host!==new URL(localOrigin).host){res.writeHead(403).end();return}
 const url=new URL(req.url,localOrigin);
 if(liveApi && url.pathname.startsWith('/api/v1/'))return forwardApi(req,res,url);
 if(!url.pathname.startsWith('/api/v1/')){
   const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
   if(!['index.html','app.css','app.js','api.js','theme.js','locale.js','qrcode.js','markdown-it.js','rich-text.js','logo.png','icons.js','MaterialIcons-Regular.otf','FastCatIcons.woff2'].includes(name)){res.writeHead(404).end();return}
   let file=await readFile(new URL('./dist/'+name,import.meta.url));
   if(liveApi && name==='index.html')file=file.toString().replace('<head>', '<head><meta name="content-origin" content="'+liveApi.origin+'">');
   if(!liveApi && name==='index.html')file=file.toString().replace('<head>','<head><script>if(!sessionStorage.getItem("fc.demo.started")){sessionStorage.setItem("fc.web.auth","sample");sessionStorage.setItem("fc.demo.started","1")}</script>');
   res.setHeader('Content-Type',({'html':'text/html;charset=utf-8','js':'text/javascript','css':'text/css','png':'image/png','otf':'font/otf','woff2':'font/woff2'})[name.split('.').pop()]);res.end(file);return;
 }
 const route=url.pathname.slice(8);let body='';
 for await(const chunk of req){body+=chunk;if(body.length>16000)throw Error('输入过长')}
 const form=JSON.parse(body||'{}');
 let result=data[route];
 if(route==='user/plan/fetch'&&url.searchParams.has('id'))result=plan;
 if(route==='user/knowledge/fetch' && guides[url.searchParams.get('id')])result={title:guides[url.searchParams.get('id')]+' 安装指南',body:'<h3>安装步骤</h3><ol><li>选择对应平台。</li><li>打开下载链接并安装客户端。</li></ol>'};
 if(route==='user/panel/devices/overview')result={devices:demoDevices,active_count:demoDevices.filter(d=>d.status==='active').length,device_limit:4,limit_known:true};
 if(route==='user/panel/devices')result=demoDevices.filter(d=>d.status==='active');
 if(req.method==='DELETE' && route.startsWith('user/panel/devices/')){
   const device=demoDevices.find(d=>d.id===route.split('/').pop());
   if(!device)throw Error('找不到设备');
   Object.assign(device,{status:'revoked',is_online:false,revoked_at:new Date().toISOString()});result=true;
 }
 if(route==='user/order/preview') result=quote(form);
 if(route==='user/order/save'){const q=form.period==='deposit'?{payable_amount:form.deposit_amount}:quote(form);result='DEMO-'+(orders.length+1);orders.unshift({trade_no:result,period:form.period,plan,status:0,total_amount:q.payable_amount,balance_amount:q.balance_amount,coupon_discount_amount:q.coupon_discount,discount_amount:q.coupon_discount,bounus:form.period==='deposit'&&form.deposit_amount>=10000?1200:form.period==='deposit'&&form.deposit_amount>=5000?500:0})}
 if(route==='user/order/detail')result=orders.find(o=>o.trade_no===url.searchParams.get('trade_no'));
 if(route==='user/order/getPaymentMethod')result=[{id:1,name:'演示扫码通道'}];
 if(route==='user/order/checkout'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({type:0,data:'FastCat local preview only'}));return}
 if(route==='user/order/cancel'){const o=orders.find(o=>o.trade_no===form.trade_no);if(o)o.status=2;result=true}
 if(route==='user/ticket/fetch')result=url.searchParams.has('id')?tickets.find(t=>t.id===Number(url.searchParams.get('id'))):tickets;
 if(route==='user/ticket/save'){tickets.unshift({id:tickets.length+1,subject:form.subject,status:0,reply_status:0,level:form.level,created_at:Math.floor(Date.now()/1000),message:[{message:form.message,is_me:true}]});result=true}
 if(route==='user/ticket/reply'||route==='user/ticket/close'){const ticket=tickets.find(t=>t.id===Number(form.id));if(!ticket||ticket.status!==0)throw Error('工单已关闭或不存在');if(route.endsWith('close'))ticket.status=1;else {ticket.reply_status=0;ticket.message.push({message:form.message,is_me:true,created_at:Math.floor(Date.now()/1000)})}result=true}
 if(route==='user/invite/save'){const codes=data['user/invite/fetch'].codes;codes.push({code:'DEMO'+(codes.length+1)});result=true}
 if(route==='user/transfer'||route==='user/ticket/withdraw'){
   const withdraw=route.endsWith('withdraw'),amount=Number(withdraw?form.withdraw_amount:form.transfer_amount),stat=data['user/invite/fetch'].stat;
   if(!Number.isInteger(amount)||amount<=0||amount>stat[4]||withdraw&&amount<data['user/comm/config'].min_withdraw_amount)throw Error('金额超出可用范围');
   stat[4]-=amount;
   data['user/invite/ledger'].unshift({description:withdraw?'提现':'划转到余额',amount:-amount,created_at:Math.floor(Date.now()/1000)});
   if(withdraw)tickets.unshift({id:tickets.length+1,subject:'提现申请',level:2,status:0,reply_status:0,message:[{is_me:true,message:form.withdraw_method+' · ¥'+(amount/100).toFixed(2)}]});
   else{user.balance+=amount;data['user/balance/records'].unshift({description:'佣金划转',amount,created_at:Math.floor(Date.now()/1000)})}
   result=true;
 }
 if(route==='user/update'){Object.assign(user,form);result=true}
 if(route==='user/changePassword'||route==='passport/auth/forget'||route==='passport/comm/sendEmailVerify')result=true;
 if(route==='passport/auth/register')result={auth_data:'sample'};
 if(route==='user/redeemgiftcard'){
   if(form.giftcard!=='DEMO')throw Error('预览兑换码为 DEMO');
   if(data['user/giftcard/redemptions'].length)throw Error('兑换码已使用');
   data['user/giftcard/redemptions'].unshift({giftcard_name:'Demo',type:1,value:500,redeemed_at:Math.floor(Date.now()/1000)});
   user.balance+=500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({data:true,type:1,value:500}));return
 }
 if(route==='passport/auth/login')result={auth_data:'sample'};
 if(result===undefined)throw Error('此操作需在连接后端的测试环境验证');
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify({data:result}));
}
http.createServer((req,res)=>handle(req,res).catch(e=>{res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({message:e.message}))})).listen(port,'127.0.0.1',()=>console.log('FastCat '+(liveApi?'live API':'demo')+' preview '+localOrigin));
