import {theme,siteLogo,siteName} from './theme.js?v=7487f31074acdf12';
import {richText} from './rich-text.js?v=a2d327730867d29e';
import {locale,tr} from './locale.js?v=dea7593cf6e81b41';
document.documentElement.lang=locale;
import {icons} from './icons.js?v=6a70a869a2edd967';
import {get,post,request,clearSession,invalidate,takeExpiryNotice} from './api.js?v=71f53c7fedb724ca';
const screen=document.querySelector('#screen'),heading=document.querySelector('#heading'),nav=document.querySelector('#nav');
const pages={index:'FastCat',dashboard:tr('首页'),shop:tr('商店'),orders:tr('订单记录'),invite:tr('邀请'),account:tr('我的'),profile:tr('账户信息'),about:tr('关于'),traffic:tr('流量明细'),docs:tr('文档中心'),article:tr('文档详情'),gift:tr('礼品卡兑换'),coupons:tr('我的优惠券'),transfer:tr('划转到余额'),withdraw:tr('申请提现'),wallet:tr('钱包余额'),tickets:tr('工单'),ticket:tr('工单详情'),newticket:tr('新建工单'),devices:tr('设备管理'),plan:tr('确认订单'),order:tr('订单详情'),login:tr('账号登录'),register:tr('注册账号'),forget:tr('重置密码')};
const roots=['dashboard','shop','invite','account'];
const periods={month_price:tr('月付'),quarter_price:tr('季度'),half_year_price:tr('半年'),year_price:tr('年付'),two_year_price:tr('两年'),three_year_price:tr('三年'),onetime_price:tr('一次性')};
const money=c=>'¥'+(Number(c||0)/100).toFixed(2);
const gb=b=>Number((Math.max(0,b)/2**30).toFixed(2))+' GB';
const date=t=>t?new Date(t*1000).toLocaleDateString(locale):tr('长期有效');
function el(tag,attrs={},...children){
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)){
    if(key.startsWith('on')) node.addEventListener(key.slice(2),value);
    else if(value!=null) node.setAttribute(key,value);
  }
  node.append(...children.flat().filter(x=>x!=null));return node;
}
const box=(cls,...c)=>el('div',{class:cls},...c), h=t=>el('h2',{},t),p=t=>el('p',{},t);
const line=(a,b)=>box('line',el('small',{},a),el('strong',{},b??'—'));
const link=(page,label,cls='btn')=>el('a',{href:'#/'+page,class:cls},label);
const buttons=(...c)=>box('actions',...c),card=(...c)=>box('card',...c);
function action(label,run){
  return el('button',{type:'button',onclick:async e=>{
    const b=e.currentTarget;b.disabled=true;b.setAttribute('aria-busy','true');
    try{await run()}catch(error){if(!error.sessionExpired)modal(tr('操作失败'),error.message)}finally{b.disabled=false;b.removeAttribute('aria-busy')}
  }},label);
}
const go=page=>{location.hash='/'+page};
function form(title,fields,label,run){
  const message=p('');
  return el('form',{onsubmit:async e=>{
    e.preventDefault();const f=e.currentTarget,b=f.querySelector('[type=submit]');b.disabled=true;
    try{await run(Object.fromEntries(new FormData(f)))}catch(error){message.textContent=error.message}finally{b.disabled=false}
  }},h(title),...fields.map(([name,caption,type='text',optional=false])=>el('label',{},caption,el(type==='textarea'?'textarea':'input',{name,type,required:optional?null:'',autocomplete:type==='password'?'off':null}))),el('button',{type:'submit',class:'primary'},label),message);
}
function icon(name){return el('span',{class:'material','aria-hidden':'true'},String.fromCodePoint(icons[name]))}
function rowLink(path,label,glyph,sub){
  return el('a',{class:'menurow',href:'#/'+path},box('tileicon',icon(glyph)),box('rowcopy',el('strong',{},label),sub?p(sub):null),icon('chevron_right'));
}
function plain(value){return String(value||'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').trim()}
function modal(title,content){
  const close=action(tr('关闭'),()=>dialog.close()),dialog=el('dialog',{},h(title),p(content),close);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
}
function summary(s={}){
  const used=Number(s.u||0)+Number(s.d||0),total=Number(s.transfer_enable||0),pct=total?Math.min(100,100*used/total):0;
  const body=card(h(s.plan?.name||tr('暂无套餐')));
  if(!s.plan?.id){
    const buy=link('shop',[icon('shopping_cart_outlined'),tr('购买套餐')],'btn primary');
    body.append(box('actions subscription-actions',buy));
    return body;
  }
  const nearLimit=total>0&&used>=total-Math.floor(total/10);
  body.dataset.traffic=total>0&&used>=total?'exhausted':nearLimit?'high':'normal';
  if(s.expired_at){
    const expiry=new Date(s.expired_at*1000),today=new Date();
    const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
    const pad=n=>String(n).padStart(2,'0');
    const when=expiry.getFullYear()+'/'+pad(expiry.getMonth()+1)+'/'+pad(expiry.getDate())+' '+pad(expiry.getHours())+':'+pad(expiry.getMinutes());
    const days=Math.max(0,day(expiry)-day(today)),expired=expiry<=today;
    const template=expired?tr('已于 {date} 到期'):tr('于 {date} 到期，距离到期还有 {days} 天');
    body.dataset.expiry=expired?'expired':days<7?'soon':'normal';
    body.append(el('p',{class:'subscription-expiry'},template.replace('{date}',when).replace('{days}',days)));
  }
  if(s.reset_day!=null)body.append(p(Number(s.reset_day)===0?tr('今天重置流量'):tr('流量将在 ')+s.reset_day+tr(' 天后重置')));
  const actions=box('actions subscription-actions',link('plan/'+s.plan.id,[icon('refresh'),tr('续费套餐')],'btn primary'));
  body.append(box('usage',el('progress',{value:pct,max:100,'aria-label':tr('已用流量')}),el('small',{},Number(pct.toFixed(1))+'%')),el('p',{class:'traffic-amount'},tr('已用 ')+gb(used)+tr(' / 总计 ')+gb(total)),actions);
  const active=s.expired_at==null||Number(s.expired_at)*1000>Date.now();
  if(!active||!nearLimit)return body;
  if(Number(s.allow_new_period)!==1){
    if(s.plan.reset_price!=null)actions.append(link('plan/'+s.plan.id+'?period=reset_price',[icon('restart_alt'),tr('购买流量重置包')]));
    return body;
  }
  actions.append(action([icon('restart_alt'),tr('开启下一周期')],async()=>{
    const quote=await confirmNewPeriod();
    if(!quote)return;
    await post('user/newPeriod',{operation_id:crypto.randomUUID(),preview_reset_at:quote.reset_at,preview_expires_at:quote.current_expires_at});
    await render();
  }));
  return body;
}
function webUrl(value){
  if(!value?.trim())return null;
  try{const url=new URL(value,location.href);return ['https:','http:'].includes(url.protocol)?url:null}catch{return null}
}
function downloadsCard(clients){
  const items=[];
  for(const client of clients){
    const url=webUrl(client.url);

    const guide=url?.origin===location.origin && url.hash.match(/^#\/docs\/(\d+)$/);
    const label=guide?tr('安装指南'):tr('下载');
    const platform=client.name.toLowerCase();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#client-'+platform);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    const version=String(client.version||'').trim().replace(/^(?!v)(?=.)/i,'v');
    items.push(el(url?'a':'div',{class:'client-download',href:!url?null:guide?'#/article/'+guide[1]:url.href,
      target:guide?null:'_blank',rel:guide?null:'noopener noreferrer','aria-label':client.name+' '+version+' '+label},
      box('client-icon '+platform,svg),el('strong',{},client.name),version?el('small',{},version):null,!url?el('small',{},tr('下载地址待配置')):null));
  }
  return items.length?card(h(tr('下载客户端')),box('download-grid',...items)):null;
}
function noticeBanner(items){
  if(!items.length)return card(h(tr('公告')),p(tr('暂无最新公告')));
  const panel=card(),dots=box('notice-pages');
  let index=0;
  const open=el('button',{class:'notice-slide',type:'button',onclick:()=>modal(items[index].title,plain(items[index].content))});
  function show(i){
    index=i;
    const n=items[i];
    open.replaceChildren(box('notice-heading',icon('campaign_outlined'),el('strong',{},n.title||tr('公告')),
      n.created_at?el('small',{},date(n.created_at)):null),p(plain(n.content)));
    [...dots.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  }
  panel.append(open);
  if(items.length>1){
    items.forEach((n,i)=>dots.append(el('button',{type:'button','aria-label':tr('查看第 ')+(i+1)+tr(' 条公告'),onclick:()=>show(i)})));
    panel.append(dots);
    const timer=setInterval(()=>{
      if(!panel.isConnected){clearInterval(timer);return}
      if(!document.hidden && !document.querySelector('dialog[open]') && !panel.matches(':hover,:focus-within') && !matchMedia('(prefers-reduced-motion: reduce)').matches)show((index+1)%items.length);
    },6500);
  }
  show(0);return panel;
}
function landing(){
  const member=Boolean(sessionStorage.getItem('fc.web.auth'));
  const title=el('h1',{},siteName);
  const description=p('');
  get('guest/comm/config').then(config=>{
    if(config?.app_name)title.textContent=config.app_name;
    description.textContent=config?.app_description?.trim()||'';
  }).catch(()=>{});
  const enter=link(member?'dashboard':'login',member?tr('进入用户中心'):tr('账号登录'),'landing-enter');
  enter.append(el('span',{'aria-hidden':'true'},'→'));
  const artwork=el('div',{class:'landing-art','aria-hidden':'true'},
    el('div',{class:'landing-emblem'},el('img',{src:brandLogo.src,alt:''})));
  return el('section',{class:'landing-hero'},artwork,box('landing-copy',
    title,description,
    box('landing-links',enter,member?null:link('register',tr('注册账号'),'landing-register'))));
}
async function clientDownloads(){
  if(Number(theme.show_download_card)===0)return null;
  try{
    const list=await get('user/comm/downloads');
    if(Array.isArray(list))return downloadsCard(list);
  }catch(e){if(e.status===401||e.status===403)throw e}
  // Older panels expose installation guides through the knowledge endpoint.
  const groups=await get('user/knowledge/fetch');
  const articles=Object.values(groups||{}).flat();
  const platforms=[['iOS',/\bios\b|iphone|ipad|苹果手机/i],['Android',/android|安卓/i],['macOS',/macos|mac os|苹果电脑/i],['Windows',/windows|win10|win11/i],['Linux',/linux/i],['OpenWrt',/openwrt/i]];
  const clients=[];
  for(const [name,match] of platforms){
    const guide=articles.find(a=>match.test(a.title)&&/下载|安装|教程|客户端|使用指南|设置指南|download|install|setup|guide|tutorial/i.test(a.title+' '+a.category));
    if(guide)clients.push({name,url:'/#/docs/'+guide.id});
  }
  return downloadsCard(clients)||card(h(tr('下载客户端')),rowLink('docs',tr('查看安装指南'),'menu_book_outlined'));
}
function home(){
  const sections=[
    ['公告',async()=>noticeBanner(await get('user/notice/fetch'))],
    ['套餐',async()=>summary(await get('user/getSubscribe'))],
    ['下载客户端',clientDownloads]
  ];
  return sections.map(([title,load],index)=>{
    const slot=screen.querySelector('[data-home-slot="'+index+'"]')||box('home-slot',card(h(tr(title)),p(tr('正在加载…'))));
    slot.dataset.homeSlot=index;
    const version=revision;
    async function refresh(){
      slot.setAttribute('aria-busy','true');
      slot.querySelector('.load-error')?.remove();
      try{
        const result=await load();
        if(version===revision)slot.replaceChildren(...(result?[result]:[]));
      }catch(e){
        if(version!==revision)return;
        if(!slot.hasAttribute('data-ready'))slot.replaceChildren();
        slot.append(box('load-error',p(e.message),action(tr('重试'),refresh)));
      }finally{if(version===revision)slot.removeAttribute('aria-busy')}
      if(version===revision&&!slot.querySelector('.load-error'))slot.dataset.ready='';
    }
    void refresh();return slot;
  });
}
const periodMonths={month_price:1,quarter_price:3,half_year_price:6,year_price:12,two_year_price:24,three_year_price:36};
function periodOffer(plan,key,quotes=null,first=false){
  const promo=plan.active_flash_sales?.[key];
  const sale=promo?.final_amount!=null?promo:null;
  const price=Number(quotes?.[key]?.price??sale?.final_amount??plan[key]);
  const months=periodMonths[key];
  // Compare integer cents before rounding the displayed monthly equivalent.
  const monthly=Number(quotes?.month_price?.original_amount??plan.month_price);
  const baseline=months>1&&monthly>0&&!first?monthly*months:Number(quotes?.[key]?.original_amount??plan[key]);
  const rate=baseline>price?Math.round(price*100/baseline):100;
  const badge=rate>0&&rate<100?(locale==='en-US'?(100-rate)+'% off':rate/10+'折'):'';
  return {key,price,sale,average:months?Math.round(price/months):null,badge};
}
async function shop(){
  const subscription=get('user/getSubscribe').catch(()=>null);
  const plans=await get('user/plan/fetch',undefined,true);
  const coupon=new URLSearchParams(location.hash.split('?')[1]).get('coupon');
  const cards=await Promise.all(plans.map(async v=>{
    const offers=Object.keys(periods).filter(k=>v[k]!=null).map(k=>periodOffer(v,k));
    if(!offers.length)return null;
    const {key,price,sale,average}=offers[0];
    const best=offers.filter(o=>o.average!=null).sort((a,b)=>a.average-b.average)[0];
    const specs=[['cloud_outlined',tr('套餐流量'),planTraffic(v)],['speed_outlined',tr('速度限制'),v.speed_limit?v.speed_limit+' Mbps':tr('不限速')],['devices_outlined',tr('设备数量'),v.device_limit?v.device_limit+tr(' 台'):tr('无限制')]];
    const buy=link('plan/'+v.id+(coupon?'?coupon='+encodeURIComponent(coupon):''),[icon('shopping_cart'),tr('立即购买')],'btn primary buy');
    const priceRow=box('plan-price',box('base-price',el('span',{},'¥'),el('strong',{},money(price).slice(1)),el('small',{},'/ '+periods[key])));
    if(best&&best.average<average){
      priceRow.append(el('small',{class:'best-month'},periods[best.key]+' '+money(best.average)+tr(' / 月')));
    }
    const pricing=box('pricing',priceRow);
    if(sale)pricing.append(box('sale-label',el('del',{},money(v[key])),el('strong',{},sale.name||tr('限时活动')),sale.ends_at?el('small',{},date(sale.ends_at)):null));
    const tile=box('card shop-plan',box('plan-name',h(v.name)),
      pricing,box('specs',...specs.map(([glyph,label,value])=>el('div',{class:'spec'},icon(glyph),el('strong',{},value),el('small',{},label)))),
      v.content?await richText(v.content,v.name,'plan'):null,box('buy-slot',buy));
    subscription.then(s=>{if(s?.plan&&String(s.plan.id)===String(v.id))tile.querySelector('.plan-name').append(el('small',{},tr('当前套餐')))});
    return tile;
  }));
  return cards.some(Boolean)?box('grid',...cards):card(p(tr('暂无可购买套餐')));
}
function planTraffic(plan){
  return plan?.transfer_enable==null?'—':Number(plan.transfer_enable)===0?tr('不限流量'):plan.transfer_enable+' GB';
}
customElements.define('purchase-pricing',class extends HTMLElement {
  connectedCallback(){this.startPricing?.()}
  disconnectedCallback(){this.stopPricing?.()}
});
async function confirmPlan(id){
  const reset=new URLSearchParams(location.hash.split('?')[1]).get('period')==='reset_price';
  let plan=reset?(await get('user/getSubscribe')).plan:await get('user/plan/fetch',{id},true);
  if(reset && String(plan?.id)!==id)throw Error(tr('套餐不匹配'));
  if(!plan)throw Error(tr('套餐不存在'));
  const available=()=>Object.entries(reset?{reset_price:tr('流量重置包')}:periods).filter(([key])=>plan[key]!=null);
  let choices=available();
  if(!choices.length)return card(h(plan.name),p(tr('暂无可购买周期')));
  const requested=new URLSearchParams(location.hash.split('?')[1]).get('period');
  let period=choices.find(([key])=>key===requested)?.[0]??choices[0][0],promotion='auto';
  let initialCoupon=new URLSearchParams(location.hash.split('?')[1]).get('coupon');
  const picker=el('fieldset',{class:'period-picker'});
  let quotes={};
  function drawPeriods(){
    picker.replaceChildren(el('legend',{},tr('选择计费周期')));
    for(const [key,name] of choices){
      const input=el('input',{type:'radio',name:'period',value:key});
      input.checked=key===period;
      input.onchange=()=>{period=key;if(!quotes[key]||quotes[key].use_auto)promotion='auto';if(!refreshing)price()};
      const offer=periodOffer(plan,key,quotes,key===choices[0][0]);
      const original=Number(quotes[key]?.original_amount??plan[key]);
      const compare=key!==choices[0][0]&&offer.average!=null;
      picker.append(el('label',{},input,
        box('period-heading',el('span',{},name),offer.badge?el('small',{},offer.badge):null),
        el('strong',{},money(offer.price)),
        compare?el('small',{},money(offer.average)+tr(' / 月')):offer.price<original?el('small',{},el('s',{},money(original))):null));
    }
  }
  drawPeriods();
  const summary=card(),checkout=box('checkout-bar'),container=el('purchase-pricing',{class:'purchase-stack'},
    card(box('purchase-plan',box('tileicon',icon('workspace_premium')),box('rowcopy',h(plan.name),p(planTraffic(plan))))),
    picker,summary,checkout);
  let sequence=0,timer,hiddenAt=0,deadline=0,refreshing=false,refreshPending=false;
  function schedule(){
    clearTimeout(timer);
    const ends=Object.values(plan.active_flash_sales||{}).map(v=>(Number(v.ends_at)+1)*1000).filter(t=>t>Date.now());
    deadline=ends.length?Math.min(...ends):0;
    if(deadline)timer=setTimeout(()=>{
      if(Date.now()<deadline){schedule();return}
      if(refreshing){refreshPending=true;return}
      void refresh();
    },Math.min(2147483647,Math.max(0,deadline-Date.now())));
  }
  function visibility(){
    if(document.hidden){hiddenAt=Date.now();return}
    if((hiddenAt&&Date.now()-hiddenAt>=60000)||(deadline&&Date.now()>=deadline))void refresh();
    hiddenAt=0;
  }
  container.startPricing=()=>{schedule();document.addEventListener('visibilitychange',visibility)};
  container.stopPricing=()=>{clearTimeout(timer);sequence++;document.removeEventListener('visibilitychange',visibility)};
  async function refresh(){
    if(refreshing||container.inert||!container.isConnected)return;
    refreshing=true;
    const current=++sequence;
    checkout.replaceChildren();
    summary.inert=true;picker.disabled=true;
    try{
      const latest=reset?(await get('user/getSubscribe',undefined,true)).plan:await get('user/plan/fetch',{id},true);
      if(!container.isConnected||sequence!==current)return;
      if(!latest||String(latest.id)!==String(id))throw Error(tr('套餐不存在'));
      plan=latest;choices=available();
      if(!choices.length)throw Error(tr('暂无可购买周期'));
      if(!choices.some(([key])=>key===period)){period=choices[0][0];promotion='auto'}
      quotes={};drawPeriods();schedule();
      await price();
    }catch(e){
      if(sequence===current)summary.replaceChildren(p(e.message),action(tr('重试'),refresh));
    }finally{
      refreshing=false;summary.inert=false;picker.disabled=false;
      if(refreshPending){refreshPending=false;void refresh()}
    }
  }
  async function price(){
    const current=++sequence,body={plan_id:plan.id,period};
    if(promotion.startsWith('coupon:')){
      body.promotion_mode='coupon';body.user_coupon_id=Number(promotion.slice(7));
    }else if(promotion==='none'){
      body.disable_auto_coupon=true;
    }else if(promotion!=='auto'){
      body.promotion_mode=promotion;body.disable_auto_coupon=true;
    }
    summary.setAttribute('aria-busy','true');
    checkout.replaceChildren();
    if(!summary.childElementCount)summary.append(p(tr('正在获取价格…')));
    try{const q=await post('user/order/preview',{...body,include_period_quotes:!reset});if(current!==sequence)return;
      quotes=q.period_quotes||{};
      drawPeriods();
      if(initialCoupon){
        const chosen=initialCoupon;initialCoupon=null;
        if(q.available_coupons?.some(c=>String(c.id)===chosen)){promotion='coupon:'+chosen;await price();return}
      }
      const select=el('select',{'aria-label':tr('优惠方案')},el('option',{value:'auto'},tr('自动选择最优优惠')));
      if(q.promotion_exclusive){
        if(promotion==='none')select.append(el('option',{value:'none'},tr('不使用优惠券')));
        for(const option of q.promotion_options||[])select.append(el('option',{value:option.key},(option.name||(option.type==='standard'?tr('常规价格'):tr('活动价格')))+' · '+money(option.final_amount)));
      }else{
        select.append(el('option',{value:'none'},tr('不使用优惠券')));
        for(const coupon of q.available_coupons||[])select.append(el('option',{value:'coupon:'+coupon.id},(coupon.template?.name||tr('优惠券'))+tr(' · 减 ')+money(coupon.calculated_discount)));
      }
      select.value=promotion;select.onchange=()=>{promotion=select.value;price()};
      const offer=q.promotion_exclusive||q.available_coupons?.length?el('label',{},tr('优惠方案'),select):p(tr('当前订单暂无可用优惠券'));
      summary.replaceChildren(offer,...(q.unavailable_coupons||[]).map(v=>p((v.template?.name||tr('优惠券'))+' · '+({period_not_supported:tr('不适用于当前周期'),plan_not_supported:tr('不适用于当前套餐'),first_order_only:tr('限首单使用'),template_disabled:tr('已停用')}[v.unavailable_reason]||tr('不可使用')))),h(tr('订单摘要')),line(tr('套餐原价'),money(q.original_amount)),
        ...[['surplus_amount',tr('旧套餐抵扣')],['activity_discount',tr('活动优惠')],['coupon_discount',tr('优惠券优惠')],['member_discount',tr('会员优惠')],['balance_amount',tr('余额抵扣')]].filter(([k])=>q[k]>0).map(([k,n])=>box('line saving',el('small',{},n),el('strong',{},'−'+money(q[k])))),
        ...(q.refund_amount>0?[line(tr('退回余额'),'+'+money(q.refund_amount))]:[]),
        box('line bill-total',el('strong',{},tr('还需支付')),el('strong',{},money(q.payable_amount))),p(tr('最终金额以订单为准，创建后可在订单记录继续支付。')));
      checkout.replaceChildren(buttons(action(tr('提交订单')+' · '+money(q.payable_amount),async()=>{
          if(container.isConnected&&current===sequence&&await ask(tr('确认创建订单？')+' '+plan.name+' · '+(periods[period]||tr('流量重置包'))+' · '+money(q.payable_amount))&&current===sequence&&container.isConnected){
            container.inert=true;
            const {original_amount,final_amount,balance_amount,refund_amount}=q;
            try{go('order/'+encodeURIComponent(await post('user/order/save',{...body,expected_amounts:{original_amount,final_amount,balance_amount,refund_amount}})))}
            catch(e){
              container.inert=false;
              if(e.status===409){await refresh();if(container.isConnected)modal(tr('确认订单'),e.message);return}
              throw e;
            }finally{container.inert=false}
          }
        })));
    }catch(e){if(current===sequence)summary.replaceChildren(p(e.message),action(tr('重新试算'),price))}
    finally{if(current===sequence)summary.removeAttribute('aria-busy')}
  }
  void price();return container;
}
const states=[tr('待支付'),tr('处理中'),tr('已取消'),tr('已完成'),tr('已折抵')];
const batchSize=10;
customElements.define('list-continuation',class extends HTMLElement {
  connectedCallback(){
    this.observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting))this.load();
    },{rootMargin:'0px 0px 200px'});
    this.observer.observe(this);
  }
  disconnectedCallback(){this.observer?.disconnect()}
});
async function scrollingList(fetchBatch,draw,empty){
  const list=box('scroll-records'),end=el('list-continuation');
  let page=1,busy=false;
  async function append(){
    if(busy)return;
    busy=true;
    try{
      const {rows,more}=await fetchBatch(page);
      const nodes=rows.map(draw);
      if(page===1&&!nodes.length&&!more)return empty;
      end.remove();list.append(...nodes);page++;
      if(more){end.replaceChildren(action(tr('加载更多'),end.load));list.append(end)}
      return list;
    }finally{busy=false}
  }
  end.load=async()=>{
    if(busy||!end.isConnected)return;
    end.replaceChildren(p(tr('正在加载…')));
    try{await append()}catch(e){
      end.observer?.disconnect();
      end.replaceChildren(p(e.message),action(tr('重试'),end.load));
    }
  };
  return append();
}
function localBatch(rows,page){
  const offset=(page-1)*batchSize;
  return {rows:rows.slice(offset,offset+batchSize),more:offset+batchSize<rows.length};
}
async function orders(){
  let legacy;
  const seen=new Set();
  async function fetchBatch(page){
    if(legacy)return localBatch(legacy,page);
    const data=await get('user/order/fetch',{paginate:1,page,pageSize:batchSize});
    if(Array.isArray(data)){legacy=data;return localBatch(legacy,page)}
    const rows=data.items.filter(o=>!seen.has(o.trade_no));
    rows.forEach(o=>seen.add(o.trade_no));
    return {rows,more:data.items.length>0&&page*batchSize<data.total};
  }
  return scrollingList(fetchBatch,o=>{
    const period=o.period==='deposit'?tr('余额充值'):periods[o.period]||(o.period==='reset_price'?tr('流量重置包'):o.period);
    return el('a',{class:'card order-row',href:'#/order/'+encodeURIComponent(o.trade_no)},
      box('rowcopy',h(o.period==='deposit'?period:o.plan?.name||tr('套餐订单')),p(period),
        o.created_at?el('small',{},new Date(o.created_at*1000).toLocaleString(locale)):null,
        el('small',{},tr('订单号')+' · '+o.trade_no)),
      box('order-aside',el('small',{class:'order-state', 'data-status':o.status},states[o.status]||'—'),el('strong',{},money(o.total_amount))),icon('chevron_right'));
  },card(icon('receipt_long_outlined'),p(tr('暂无订单')),link('shop',tr('选择套餐'))));
}
async function order(no){
  const o=await get('user/order/detail',{trade_no:no});
  const status=Number(o.status),deposit=o.period==='deposit',total=Number(o.total_amount||0);
  const period=deposit?tr('余额充值'):periods[o.period]||(o.period==='reset_price'?tr('流量重置包'):o.period);
  const product=card(h(tr('商品信息')),line(tr('套餐名称'),deposit?period:o.plan?.name||o.plan_name||'—'),line(tr('计费周期'),period));
  if(!deposit)product.append(line(tr('套餐流量'),planTraffic(o.plan)));
  const copy=action(icon('content_copy'),async()=>{await navigator.clipboard.writeText(no);copy.replaceChildren(icon('check_circle'))});
  copy.setAttribute('aria-label',tr('复制订单号'));copy.title=tr('复制订单号');
  const bill=card(h(tr('订单信息')),box('line',el('small',{},tr('订单号')),box('trade-number',no,copy)),
    line(tr('创建时间'),o.created_at?new Date(o.created_at*1000).toLocaleString(locale):'—'));
  const balance=Number(o.balance_amount||0),discount=Number(o.discount_amount||0),credit=Number(o.surplus_amount||0);
  if(deposit){
    bill.append(line(tr('充值金额'),money(o.deposit_amount??(total+balance+credit))));
    if(o.bounus>0)bill.append(line(tr('赠送金额'),'+'+money(o.bounus)));
    if(o.get_amount!=null)bill.append(line(tr('到账金额'),money(o.get_amount)));
  }else{
    const original=total+balance+discount+credit-Number(o.refund_amount||0);
    bill.append(line(tr('套餐原价'),money(original>0?original:o.plan?.[o.period])));
  }
  const deductions=deposit?[[tr('优惠'),discount],[tr('佣金抵扣'),credit]]:[
    [tr('活动优惠'),o.flash_sale_discount_amount],[tr('旧套餐抵扣'),credit],[tr('优惠券优惠'),o.coupon_discount_amount],
    [tr('会员优惠'),discount-Number(o.flash_sale_discount_amount||0)-Number(o.coupon_discount_amount||0)]];
  for(const [label,cents] of [...deductions,[tr('余额抵扣'),balance]])if(cents>0)bill.append(box('line saving',el('small',{},label),el('strong',{},'−'+money(cents))));
  if(o.refund_amount>0)bill.append(line(tr('退回余额'),'+'+money(o.refund_amount)));
  const feeRow=line(tr('手续费'),''),payable=line(tr(status===0?'还需支付':status===2?'应付金额':'实际支付'),'');
  payable.classList.add('bill-total');bill.append(feeRow,payable);
  function showTotal(fee){
    feeRow.hidden=fee<=0;feeRow.lastChild.textContent=money(fee);payable.lastChild.textContent=money(total+fee);
  }
  showTotal(Number(o.handling_amount||0));
  const descriptions=['请选择支付方式并完成支付。','支付已确认，正在开通服务。','订单已取消，无需支付。','订单已完成。','订单金额已折抵到新订单。'];
  const state=el('div',{class:'order-state detail-state','data-status':status},icon(status===2?'cancel_outlined':status===3||status===4?'check_circle':'schedule'),el('strong',{},states[status]||'—'));
  const view=box('order-details',card(h(tr('订单状态')),state,p(tr(descriptions[status]||'—'))),product,bill);
  if(deposit)view.append(link('wallet',tr('返回钱包')));
  if(status===0){
    const free=total===0,methods=free?[]:await get('user/order/getPaymentMethod');
    let selected=methods.find(m=>String(m.id)===String(o.payment_id))||methods[0];
    function updatePayable(){
      const locked=o.handling_amount!=null&&(o.payment_id==null||String(o.payment_id)===String(selected?.id));
      showTotal(free?0:locked?Number(o.handling_amount):Math.round(total*Number(selected?.handling_fee_percent||0)/100)+Number(selected?.handling_fee_fixed||0));
    }
    updatePayable();
    if(!free){
      const methodCard=card(h(tr('支付方式')));
      for(const method of methods){
        const radio=el('input',{type:'radio',name:'payment-method',value:method.id});
        radio.checked=selected===method;radio.onchange=()=>{selected=method;updatePayable()};
        methodCard.append(el('label',{class:'payment-choice'},radio,method.name));
      }
      if(!methods.length)methodCard.append(p(tr('暂无可用支付方式')));
      view.append(methodCard);
    }
    if(free||selected){
      const pay=action(free?tr('确认支付'):tr('立即支付'),async()=>{
        if(!await ask(tr('确认支付？')+' '+payable.lastChild.textContent))return;
        const res=await request('user/order/checkout',{method:'POST',body:{trade_no:no,method:free?0:Number(selected.id)}});
        if(res.type===-1||res.type===2)return render();
        if(res.type===0){
          const {QrCode,Ecc}=await import('./qrcode.js?v=54db6a75a54395a5');
          const qr=QrCode.encodeText(res.data,Ecc.MEDIUM),scale=6,size=(qr.size+8)*scale;
          const canvas=el('canvas',{width:size,height:size,'aria-label':tr('支付二维码')});
          const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);ctx.fillStyle='#000';
          for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.getModule(x,y))ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
          const dialog=el('dialog',{},h(tr('扫码支付')),canvas,action(tr('返回订单'),()=>dialog.close()));
          dialog.addEventListener('close',()=>{dialog.remove();render()},{once:true});document.body.append(dialog);dialog.showModal();return;
        }
        if(res.type!==1||!/^https?:\/\//i.test(res.data))throw Error(tr('无法打开该支付通道'));
        location.assign(res.data);
      });
      pay.className='primary';view.append(pay);
    }
    view.append(buttons(action(tr('检查支付状态'),render),action(tr('取消订单'),async()=>{if(await ask(tr('确定取消此订单？'))){await post('user/order/cancel',{trade_no:no});await render()}})));
  }
  return view;
}
let inviteTab='codes';
function growthCard(prog,rate){
  const name=level=>(locale==='en-US'&&level?.name_en)||level?.name||level?.name_en||tr('普通会员');
  const benefit=(label,value)=>el('small',{},label+' ',el('strong',{},value+'%'));
  const level=box('card invite-level',box('invite-level-head',box('sectiontitle',icon('workspace_premium_outlined'),h(name(prog.level))),
    box('invite-benefits',benefit(tr('佣金比例'),prog.commission_rate??rate),benefit(tr('套餐优惠'),prog.level?.member_discount||0))));
  level.dataset.tier=Math.min(3,Math.max(0,Number(prog.level?.sort)||0));
  const next=prog.next_level;
  if(!next)return level;
  const invites=Number(prog.effective_invites)||0,revenue=Number(prog.referral_revenue)||0;
  const progress=(value,target)=>target>0?Math.min(1,Math.max(0,value/target)):1;
  const body=box('invite-level-next',box('invite-heading',h(tr('下一等级：')+name(next)),
    next.required_invites>0?el('small',{},tr('有效邀请')+' '+invites+' / '+next.required_invites):null),
    el('progress',{max:1,value:Math.min(progress(invites,next.required_invites),progress(revenue,next.required_revenue)),'aria-label':tr('邀请进度')}));
  if(next.required_revenue>0)body.append(line(tr('邀请消费进度'),money(revenue)+' / '+money(next.required_revenue)));
  const reward=next.reward;
  if(reward?.reward_value>0){
    const v=reward.reward_value;
    const rewards={commission_balance:tr('佣金余额')+' '+money(v),balance:tr('钱包余额')+' '+money(v),traffic:v+' GB',duration:v+tr(' 天')};
    if(rewards[reward.reward_type])body.append(line(tr('达标奖励'),rewards[reward.reward_type]));
  }
  body.append(box('invite-benefits',benefit(tr('下一级佣金比例'),next.commission_rate??0),benefit(tr('下一级套餐优惠'),next.member_discount??0)));
  level.append(body);return level;
}
async function shareInvite(data,code){
  function base(value){
    try{
      const url=new URL(value);
      if(!['https:','http:'].includes(url.protocol)||url.username||url.password||/^(?:localhost|127\.|0\.0\.0\.0$|\[::1\]$)/i.test(url.hostname))return null;
      url.search='';url.hash='/register?'+new URLSearchParams({code});return url.href;
    }catch{return null}
  }
  let href=base(data.invite_domain)||base(data.site_url);
  if(!href)href=base((await get('guest/comm/config').catch(()=>null))?.app_url)||base(location.href)||base(document.querySelector('meta[name="content-origin"]')?.content);
  if(!href)throw Error(tr('请先配置公开邀请地址，或复制邀请码。'));
  return href;
}
async function invite(){
  const [i,g,u,c]=await Promise.all([get('user/invite/fetch'),get('user/invite/program'),get('user/info'),get('user/comm/config')]);
  const prog=g?.program,stat=i.stat||[];
  const metric=(label,value,glyph)=>card(el('small',{},icon(glyph),label),el('strong',{class:'metric'},value));
  const tabs=box('tabs invite-tabs'),content=box('invite-content');
  const entries=[['codes',tr('邀请码'),'code'],['users',tr('邀请用户'),'group_outlined'],['ledger',tr('佣金记录'),'receipt_long_outlined']];
  let generation=0;
  const when=t=>Number(t)>0?new Date(t*1000).toLocaleString(locale):'';
  function ledgerRow(v){
    const types={commission_income:'邀请返佣',reward_income:'邀请奖励',transfer_out:'划转到余额',withdrawal:'佣金提现',withdrawal_refund:'提现退回',commission_reversal:'佣金冲正',admin_adjustment:'后台调整'};
    const status={pending:'处理中',processing:'处理中',failed:'已失败',rejected:'已失败',cancelled:'已取消',canceled:'已取消',completed:'已完成',success:'已完成',granted:'已完成'};
    const n=Number(v.amount??v.get_amount??0);
    return box('invite-record',box('rowcopy',el('strong',{},tr(types[v.type]||v.type||'邀请返佣')),p(when(v.created_at))),
      box('invite-value',el('strong',{class:n<0?'expense':'income'},(n<0?'−':'+')+money(Math.abs(n))),p(tr(status[v.status]||v.status||(Number(v.commission_status)===2?'已完成':'处理中')))));
  }
  function codes(){
    const feedback=el('small',{role:'status'}),items=i.codes||[];
    async function copy(value){await navigator.clipboard.writeText(value);feedback.textContent=tr('已复制')}
    const add=action(tr('生成邀请码'),async()=>{await get('user/invite/save');Object.assign(i,await get('user/invite/fetch'));if(inviteTab==='codes')await show('codes')});
    const restrictions={block_inviter_commission:'当前无有效套餐，好友购买后您无法获得返佣。',block_invitee_rewards:'当前无有效套餐，受邀好友无法获得新人奖励。',block_both:'当前无有效套餐，您无法获得返佣，受邀好友也无法获得新人奖励。'};
    const warning=restrictions[g?.reward_restriction?.policy];
    return card(warning?el('p',{class:'invite-warning'},tr(warning)):null,box('invite-heading',h(tr('邀请码')+' ('+items.length+')'),add),
      ...items.map(v=>box('invite-record',box('rowcopy',el('strong',{},v.code),p(when(v.created_at))),buttons(action(tr('复制邀请码'),()=>copy(v.code)),action(tr('复制链接'),async()=>copy(await shareInvite(i,v.code)))))),
      items.length?null:p(tr('暂无邀请码')),feedback);
  }
  async function show(key){
    inviteTab=key;const version=++generation;
    for(const btn of tabs.children){const selected=btn.dataset.key===key;btn.classList.toggle('selected',selected);btn.setAttribute('aria-pressed',String(selected))}
    if(key==='codes'){content.replaceChildren(codes());return}
    content.replaceChildren(p(tr('正在加载…')));
    try{
      const panel=await paged('user/invite/'+key,key==='ledger'?ledgerRow:v=>box('invite-record',box('rowcopy',el('strong',{},v.email),p(when(v.created_at))),el('small',{class:'device-state'},tr(v.status==='effective'?'有效邀请':'待首购'))),tr(key==='users'?'暂无邀请用户':'暂无佣金记录'));
      if(version===generation)content.replaceChildren(panel);
    }catch(e){if(version===generation)content.replaceChildren(card(p(e.message),action(tr('重试'),()=>show(key))))}
  }
  for(const [key,label,glyph] of entries){const btn=el('button',{type:'button','data-key':key,onclick:()=>show(key)},icon(glyph),label);tabs.append(btn)}
  await show(inviteTab);
  async function openAmount(withdraw){
    const dialog=el('dialog',{class:'invite-dialog'});
    const done=async()=>{dialog.close();if(location.hash.split('?')[0]==='#/invite')await render()};
    dialog.append(...await commission(withdraw,done,{inv:i,c}),action(tr('取消'),()=>dialog.close()));
    dialog.onclose=()=>dialog.remove();screen.append(dialog);dialog.showModal();
  }
  const enabled=Number(c.withdraw_close)!==1;
  const control=(label,glyph,fn)=>{const b=action(label,fn);b.prepend(icon(glyph));return b};
  const tickets=link('tickets',tr('工单'),'btn');tickets.prepend(icon('confirmation_number_outlined'));
  return [prog?growthCard(prog,stat[3]??0):null,box('pairs',metric(tr('佣金余额'),money(stat[4]),'monetization_on_outlined'),metric(tr('钱包余额'),money(u.balance),'account_balance_wallet_outlined')),
    box('invite-controls',enabled?control(tr('提现'),'monetization_on_outlined',()=>openAmount(true)):null,enabled?tickets:null,control(tr('划转到余额'),'swap_horiz',()=>openAmount(false))),
    h(tr('邀请统计')),box('invite-stats',metric(tr('注册人数'),stat[0]??0,'person_outline'),prog?metric(tr('有效邀请数'),prog.effective_invites,'group_add_outlined'):null,metric(tr('累计佣金'),money(stat[1]),'receipt_long_outlined'),metric(tr('待确认佣金'),money(stat[2]),'monetization_on_outlined')),tabs,content];
}
function ticketMeta(t){
  const status=Number(t.status)!==0?tr('已关闭'):Number(t.reply_status)===1?tr('已回复'):tr('待处理');
  const priority=[tr('低'),tr('中'),tr('高')][t.level];
  return box('ticket-meta',el('small',{class:'ticket-status'},status),
    priority?el('small',{},priority+tr('优先级')):null,t.created_at?el('small',{},new Date(Number(t.created_at)*1000).toLocaleString(locale)):null);
}
function userMessage(message){
  const yes=v=>[true,1,'1','true'].includes(v);
  return message.is_admin==null?yes(message.is_me):!yes(message.is_admin);
}
function newTicket(){
  const editor=form(tr('填写工单'),[['subject',tr('标题')],['message',tr('问题描述'),'textarea']],tr('提交工单'),async data=>{
    const subject=data.subject.trim(),message=data.message.trim();
    if(!subject||!message)throw Error(tr('请填写标题和问题描述'));
    await post('user/ticket/save',{subject,message,level:Number(data.level)});go('tickets');
  });
  const level=el('select',{name:'level'},...[tr('低'),tr('中'),tr('高')].map((v,i)=>el('option',{value:i},v)));level.value='1';
  editor.elements.message.closest('label').before(el('label',{},tr('优先级'),level));
  return editor;
}
async function tickets(id){
  if(!id){
    const list=await get('user/ticket/fetch');
    return [buttons(link('newticket',tr('新建工单'),'btn primary'),action(tr('刷新'),render)),
      ...(list.length?list.map(t=>el('a',{class:'card ticket-entry',href:'#/ticket/'+encodeURIComponent(t.id)},h(t.subject),ticketMeta(t))):[card(p(tr('暂无工单')))])];
  }
  const t=await get('user/ticket/fetch',{id}),open=Number(t.status)===0;
  const messages=[...(t.message||[])].sort((a,b)=>Number(a.id||0)-Number(b.id||0));
  const controls=buttons(action(tr('刷新'),render));
  if(open)controls.append(action(tr('关闭工单'),async()=>{
    if(await ask(tr('确定关闭这张工单？关闭后将无法回复。'))){await post('user/ticket/close',{id});await render()}
  }));
  const conversation=box('ticket-thread',...messages.map(m=>{
    const own=userMessage(m);
    return box('ticket-message'+(own?' own':''),icon(own?'person_outline':'headset_mic_outlined'),
      box('ticket-bubble',el('small',{},own?tr('我'):tr('客服')),el('div',{},m.message),
        m.created_at?el('small',{},new Date(Number(m.created_at)*1000).toLocaleString(locale)):null));
  }));
  const waiting=messages.length && userMessage(messages[messages.length-1]);
  const draftKey='fc.ticket.draft.'+id;
  const reply=open&&!waiting?form(tr('回复'),[['message',tr('回复内容'),'textarea']],tr('发送'),async data=>{
    const message=data.message.trim();if(!message)throw Error(tr('请输入回复内容'));
    await post('user/ticket/reply',{id,message});sessionStorage.removeItem(draftKey);await render();requestAnimationFrame(()=>document.querySelector('.ticket-thread')?.lastElementChild?.scrollIntoView({block:'nearest'}));
  }):card(p(open?tr('等待客服回复'):tr('工单已关闭')));
  if(reply.elements){const input=reply.elements.message;input.value=sessionStorage.getItem(draftKey)||'';input.oninput=()=>sessionStorage.setItem(draftKey,input.value)}
  return [card(h(t.subject),ticketMeta(t),controls),conversation,reply];
}
function avatar(u){
  const slot=box('tileicon user-avatar',icon('person_outline'));
  const sources=[...new Set([u.public_avatar_url,u.custom_avatar_url,u.avatar_url].filter(Boolean))];
  function next(){
    if(!sources.length)return;
    const img=el('img',{alt:'',referrerpolicy:'no-referrer'});
    img.onload=()=>slot.replaceChildren(img);
    img.onerror=next;
    img.src=sources.shift();
  }
  next();
  return slot;
}
function editAvatar(u,refresh){
  const file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',hidden:''});
  const canvas=el('canvas',{width:256,height:256});
  const preview=box('avatar-preview',avatar(u));
  const zoom=el('input',{type:'range',min:1,max:4,step:0.01,value:1,'aria-label':tr('缩放')});
  const status=el('small',{'role':'status'},'JPG / PNG / WebP · ≤ 5 MB');
  let image,x=0,y=0,drag,busy=false,version=0;
  function draw(){
    const scale=256/Math.min(image.width,image.height)*Number(zoom.value);
    const w=image.width*scale,h=image.height*scale;
    x=Math.max(128-w/2,Math.min(w/2-128,x));
    y=Math.max(128-h/2,Math.min(h/2-128,y));
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,256,256);
    ctx.drawImage(image,128-w/2+x,128-h/2+y,w,h);
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={left:e.clientX,top:e.clientY,x,y};
  };
  canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    const ratio=256/canvas.getBoundingClientRect().width;
    x=drag.x+(e.clientX-drag.left)*ratio;
    y=drag.y+(e.clientY-drag.top)*ratio;
    draw();
  };
  canvas.onlostpointercapture=()=>drag=null;
  zoom.oninput=draw;
  file.onchange=async()=>{
    const blob=file.files[0];
    if(!blob)return;
    file.value='';
    const current=++version;
    save.hidden=zoom.hidden=true;
    preview.replaceChildren(avatar(u));
    status.textContent=tr('请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片');
    if(blob.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(blob.type))return;
    const url=URL.createObjectURL(blob);
    try{
      const img=new Image();
      img.src=url;
      await img.decode();
      if(current!==version||!dialog.open)return;
      image=img;x=y=0;zoom.value=1;
      draw();
      preview.replaceChildren(canvas);
      save.hidden=zoom.hidden=false;
      status.textContent=tr('拖动调整位置，滑动缩放');
    }catch{status.textContent=tr('图片无法读取')}finally{URL.revokeObjectURL(url)}
  };
  async function submit(reset){
    if(busy)return;
    busy=true;
    controls.disabled=true;
    try{
      let data;
      if(!reset){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
        if(!blob)throw Error(tr('图片无法读取'));
        data=new FormData();
        data.append('avatar',blob,'avatar.png');
      }
      u.custom_avatar_url=await post(reset?'user/avatar/remove':'user/avatar/upload',data);
      u.public_avatar_url=null;
      window.dispatchEvent(new Event('fc:avatar'));
      refresh();
      dialog.close();
    }catch(error){
      if(error.sessionExpired)dialog.close();
      else status.textContent=error.message;
    }finally{busy=false;controls.disabled=false}
  }
  const save=action(tr('保存头像'),()=>submit(false));
  save.className='primary';
  save.hidden=zoom.hidden=true;
  const controls=el('fieldset',{},file,zoom,status,action(tr('选择图片'),()=>file.click()),save,
    u.custom_avatar_url?action(tr('恢复邮箱头像'),()=>submit(true)):null,action(tr('取消'),()=>dialog.close()));
  const dialog=el('dialog',{class:'mine-editor avatar-editor'},h(tr('更换头像')),preview,controls);
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
async function account(){
  const [u,s]=await Promise.all([get('user/info'),get('user/getSubscribe')]);
  const deviceLink=rowLink('devices',tr('设备管理'),'devices_outlined');
  deviceOverview().then(data=>{
    if(data?.active_count!=null)deviceLink.lastElementChild.before(el('small',{},String(data.active_count)+(data.limit_known?' / '+(data.device_limit??tr('不限')):'')));
  }).catch(()=>{});
  const profileLink=rowLink('profile',tr('账户信息'),'person_outline',u.email);
  profileLink.firstElementChild.replaceWith(avatar(u));
  return [card(profileLink),summary(s),el('small',{class:'sectionlabel'},tr('我的服务')),card(rowLink('orders',tr('订单记录'),'receipt_long_outlined'),deviceLink,rowLink('traffic',tr('流量明细'),'data_usage_outlined'),el('a',{class:'menurow',href:'#/wallet'},box('tileicon',icon('account_balance_wallet_outlined')),box('rowcopy',el('strong',{},tr('钱包余额'))),el('small',{},money(u.balance)),icon('chevron_right')),rowLink('docs',tr('文档中心'),'menu_book_outlined'),rowLink('gift',tr('礼品卡兑换'),'card_giftcard_outlined'))];
}
async function paged(path,draw,empty){
  const panel=card();
  async function load(current){
    const result=await request(path,{query:{current}});
    const rows=result.data||[];
    panel.replaceChildren(...(rows.length?rows.map(draw):[p(empty)]));
    const size=Number(result.pageSize||result.page_size||10),last=Math.max(1,Math.ceil((result.total||0)/size));
    if(last>1)panel.append(buttons(current>1?action(tr('上一页'),()=>load(current-1)):null,p(current+' / '+last),current<last?action(tr('下一页'),()=>load(current+1)):null));
  }
  await load(1);return panel;
}
function logout(){clearSession();location.replace('#/login')}
function logoutButton(){
  return action(tr('退出登录'),async()=>{if(await ask(tr('确认退出登录？')))logout()});
}
async function profile(){
  const u=await get('user/info');
  const reminders=card(h(tr('通知设置')));
  for(const [key,label] of [['remind_expire',tr('套餐到期提醒')],['remind_traffic',tr('流量提醒')]]){
    const check=el('input',{type:'checkbox'});check.checked=Boolean(Number(u[key]));
    check.onchange=async()=>{check.disabled=true;try{await post('user/update',{[key]:Number(check.checked)})}catch(e){check.checked=!check.checked;modal(tr('保存失败'),e.message)}finally{check.disabled=false}};
    reminders.append(el('label',{class:'mine-setting'},icon(key==='remind_expire'?'event_available_outlined':'data_usage_outlined'),el('span',{},label),check));
  }
  function showEditor(editor){
    const dialog=el('dialog',{class:'mine-editor'},editor,action(tr('关闭'),()=>dialog.close()));
    dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
  }
  const password=action(tr('修改密码'),()=>showEditor(form(tr('修改密码'),
    [['old_password',tr('当前密码'),'password'],['new_password',tr('新密码'),'password'],['repeat',tr('确认新密码'),'password']],tr('保存密码'),async v=>{
      if(v.new_password!==v.repeat||v.new_password.length<8)throw Error(tr('请确认两次新密码一致且至少 8 位'));
      await post('user/changePassword',{old_password:v.old_password,new_password:v.new_password});
      document.querySelector('dialog.mine-editor').close();logout();
    })));
  const email=action(tr('修改邮箱'),()=>{
    const editor=form(tr('修改邮箱'),[['new_email',tr('新邮箱'),'email'],['password',tr('当前密码'),'password'],['email_code',tr('邮箱验证码')]],tr('修改邮箱'),async values=>{
      await post('user/changeEmail',values);editor.closest('dialog').close();logout();
    });
    editor.elements.email_code.closest('label').before(action(tr('发送验证码'),async()=>{
      const {new_email,password}=editor.elements;
      if(!new_email.reportValidity()||!password.reportValidity())return;
      await post('user/sendChangeEmailVerify',{new_email:new_email.value,password:password.value});editor.elements.email_code.focus();
    }));
    showEditor(editor);
  });
  email.className='menurow';email.prepend(icon('email_outlined'));email.append(icon('chevron_right'));
  const deletion=action(tr('注销账号'),()=>{
    const editor=form(tr('注销账号'),[['email_code',tr('邮箱验证码')],['confirm',tr('输入 DELETE 确认注销')]],tr('注销账号'),async values=>{
      if(values.confirm!=='DELETE')throw Error(tr('输入 DELETE 确认注销'));
      if(!await ask(tr('账号注销后无法恢复，确认继续？')))return;
      await post('user/account/delete',values);editor.closest('dialog').close();logout();
    });
    editor.elements.email_code.closest('label').before(p(u.email),action(tr('发送验证码'),async()=>{
      await post('user/account/sendDeleteVerify',{});editor.elements.email_code.focus();
    }));
    showEditor(editor);
  });
  deletion.className='delete-account';
  password.className='menurow';password.prepend(icon('lock_outline'));password.append(icon('chevron_right'));
  const changeAvatar=action(tr('更换头像'),()=>editAvatar(u,()=>{
    changeAvatar.querySelector('.user-avatar').replaceWith(avatar(u));
  }));
  changeAvatar.className='menurow avatar-row';
  changeAvatar.prepend(avatar(u));
  changeAvatar.append(icon('chevron_right'));
  return [card(box('mine-setting',icon('email_outlined'),el('strong',{},u.email))),reminders,
    card(changeAvatar,email,password),card(logoutButton()),deletion];
}
async function docs(id){
  if(id){const v=await get('user/knowledge/fetch',{id});return card(h(v.title),await richText(v.body,v.title,'document'))}
  const groups=await get('user/knowledge/fetch');
  if(!Object.keys(groups||{}).length)return card(p(tr('暂无文档')));
  const search=el('input',{type:'search',placeholder:tr('搜索文档'),'aria-label':tr('搜索文档')});
  const list=box('doc-list');
  function filter(){
    const query=search.value.trim().toLowerCase();
    list.replaceChildren();
    for(const [group,rows] of Object.entries(groups)){
      const matches=rows.filter(v=>(group+' '+v.title).toLowerCase().includes(query));
      if(matches.length)list.append(el('details',{class:'card doc-group',open:''},
        el('summary',{},icon('folder_outlined'),el('strong',{},group),icon('chevron_right')),
        ...matches.map(v=>rowLink('article/'+v.id,v.title,'article_outlined'))));
    }
    if(!list.childElementCount)list.append(p(tr('没有匹配的文档')));
  }
  search.oninput=filter;filter();return [search,list];
}
function trafficChart(rows){
  const daily=new Map();
  for(const row of rows){
    const key=date(row.record_at);
    daily.set(key,(daily.get(key)||0)+Number(row.u)+Number(row.d));
  }
  const chart=box('traffic-chart'),readout=el('small',{'aria-live':'polite'});
  const ranges=box('period-tabs');
  function draw(days){
    for(const button of ranges.children)button.setAttribute('aria-pressed',String(+button.value===days));
    const data=Array.from({length:days},(_,i)=>{
      const day=new Date();day.setDate(day.getDate()+i-days+1);
      const key=date(day.getTime()/1000);
      return {key,value:daily.get(key)||0};
    });
    const peak=Math.max(1,...data.map(d=>d.value));
    chart.replaceChildren();
    for(const {key,value} of data){
      const label=key+' · '+gb(value);
      const bar=el('button',{type:'button',title:label,'aria-label':label},el('span'));
      bar.firstChild.style.height=(value/peak*100)+'%';
      bar.onclick=bar.onfocus=()=>{readout.textContent=label};
      chart.append(bar);
    }
    readout.textContent=data[0].key+' – '+data.at(-1).key+' · '+gb(data.reduce((n,d)=>n+d.value,0));
  }
  for(const days of [7,30])ranges.append(el('button',{type:'button',value:days,onclick:()=>draw(days)},tr(days===7?'近 7 天':'近 30 天')));
  draw(7);return card(ranges,chart,readout);
}
async function traffic(){
  const rows=await get('user/stat/getTrafficLog');
  const total=key=>rows.reduce((sum,row)=>sum+Number(row[key]||0),0);
  const stat=(label,glyph,value)=>box('spec',el('small',{},icon(glyph),label),el('strong',{},gb(value)));
  return [card(h(tr('近 30 天')),box('specs',stat(tr('上传'),'upload_outlined',total('u')),stat(tr('下载'),'download_outlined',total('d')),stat(tr('总计'),'data_usage_outlined',total('u')+total('d')))),
    rows.length?trafficChart(rows):null,await scrollingList(page=>localBatch(rows,page),v=>card(h(date(v.record_at)),box('specs',stat(tr('上传'),'upload_outlined',v.u),stat(tr('下载'),'download_outlined',v.d),stat(tr('总计'),'data_usage_outlined',Number(v.u)+Number(v.d)))),card(p(tr('暂无流量记录'))))];
}
async function coupons(){
  const rows=await get('user/coupon/wallet');
  const plans=rows.some(v=>v.template?.plan_ids?.length)?await get('user/plan/fetch').catch(()=>[]):[];
  const names=new Map(plans.map(v=>[String(v.id),v.name]));
  const statuses={available:'可使用',locked:'订单占用',pending:'待生效',used:'已使用',expired:'已过期',revoked:'已撤销'};
  const sources={referral_newcomer:'新人奖励',newcomer:'新人奖励',distribution_task:'平台发放',campaign:'活动奖励',manual:'手动发放',demo:'Demo'};
  const groups={available:['available','locked'],pending:['pending'],used:['used'],inactive:['expired','revoked']};
  const list=box('coupon-list'), filters=el('div',{class:'coupon-filters',role:'group','aria-label':tr('状态')});
  function rule(label,values){
    return box('coupon-rule',el('small',{},tr(label)),box('coupon-tags',values.map(value=>el('span',{},value))));
  }
  function ticket(v){
    const t=v.template||{},percent=t.discount_type==='percent';
    const name=(locale==='en-US'&&t.name_en)||t.name||t.name_en||tr('优惠券');
    const description=(locale==='en-US'&&t.description_en)||t.description||t.description_en;
    const badge=()=>el('span',{class:'coupon-status'},tr(statuses[v.status]||v.status));
    const panel=box('coupon-value',el('strong',{},percent?t.discount_value+'%':money(t.discount_value)),el('small',{},tr(percent?'折扣券':'金额券')),badge());
    const details=box('coupon-info',box('coupon-heading',h(name),badge()),description?p(description):null,
      rule('适用套餐',t.plan_ids?.length?t.plan_ids.map(id=>names.get(String(id))||'#'+id):[tr('全部套餐')]),
      rule('计费周期',t.periods?.length?t.periods.map(k=>periods[k]||k):[tr('全部周期')]),
      rule('使用规则',[tr(Number(t.first_order_only)?'限首单使用':'首购、续费和换购可用'),tr(Number(t.stackable)?'可叠加会员折扣':'不可叠加会员折扣')]),
      box('coupon-meta',el('small',{},tr('有效期')+' · '+date(v.starts_at)+' – '+date(v.expires_at)),v.source?el('small',{},tr('来源')+' · '+tr(sources[v.source]||v.source)):null));
    let entry=null;
    if(v.status==='available')entry=link('shop?coupon='+encodeURIComponent(v.id),tr('去使用'),'btn primary');
    if(v.status==='locked'&&v.locked_trade_no)entry=link('order/'+encodeURIComponent(v.locked_trade_no),tr('查看关联订单'),'btn primary');
    return box(groups.inactive.includes(v.status)||v.status==='used'?'coupon-ticket inactive':'coupon-ticket',panel,details,entry);
  }
  function select(group){
    for(const button of filters.children)button.setAttribute('aria-pressed',String(button.value===group));
    const visible=rows.filter(v=>groups[group].includes(v.status));
    list.replaceChildren(...(visible.length?visible.map(ticket):[box('coupon-empty',tr('暂无此类优惠券'))]));
  }
  for(const [group,states] of Object.entries(groups)){
    const count=rows.filter(v=>states.includes(v.status)).length;
    filters.append(el('button',{type:'button',value:group,onclick:()=>select(group)},tr(statuses[group]||'已失效')+' '+count));
  }
  select('available');
  return [filters,list];
}
function giftValue(v){
  return ({1:money(v.value),2:v.value+tr(' 天'),3:v.value+' GB',4:tr('流量已重置'),5:(v.plan_name||tr('套餐'))+' · '+(Number(v.value)?v.value+tr(' 天'):tr('长期有效'))})[v.type]||'—';
}
async function gift(){
  return [form(tr('兑换礼品卡'),[['giftcard',tr('礼品卡兑换码')]],tr('兑换'),async body=>{
    const result=await request('user/redeemgiftcard',{method:'POST',body});await render();modal(tr('兑换成功'),giftValue(result));
  }),card(h(tr('使用说明')),p(tr('输入礼品卡兑换码，兑换后可在下方查看到账内容。'))),h(tr('兑换记录')),await paged('user/giftcard/redemptions',v=>line(v.giftcard_name||v.code_masked,giftValue(v)+' · '+date(v.redeemed_at)),tr('暂无兑换记录'))];
}
async function commission(withdraw,onDone=null,context=null){
  const [inv,c]=context?[context.inv,context.c]:await Promise.all([get('user/invite/fetch'),get('user/comm/config')]),balance=Number(inv.stat?.[4]||0);
  const fields=[['amount',tr('金额（元）')]];if(withdraw)fields.push(['withdraw_account',tr('收款账号')]);
  const editor=form(withdraw?tr('提现申请'):tr('佣金划转'),fields,tr('确认'),async v=>{
    if(!/^\d+(\.\d{1,2})?$/.test(v.amount)||Number(v.amount)<=0)throw Error(tr('请输入正确的金额'));
    const cents=Math.round(Number(v.amount)*100);
    if(cents>balance||withdraw&&cents<c.min_withdraw_amount)throw Error(tr('金额超出可用范围'));
    if(!await ask((withdraw?tr('确认提现 '):tr('确认划转 '))+money(cents)+'？'))return;
    if(withdraw)await post('user/ticket/withdraw',{withdraw_method:v.withdraw_method,withdraw_account:v.withdraw_account,withdraw_amount:cents});else await post('user/transfer',{transfer_amount:cents});
    if(onDone)await onDone();else go(withdraw?'tickets':'wallet');
  });
  if(withdraw)editor.elements.withdraw_account.closest('label').before(el('label',{},tr('提现方式'),el('select',{name:'withdraw_method',required:''},...(c.withdraw_methods||[]).map(v=>el('option',{value:v},v)))));
  return [card(line(tr('可用佣金'),money(balance)),withdraw?line(tr('最低提现金额'),money(c.min_withdraw_amount)):null),editor];
}
async function wallet(){
  const [u,c]=await Promise.all([get('user/info',null,true),get('user/comm/config')]);
  const history=box('wallet-history');
  let loading=false;
  async function loadHistory(){
    if(loading)return;
    loading=true;history.replaceChildren(p(tr('正在加载…')));
    try{history.replaceChildren(await paged('user/balance/records',v=>box('line',box('rowcopy',el('strong',{},v.description||tr('余额变动')),p(date(v.created_at))),el('strong',{class:Number(v.amount)>0?'income':'expense'},(Number(v.amount)>0?'+':'')+money(v.amount))),tr('暂无记录')))}
    catch(e){history.replaceChildren(p(e.message),action(tr('重试'),loadHistory))}
    finally{loading=false}
  }
  const tiers=(c.deposit_bounus||[]).filter(v=>typeof v==='string').map(v=>v.split(':').map(Number));
  const editor=form(tr('余额充值'),[['amount',tr('充值金额（元）')]],tr('创建充值订单'),async v=>{
    if(!/^\d+(\.\d{1,2})?$/.test(v.amount)||Number(v.amount)<=0)throw Error(tr('请输入正确的金额'));
    const trade=await post('user/order/save',{plan_id:0,period:'deposit',deposit_amount:Math.round(Number(v.amount)*100)});go('order/'+encodeURIComponent(trade));
  });
  const amount=editor.elements.amount,bonus=p('');
  function update(){bonus.textContent=tr('赠送金额 ')+money(Math.max(0,...tiers.filter(([min])=>Number(amount.value)>=min).map(([,b])=>Math.round(b*100))))}
  const presets=[...new Set(tiers.length?tiers.map(([v])=>v):[10,50,100])];
  amount.closest('label').before(buttons(...presets.map(v=>action('¥'+v,()=>{amount.value=v;update()}))));
  editor.querySelector('[type=submit]').before(bonus);amount.oninput=update;update();
  const balance=card(box('sectiontitle',icon('account_balance_wallet_outlined'),tr('可用余额')),el('strong',{class:'metric'},money(u.balance)));
  const sections=[editor,history],switcher=box('wallet-tabs');
  function select(index){
    if(index===1&&!history.childElementCount)void loadHistory();
    sections.forEach((section,i)=>{section.hidden=i!==index;switcher.children[i].setAttribute('aria-pressed',String(i===index))});
  }
  [tr('余额充值'),tr('余额明细')].forEach((label,i)=>switcher.append(action(label,()=>select(i))));
  select(0);return [balance,switcher,...sections];
}
const deviceOverview=()=>get('user/panel/devices/overview');
const removeDevice=id=>request('user/panel/devices/'+encodeURIComponent(id),{method:'DELETE'});
function deviceOnline(device){
  return device.status==='active' && (device.is_online===true || Math.abs(Date.now()-Date.parse(device.last_seen_at))<=300000);
}
function deviceTime(value){
  const time=Date.parse(value);
  return Number.isFinite(time) && time>0?new Date(time).toLocaleString(locale):'—';
}
async function devices(){
  let data;
  try{data=await deviceOverview()}catch(e){
    if(e.status!==404&&e.status!==503)throw e;
    return card(h(tr('设备管理')),p(tr('暂时无法获取设备列表，请稍后重试。')),action(tr('重试'),render));
  }
  const active=data.devices.filter(d=>d.status==='active');
  const history=data.devices.filter(d=>d.status==='revoked');
  const offline=active.filter(d=>!deviceOnline(d));
  const limit=data.limit_known?' / '+(data.device_limit??tr('不限')):'';
  const panel=box('device-panel');
  async function update(run){
    if(panel.inert)return;
    panel.inert=true;
    try{await run()}finally{
      panel.inert=false;
      if(panel.isConnected)await render();
    }
  }
  const release=action(tr('释放离线设备（')+offline.length+'）',async()=>{
    if(!await ask(tr('释放这 ')+offline.length+tr(' 台离线设备？设备下次使用时需要重新登录。')))return;
    await update(async()=>{
      const fresh=await deviceOverview();
      const eligible=new Set(fresh.devices.filter(d=>d.status==='active' && !deviceOnline(d)).map(d=>d.id));
      let released=0,skipped=0;
      const failed=[];
      for(const d of offline){
        if(!eligible.has(d.id)){skipped++;continue}
        try{await removeDevice(d.id);released++}catch{failed.push(d.device_name||d.id)}
      }
      modal(tr('设备管理'),tr('已释放 ')+released+tr(' 台，跳过 ')+skipped+tr(' 台，失败 ')+failed.length+tr(' 台')+(failed.length?'（'+failed.join('、')+'）':''));
    });
  });
  release.disabled=!offline.length;
  function deviceCard(d){
    const bound=d.status==='active';
    const status=bound?(deviceOnline(d)?tr('在线'):tr('离线')):tr('已移除');
    const body=card(box('device-heading',icon('devices_outlined'),h(d.device_name||tr('未知设备')),el('small',{class:'device-state','data-online':bound&&deviceOnline(d)},status)),
      line(tr('平台'),[d.platform,d.os_version].filter(Boolean).join(' · ')),line(tr('客户端版本'),d.app_version||'—'),
      line(tr('设备 ID'),d.id),d.last_ip_region?line(tr('地区'),d.last_ip_region):null,line(tr('最后在线'),deviceTime(d.last_seen_at)));
    if(bound)body.append(action(tr('移除'),async()=>{
      if(await ask(tr('确定移除「')+(d.device_name||d.id)+tr('」？该设备下次使用时需要重新登录。')))await update(()=>removeDevice(d.id));
    }));
    else body.append(line(tr('移除时间'),deviceTime(d.revoked_at)),line(tr('移除来源'),d.revoked_by||'—'));
    return body;
  }
  panel.append(card(box('sectiontitle',icon('devices_outlined'),h(tr('已绑定 ')+data.active_count+limit+tr(' 台'))),buttons(action(tr('刷新'),render),release)),
    h(tr('已绑定设备')),...(active.length?active.map(deviceCard):[card(p(tr('暂无绑定设备')))]),
    el('details',{class:'device-history'},el('summary',{},icon('history_outlined'),tr('已移除设备')+' · '+history.length),...(history.length?history.map(deviceCard):[card(p(tr('暂无移除记录')))])));
  return panel;
}
async function confirmNewPeriod(){
  const status=el('p',{role:'status'},tr('正在核对套餐资格…'));
  const cancel=action(tr('取消'),()=>dialog.close());
  const confirm=action(tr('确认开启'),()=>dialog.close('confirm'));
  confirm.className='primary';
  confirm.disabled=true;
  const details=box('period-quote');
  const dialog=el('dialog',{'aria-labelledby':'period-title'},
    el('h2',{id:'period-title'},tr('开启下一周期')),
    p(tr('确认后将立即重置流量，并扣除当前周期剩余的订阅时长。')),
    status,details,buttons(cancel,confirm));
  let quote=null;
  const closed=new Promise(resolve=>dialog.addEventListener('close',()=>{
    dialog.remove();
    resolve(dialog.returnValue==='confirm'?quote:null);
  },{once:true}));
  document.body.append(dialog);
  dialog.showModal();
  get('user/getSubscribe',null,true).then(subscription=>{
    if(!dialog.open)return;
    const preview=subscription.new_period;
    if(preview?.eligible!==true||![preview.reset_at,preview.current_expires_at,preview.new_expires_at,preview.deduct_seconds].every(Number.isFinite)){
      status.textContent=preview?.message||tr('当前无法提前开启周期');
      cancel.textContent=tr('关闭');
      return;
    }
    const minutes=Math.ceil(preview.deduct_seconds/60);
    const duration=tr('{days} 天 {hours} 小时 {minutes} 分钟').replace('{days}',Math.floor(minutes/1440)).replace('{hours}',Math.floor(minutes/60)%24).replace('{minutes}',minutes%60);
    details.append(line(tr('预计扣除时长'),duration),line(tr('开启后到期时间'),new Date(preview.new_expires_at*1000).toLocaleString(locale)));
    status.hidden=true;
    quote=preview;
    confirm.disabled=false;
  }).catch(error=>{
    if(dialog.open){status.textContent=error.message;cancel.textContent=tr('关闭')}
  });
  return closed;
}
function ask(text){
  return new Promise(resolve=>{
    const d=el('dialog',{},p(text),buttons(action(tr('取消'),()=>d.close()),action(tr('确认'),()=>d.close('ok'))));
    d.onclose=()=>{resolve(d.returnValue==='ok');d.remove()};document.body.append(d);d.showModal();
  });
}
function headerPreferences(){
  document.querySelector('.site-brand span').textContent=tr('快猫');
  const host=document.querySelector('#preferences');
  let opened=null;
  function close(restore=false){
    if(!opened)return;
    const {trigger,panel}=opened;opened=null;panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(restore)trigger.focus();
  }
  function picker(label,glyph,options,current,save){
    const trigger=el('button',{type:'button',class:'preference-control','aria-label':label,title:label,'aria-expanded':'false'},icon(glyph));
    const panel=el('div',{class:'pref-list',hidden:'',role:'group','aria-label':label});
    for(const [value,text] of options){
      const choice=el('button',{type:'button','aria-pressed':String(value===current)},text);
      choice.onclick=()=>{for(const b of panel.children)b.setAttribute('aria-pressed',String(b===choice));close(true);save(value)};
      panel.append(choice);
    }
    trigger.onclick=()=>{const was=opened?.trigger===trigger;close();if(was)return;opened={trigger,panel};panel.hidden=false;trigger.setAttribute('aria-expanded','true');panel.querySelector('[aria-pressed=true]').focus()};
    return box('pref-picker',trigger,panel);
  }
  host.replaceChildren(picker(tr('语言'),'language',[['zh-CN',tr('简体中文')],['en-US','English']],locale,value=>{localStorage.setItem('fc.web.locale',value);location.reload()}),
    picker(tr('主题'),'brightness_6_outlined',[['system',tr('跟随系统')],['light',tr('浅色')],['dark',tr('深色')]],preference(),value=>{localStorage.setItem('fc.web.mode',value);appearance()}));
  document.addEventListener('pointerdown',e=>{if(!host.contains(e.target))close()});
  document.addEventListener('focusin',e=>{if(!host.contains(e.target))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.preventDefault();close(true)}});
  window.addEventListener('hashchange',()=>close());
}
async function about(){
  const site=await get('guest/comm/config'),tos=webUrl(site.tos_url);
  return card(h(site.app_name||'FastCat'),p(site.app_description||''),tos?el('a',{href:tos.href,target:'_blank',rel:'noopener noreferrer'},tr('服务条款')):null);
}

