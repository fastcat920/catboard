let markdown;
const elements=new Set('a abbr article aside b blockquote br caption center code col colgroup dd del details div dl dt em figcaption figure font h1 h2 h3 h4 h5 h6 hr i img kbd li main mark ol p pre s section small span strong style sub summary sup table tbody td th thead tfoot tr u ul'.split(' '));
const attributes=new Set('id class style title alt align color size face width height colspan rowspan start reversed open dir lang'.split(' '));
const baseStyle=`
:root{color-scheme:light;--ink:#191c21;--muted:#656977;--code:#f4f4f4;--line:#ddd;--link:#2a4d94}
:root.dark-theme{color-scheme:dark;--ink:#e5eafa;--muted:#aab8cd;--code:#2d3038;--line:#454956;--link:#b0c6ff}
*{box-sizing:border-box}html,body{margin:0}body{display:flow-root;color:var(--ink);font:15px/1.7 system-ui,sans-serif;overflow-wrap:anywhere}
body.document{max-width:72ch;margin-inline:auto;line-height:1.85}body.document img{border-radius:12px}body.document li+li{margin-top:6px}
body.plan{font-size:14px;line-height:1.5;color:var(--muted);padding:0 4px}body.plan :is(b,strong){font-weight:500}body.plan.markdown>p{text-align:center}
body.plan>:is(ul,ol),body.plan .v2board-plan-features{width:fit-content;max-width:100%;margin-inline:auto;text-align:left}
p{margin:8px 0}h1,h2,h3,h4,h5,h6{line-height:1.35;margin:20px 0 8px}ul,ol{padding-inline-start:24px}li>p{margin:4px 0}
pre{padding:12px;border-radius:6px;overflow:auto}pre,code,th{background:var(--code)}code{font-size:.92em}pre code{white-space:pre}
blockquote{border-inline-start:4px solid var(--link);padding-inline-start:16px;margin-inline:0}a{color:var(--link)}
img{max-width:100%;height:auto}table{border-collapse:collapse;width:100%}th,td{border:1px solid var(--line);padding:8px;text-align:start}
body>:first-child{margin-top:0}body>:last-child{margin-bottom:0}
`;

export async function richText(content,title,kind){
  const rawPlan=kind==='plan' && /<[a-z][^>]*>/i.test(content);
  if(!rawPlan&&!markdown){
    await import('./markdown-it.js?v=70fe17bd06c7fa81');
    markdown??=globalThis.markdownit({html:true,breaks:true,linkify:true});
  }
  const template=document.createElement('template');
  template.innerHTML=rawPlan?content:markdown.render(content||'');
  const origin=document.querySelector('meta[name="content-origin"]')?.content||location.origin;
  for(const node of template.content.querySelectorAll('*')){
    if(!elements.has(node.localName)){node.remove();continue}
    for(const attr of [...node.attributes]){
      if(attributes.has(attr.name))continue;
      node.removeAttribute(attr.name);
      if(!((node.localName==='a'&&attr.name==='href')||(node.localName==='img'&&attr.name==='src')))continue;
      if(node.localName==='a'&&attr.value.startsWith('#')){node.setAttribute('href',attr.value);continue}
      let url;
      try{url=new URL(attr.value,origin)}catch{continue}
      if(!['http:','https:'].includes(url.protocol))continue;
      node.setAttribute(attr.name,url.href);
      if(node.localName==='a'){node.target='_blank';node.rel='noopener noreferrer'}
    }
  }
  const first=template.content.firstElementChild;
  if(kind==='document'&&first?.matches('h1')&&first.textContent.trim()===title?.trim())first.remove();

  // Isolate author styles from the panel. Only the parent measures the content.
  const frame=document.createElement('iframe');
  frame.className='rich-text';frame.title=title||'';
  frame.setAttribute('sandbox','allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  frame.referrerPolicy='no-referrer';
  frame.onload=()=>{
    const doc=frame.contentDocument;
    if(!doc?.body)return;
    doc.documentElement.classList.toggle('dark-theme',document.documentElement.dataset.mode==='dark');
    const measure=()=>{frame.style.height=Math.ceil(doc.body.getBoundingClientRect().height)+'px'};
    const observer=new ResizeObserver(measure);
    observer.observe(doc.body);measure();
    frame.contentWindow.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
  };
  frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src https: http: data:; form-action \'none\'; base-uri \'none\'"><meta name="referrer" content="no-referrer"><style>'+baseStyle+'</style></head><body class="'+kind+(rawPlan?'':' markdown')+'">'+template.innerHTML+'</body></html>';
  return frame;
}