function scriptReady(url){
  return new Promise((resolve,reject)=>{
    const script=el('script',{src:url,async:''});script.onload=resolve;script.onerror=()=>{script.remove();reject(Error(tr('服务加载失败，请重试')))};document.head.append(script);
  });
}
let captchaScript;
async function auth(page){
  const cfg=await get('guest/comm/config');
  const login=page==='login',register=page==='register',forgot=page==='forget';
  const needsCode=forgot||(register&&Number(cfg.is_email_verify));
  const needsCaptcha=!login&&Number(cfg.is_recaptcha);
  const shell=box('auth-shell'),f=el('form',{class:'auth-form'});
  const intro=p(login?pages.login:register?tr('填写以下信息注册新账号'):tr('输入账号邮箱，以接收重置验证码。'));
  const title=login?(cfg.app_name||tr('快猫')):register?tr('创建账号'):tr('找回密码');
  const back=link(login?'index':'login','','auth-back');
  back.setAttribute('aria-label',tr('返回'));back.append(icon('arrow_back'));
  shell.append(back,box('auth-heading',login?el('img',{src:brandLogo.src,alt:'',width:64,height:64}):null,el('h1',{},title),intro),f);
  const error=el('p',{class:'auth-error',role:'alert'}),notice=el('p',{class:'auth-notice',role:'status'});
  const submit=el('button',{type:'submit',class:'primary auth-submit'},pages[page]);
  const fields={};
  function field(name,label,glyph,type,autocomplete,required=true){
    const input=el('input',{id:'auth-'+name,name,type,autocomplete,required:required?'':null,placeholder:label});
    const control=box('auth-control',icon(glyph),input);
    const row=box('auth-field',el('label',{for:input.id},label),control);
    if(type==='password'){
      const toggle=el('button',{type:'button',class:'auth-eye','aria-label':tr('显示密码'),'aria-pressed':'false'},icon('visibility_outlined'));
      toggle.onclick=()=>{
        const show=input.type==='password';
        input.type=show?'text':'password';toggle.replaceChildren(icon(show?'visibility_off_outlined':'visibility_outlined'));
        toggle.setAttribute('aria-label',tr(show?'隐藏密码':'显示密码'));toggle.setAttribute('aria-pressed',String(show));
      };
      control.append(toggle);
    }
    fields[name]={input,control,row};f.append(row);return input;
  }
  const email=field('email',tr('邮箱'),'email_outlined','email',login?'username':'email');
  email.autocapitalize='none';email.spellcheck=false;
  const suffixes=register&&Array.isArray(cfg.email_whitelist_suffix)?cfg.email_whitelist_suffix.map(v=>v.trim().replace(/^@/,'')).filter(Boolean):[];
  let suffix;
  if(suffixes.length){
    email.type='text';email.pattern='[^@\\s]+';email.placeholder=tr('邮箱前缀');
    suffix=el('select',{'aria-label':tr('邮箱后缀')},...suffixes.map(v=>el('option',{value:v},'@'+v)));
    fields.email.control.append(suffix);
  }
  const address=()=>email.value.trim()+(suffix?'@'+suffix.value:'');
  const makeCode=()=>{
    const input=field('email_code',tr('邮箱验证码'),'verified_user_outlined','text','one-time-code');
    input.inputMode='numeric';return input;
  };
  if(forgot)makeCode();
  const password=field('password',tr(forgot?'新密码':'密码'),'lock_outline','password',login?'current-password':'new-password');
  const remember=el('input',{type:'checkbox',id:'remember-login'});
  if(login){
    try{
      const saved=JSON.parse(localStorage.getItem('fc.web.remembered-login')||'null');
      if(saved&&typeof saved.email==='string'&&typeof saved.password==='string'){
        email.value=saved.email;password.value=saved.password;remember.checked=true;
      }
    }catch{localStorage.removeItem('fc.web.remembered-login')}
    remember.onchange=()=>{if(!remember.checked)localStorage.removeItem('fc.web.remembered-login')};
    f.append(box('auth-options',el('label',{class:'terms remember-login',for:'remember-login'},remember,tr('记住密码')),link('forget',tr('找回密码'),'')));
  }
  let repeat;
  if(!login){password.minLength=8;repeat=field('repeat',tr('确认密码'),'lock_outline','password','new-password')}
  if(register&&needsCode)makeCode();
  if(register){
    const required=Boolean(Number(cfg.is_invite_force));
    field('invite_code',tr(required?'邀请码':'邀请码（选填）'),'card_giftcard_outlined','text','off',required).value=new URLSearchParams(location.hash.split('?')[1]).get('code')||'';
    const tos=webUrl(cfg.tos_url);
    if(tos)f.append(el('label',{class:'terms'},el('input',{type:'checkbox',required:''}),tr('我已阅读并同意'),el('a',{href:tos.href,target:'_blank',rel:'noopener noreferrer'},tr('服务条款'))));
  }
  let widget=null;
  const captchaBox=box('captcha');
  if(needsCaptcha){
    f.append(captchaBox);
    setTimeout(async()=>{try{
      if(!captchaScript)captchaScript=scriptReady('https://www.google.com/recaptcha/api.js?render=explicit').catch(e=>{captchaScript=null;throw e});
      await captchaScript;window.grecaptcha.ready(()=>{if(captchaBox.isConnected)widget=window.grecaptcha.render(captchaBox,{sitekey:cfg.recaptcha_site_key})});
    }catch(e){error.textContent=e.message}},0);
  }
  function captcha(){
    if(!needsCaptcha)return {};
    const token=widget!=null&&window.grecaptcha?.getResponse(widget);
    if(!token)throw Error(tr('请完成人机验证'));return {recaptcha_data:token};
  }
  let resetting=false,sending=false,cooldown=0;
  const send=el('button',{type:'button',class:'auth-send'},tr('发送验证码'));
  const change=el('button',{type:'button',class:'auth-text'},tr('更换邮箱'));
  function updateStep(){
    if(!forgot)return;
    for(const [key,{input,row}] of Object.entries(fields)){
      const visible=key==='email'?!resetting:resetting;
      row.hidden=!visible;input.disabled=!visible;
    }
    captchaBox.hidden=resetting;submit.disabled=false;submit.textContent=resetting?pages.forget:tr('发送验证码');
    intro.textContent=resetting?tr('验证码已发送至 {email}').replace('{email}',address()):tr('输入账号邮箱，以接收重置验证码。');
    change.hidden=!resetting;updateSend();
  }
  function updateSend(){
    const remaining=Math.max(0,Math.ceil((cooldown-Date.now())/1000));
    send.textContent=remaining?remaining+' s':tr('发送验证码');
    send.disabled=sending||remaining>0;
    if(forgot&&!resetting){submit.disabled=send.disabled;submit.textContent=send.textContent}
  }
  async function sendCode(){
    if(sending||Date.now()<cooldown||!email.reportValidity())return;
    const recipient=address();
    email.readOnly=true;if(suffix)suffix.disabled=true;
    sending=true;updateSend();error.textContent='';notice.textContent='';
    try{
      await post('passport/comm/sendEmailVerify',{email:recipient,isforget:forgot?1:0,...captcha()});
      cooldown=Date.now()+60000;
      if(forgot){resetting=true;updateStep()}else notice.textContent=tr('验证码已发送至 {email}').replace('{email}',address());
      fields.email_code.input.focus();
      const timer=setInterval(()=>{updateSend();if(Date.now()>=cooldown||!f.isConnected)clearInterval(timer)},500);
    }catch(e){error.textContent=e.message}
    finally{email.readOnly=false;if(suffix)suffix.disabled=false;sending=false;updateSend();if(widget!=null)window.grecaptcha.reset(widget)}
  }
  if(register&&needsCode){fields.email_code.control.append(send);send.onclick=sendCode}
  if(forgot){change.onclick=()=>{resetting=false;fields.email_code.input.value='';error.textContent='';notice.textContent='';updateStep();email.focus()};updateStep()}
  if(login&&takeExpiryNotice())notice.textContent=tr('登录已过期，请重新登录');
  f.append(notice,error,submit);
  if(forgot)f.append(change);
  f.onsubmit=async e=>{
    e.preventDefault();if(submit.disabled)return;
    if(forgot&&!resetting){await sendCode();return}
    error.textContent='';notice.textContent='';submit.disabled=true;submit.setAttribute('aria-busy','true');
    try{
      if(repeat&&password.value!==repeat.value){repeat.focus();throw Error(tr('请确认两次新密码一致且至少 8 位'))}
      const data={email:address(),password:password.value};
      if(needsCode)data.email_code=fields.email_code.input.value.trim();
      if(register){data.invite_code=fields.invite_code.input.value.trim();Object.assign(data,captcha())}
      const result=await post('passport/auth/'+page,data);
      if(login&&result?.auth_data){
        if(remember.checked)localStorage.setItem('fc.web.remembered-login',JSON.stringify({email:data.email,password:data.password}));
        else localStorage.removeItem('fc.web.remembered-login');
      }
      if(result?.auth_data){sessionStorage.setItem('fc.web.auth',result.auth_data);sessionStorage.removeItem('fc.chat.scope');window.dispatchEvent(new Event('fc:session'));go('dashboard')}else go('login');
    }catch(e){error.textContent=e.message}finally{submit.disabled=false;submit.removeAttribute('aria-busy');if(widget!=null)window.grecaptcha.reset(widget)}
  };
  shell.append(box('auth-footer',...(login?[link('register',tr('注册账号'),'')]:
    [el('span',{},tr(register?'已有账号？':'想起密码了？')),link('login',tr('返回登录'),'')])));
  return shell;
}
const routes={index:landing,profile,traffic,docs,article:docs,gift,coupons,transfer:()=>commission(false),withdraw:()=>commission(true),about,dashboard:home,shop,plan:confirmPlan,orders,order,invite,tickets,ticket:tickets,newticket:newTicket,account,wallet,devices};
function parentPage(page){if(roots.includes(page))return page;if(['plan','coupons'].includes(page))return 'shop';if(['transfer','withdraw'].includes(page))return 'invite';return 'account'}
let revision=0,renderedView='';
async function render(){
  const current=++revision;
  const [raw,id]=location.hash.split('?')[0].replace(/^#\/?/,'').split('/');
  const page=!raw?(sessionStorage.getItem('fc.web.auth')?'dashboard':'index'):raw==='mine'?'account':Object.hasOwn(pages,raw)?raw:'dashboard';
  if(page==='index'&&Number(theme.enable_landing_page)===0){location.replace(sessionStorage.getItem('fc.web.auth')?'#/dashboard':'#/login');return}
  if(raw==='tools'){location.replace('#/account');return}
  if(raw==='payment'){
    invalidate();
    const trade=new URLSearchParams(location.hash.split('?')[1]).get('trade_no');
    location.replace(trade?'#/order/'+encodeURIComponent(trade):'#/orders');return;
  }
  const guest=['login','register','forget'].includes(page);
  if(page!=='index'&&!guest&&!sessionStorage.getItem('fc.web.auth')){go('login');return}
  if(page==='login')document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  else document.querySelector('dialog.mine-editor')?.close();
  document.body.classList.toggle('landing-page',page==='index');
  document.body.classList.toggle('auth-page',guest);
  if(screen.dataset.page!==page)window.scrollTo(0,0);
  screen.dataset.page=page;
  heading.replaceChildren(...(guest||roots.includes(page)?[]:[action(tr('返回'),()=>{if(history.state?.fcNav)history.back();else go(['ticket','newticket'].includes(page)?'tickets':parentPage(page))})]),page==='account'?tr('个人中心'):pages[page]);
  const tool=document.querySelector('#page-action');
  tool.hidden=!roots.includes(page)||page==='account';
  tool.replaceChildren(icon('refresh'));
  tool.setAttribute('aria-label',tr('刷新'));
  tool.onclick=()=>{invalidate();return render()};
  document.title=pages[page]+' · '+siteName;
  document.querySelector('#shop-coupons')?.remove();
  if(page==='shop'){
    const entry=link('coupons','', 'coupon-entry');
    entry.id='shop-coupons';entry.setAttribute('aria-label',tr('我的优惠券'));entry.title=tr('我的优惠券');
    entry.append(icon('confirmation_number_outlined'));tool.before(entry);
  }
  nav.replaceChildren(...(guest||page==='index'?[]:roots.map(k=>{const selected=k===parentPage(page),names={dashboard:['home_outlined','home'],shop:['shopping_bag_outlined','shopping_bag'],invite:['group_add_outlined','group_add'],account:['person_outline','person']};const a=link(k,pages[k],'');a.prepend(icon(names[k][Number(selected)]));if(selected)a.setAttribute('aria-current','page');return a})));
  const view=JSON.stringify([location.hash,sessionStorage.getItem('fc.web.auth'),locale]);
  const retained=renderedView===view;
  screen.querySelector(':scope > .load-error')?.remove();
  if(!retained){renderedView='';screen.replaceChildren(box('skeleton',p(tr('正在加载…'))))}
  try{const content=guest?await auth(page):await routes[page](decodeURIComponent(id||''));
    if(revision===current){screen.replaceChildren(...[content].flat().filter(Boolean));renderedView=view}
  }catch(e){
    if(revision!==current||e.sessionExpired)return;
    const retry=action(tr('重试'),()=>{invalidate();return render()});
    const failure=box('load-error',p(e.message),page==='account'||page==='profile'?buttons(retry,logoutButton()):retry);
    if(retained)screen.prepend(failure);else screen.replaceChildren(failure);
  }
}
const preference=()=>localStorage.getItem('fc.web.mode')||theme.default_theme||'system';
const system=matchMedia('(prefers-color-scheme:dark)');
function appearance(){
  const mode=preference(),dark=mode==='system'?system.matches:mode==='dark';
  if(/^#[0-9a-f]{6}$/i.test(theme.primary_color)){
    const root=document.documentElement.style;
    const rgb=theme.primary_color.slice(1).match(/../g).map(x=>parseInt(x,16));
    const luminance=values=>values.reduce((sum,n,i)=>{
      const c=n/255;
      return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
    },0);
    const tone=dark?rgb.map(n=>n*.52+255*.48):rgb;
    root.setProperty('--on-brand',luminance(tone)>.179?'#000':'#fff');
    root.setProperty('--brand','rgb('+tone.join(',')+')');
    const background=luminance(dark?[29,32,40]:[246,248,252]);
    while((Math.max(background,luminance(tone))+.05)/(Math.min(background,luminance(tone))+.05)<4.5){
      tone.forEach((n,i)=>tone[i]=dark?n*.9+25.5:n*.9);
    }
    root.setProperty('--primary','rgb('+tone.join(',')+')');
    root.setProperty('--soft','color-mix(in srgb,var(--primary) 12%,var(--surface))');
  }
  document.documentElement.dataset.mode=dark?'dark':'light';
  document.querySelectorAll('iframe.rich-text').forEach(frame=>{if(frame.contentDocument)frame.contentDocument.documentElement.classList.toggle('dark-theme',dark)});
  const glyph=document.querySelector('#preferences .pref-picker:last-child .preference-control .material');
  if(glyph)glyph.replaceWith(icon(mode==='system'?'brightness_6_outlined':dark?'dark_mode_outlined':'light_mode_outlined'));
}
const brandLogo=document.querySelector('.site-brand img');
document.querySelector('.site-brand span').textContent=siteName;
if(Number(theme.show_logo)===0)brandLogo.remove();
else if(siteLogo&&webUrl(siteLogo))brandLogo.src=siteLogo;
function chatBrowser(ua){
  // Embedded and Chromium-based browsers also include Chrome/Safari tokens.
  for(const [name,pattern] of [
    ['WeChat',/MicroMessenger\/([\d.]+)/i],
    ['Edge',/Edg(?:e|A|iOS)?\/([\d.]+)/i],
    ['Opera',/OP(?:R|iOS)\/([\d.]+)/i],
    ['Samsung Internet',/SamsungBrowser\/([\d.]+)/i],
    ['Firefox',/(?:Firefox|FxiOS)\/([\d.]+)/i],
    ['Android WebView',/; wv\).*Chrome\/([\d.]+)/i],
    ['Chrome',/(?:Chrome|CriOS)\/([\d.]+)/i],
    ['Safari',/Version\/([\d.]+).*Safari\//i]
  ]){
    const match=ua.match(pattern);
    if(match)return name+' '+match[1];
  }
}
function chatProfile(user,sub){
  const profile={};
  const numeric=value=>(typeof value==='number'||typeof value==='string'&&value.trim()!=='')&&Number.isFinite(Number(value));
  const ua=navigator.userAgent;
  const os=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'iOS':
    /Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Macintosh/.test(ua)?'macOS':
    /CrOS/.test(ua)?'ChromeOS':/Linux/.test(ua)?'Linux':undefined;
  // Explicit allowlist: never forward credentials or the subscription URL.
  const fields={
    os,client_version:chatBrowser(ua),plan_name:sub?.plan?.name,
    user_ip:user.user_ip??user.ip,user_ip_region:user.user_ip_region??user.ip_region,
    user_ip_isp:user.user_ip_isp??user.ip_isp
  };
  for(const [key,value] of Object.entries(fields)){
    if(typeof value==='string'&&value.trim())profile[key]=value.trim();
  }
  const expiry=sub?.expired_at??user.expired_at;
  if(numeric(expiry)&&expiry>0){
    const time=new Date(Number(expiry)*1000);
    if(Number.isFinite(time.getTime()))profile.plan_expired_at=time.toISOString();
  }
  if(numeric(sub?.u)&&numeric(sub?.d))profile.traffic_used=gb(Number(sub.u)+Number(sub.d));
  const total=sub?.transfer_enable??user.transfer_enable;
  if(numeric(total))profile.traffic_total=gb(total);
  if(numeric(sub?.reset_day)&&sub.reset_day>=0)profile.traffic_reset_days_left=Number(sub.reset_day);
  if(numeric(user.balance))profile.wallet_balance=money(user.balance);
  if(numeric(user.commission_balance))profile.commission_balance=money(user.commission_balance);
  return profile;
}
// The embed script forwards data-visitor on every appearance update.
function bindChatVisitor(script,frame,url){
  const launcher=frame.getRootNode().querySelector('button[aria-expanded]');
  if(!launcher)return;
  let defaults={};
  try{defaults=JSON.parse(script.dataset.visitor||'{}')}catch{}
  const {email,autoStart,...visitor}=defaults||{};
  if(visitor.profile)delete visitor.profile.browser;
  const opened=()=>launcher.getAttribute('aria-expanded')==='true';
  let ready=false,generation=0;
  async function identify(avatarChanged=false){
    const token=sessionStorage.getItem('fc.web.auth');
    if(!ready||!token||(!opened()&&!(avatarChanged&&script.dataset.email)))return;
    const current=++generation;
    try{
      const [user,sub]=await Promise.all([
        get('user/info',null,true),get('user/getSubscribe').catch(()=>null)
      ]);
      if(current!==generation||(!opened()&&!avatarChanged)||token!==sessionStorage.getItem('fc.web.auth'))return;
      const address=user?.email?.trim();
      if(!address)return;
      const profile={...visitor.profile,...chatProfile(user,sub)};
      // The embedding origin is already authorized by the web channel.
      const image=user.custom_avatar_url && location.protocol==='https:'
        ? new URL(user.custom_avatar_url,location.origin).href
        : user.public_avatar_url||user.avatar_url;
      if(image?.startsWith('https://')&&image.length<=500){
        profile.custom={...profile.custom,avatar_url:image};
      }
      const payload=JSON.stringify({...visitor,profile,autoStart:true});
      if(script.dataset.email!==address)script.dataset.email=address;
      if(script.dataset.visitor!==payload)script.dataset.visitor=payload;
    }catch(error){
      if(!error.sessionExpired&&current===generation&&opened())modal(tr('操作失败'),error.message);
    }
  }
  function reset(){
    generation++;
    ready=false;
    delete script.dataset.email;
    script.dataset.visitor=JSON.stringify(visitor);
    if(opened())launcher.click();
    let scope='guest';
    if(sessionStorage.getItem('fc.web.auth')){
      scope=sessionStorage.getItem('fc.chat.scope')||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      sessionStorage.setItem('fc.chat.scope',scope);
    }
    url.searchParams.set('sessionScope',scope);
    frame.referrerPolicy='origin';
    frame.src=url.href;
  }
  frame.addEventListener('load',()=>{ready=true;identify()});
  let wasOpen=opened();
  new MutationObserver(()=>{
    const isOpen=opened();
    if(isOpen&&!wasOpen)identify();
    wasOpen=isOpen;
  }).observe(launcher,{attributes:true,attributeFilter:['aria-expanded']});
  window.addEventListener('fc:avatar',()=>identify(true));
  window.addEventListener('fc:session',reset);
  reset();
}
// Footer widgets load asynchronously and own their inline position.
function fitFooterChat(footer){
  const sources=[...footer.querySelectorAll('script[src][data-app-key]')]
    .filter(script=>new URL(script.src).pathname.endsWith('/embed.js'));
  if(!sources.length)return;
  const menu=nav.closest('aside');
  const measure=()=>{
    const bottomBar=screen.querySelector('.checkout-bar:not(:empty)')||menu;
    const top=bottomBar.getBoundingClientRect().top;
    document.documentElement.style.setProperty('--chat-clearance',Math.max(0,innerHeight-top-8)+'px');
  };
  const layout=new ResizeObserver(measure);
  layout.observe(menu);
  let checkout;
  const refresh=()=>{
    const next=screen.querySelector('.checkout-bar');
    if(next!==checkout){
      if(checkout)layout.unobserve(checkout);
      checkout=next;
      if(checkout)layout.observe(checkout);
    }
    measure();
  };
  const widgets=new MutationObserver(()=>{
    for(const host of document.body.children){
      const frame=host.shadowRoot?.querySelector('iframe[src]');
      if(!frame||host.classList.contains('footer-chat'))continue;
      const url=new URL(frame.src);
      if(url.pathname!=='/widget')continue;
      const script=sources.find(s=>new URL(s.src).origin===url.origin&&s.dataset.appKey===url.searchParams.get('appKey'));
      if(!script)continue;
      bindChatVisitor(script,frame,url);
      host.classList.add('footer-chat');
      frame.style.maxHeight='var(--chat-window-limit, none)';
    }
  });
  widgets.observe(document.body,{childList:true});
  new MutationObserver(refresh).observe(screen,{childList:true,subtree:true});
  window.addEventListener('resize',refresh);
  refresh();
}
if(theme.custom_html){
  const footer=el('footer',{});document.body.append(footer);
  const range=document.createRange();range.selectNodeContents(footer);
  const fragment=range.createContextualFragment(theme.custom_html);
  fitFooterChat(fragment);
  footer.append(fragment);
}
headerPreferences();
system.addEventListener('change',appearance);appearance();window.addEventListener('hashchange',e=>{if(new URL(e.oldURL).origin===location.origin)history.replaceState({fcNav:true},'');render()});render();
