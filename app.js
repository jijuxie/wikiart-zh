'use strict';
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
const main=$('#content'),query=$('#query'),dialog=$('#dialog'),index=new Map(ATLAS.map(d=>[d.id,d]));
const E=EDITION,names={[E.src]:E.brand},labels={[E.src]:E.title};
const paths={
search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3.5M14 9.5C15 7.5 16 6 18 6h3m-3-3 3 3-3 3"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/>',
down:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',up:'<path d="m5 11 7-7 7 7M12 4v16"/>',next:'<path d="M3 12h18m-7-7 7 7-7 7"/>',back:'<path d="M21 12H3m7-7-7 7 7 7"/>',out:'<path d="M5 19 19 5M5 5h14v14"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',
bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/>',
tiles:'<g fill="currentColor" stroke="none"><rect x="3" y="3" width="7.6" height="7.6" rx="1.2"/><rect x="13.4" y="3" width="7.6" height="7.6" rx="1.2"/><rect x="3" y="13.4" width="7.6" height="7.6" rx="1.2"/><rect x="13.4" y="13.4" width="7.6" height="7.6" rx="1.2"/></g>',
list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.7M3 12h.7M3 19h.7"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/>',sort:'<path d="M4 6h16M4 12h11M4 18h7"/>',filter:'<path d="M3 7h4m4 0h10M3 17h9m4 0h5"/><circle cx="9" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>'};
const ico=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[n]||'')+'</svg>';
$$('[data-ico]').forEach(e=>e.innerHTML=ico(e.dataset.ico));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cnt=n=>Number(n||0).toLocaleString('en-US');
const text=v=>esc(String(v||'').replace(/\[\[(?:File|Image|文件|图像|圖片|图片)[:：][^\]]*?\]\]/gi,'').replace(/\]\]/g,'')).replace(/\n\n+/g,'\n\n');
const external=(u,name,cls='')=>/^https?:\/\//i.test(u||'')?'<a class="'+cls+'" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>':'';
let drawings=Object.create(null);
const local=f=>drawings[f]?'data:image/'+(f.endsWith('.svg')?'svg+xml':'webp')+';base64,'+drawings[f]:encodeURIComponent(f);
const jump=(id,body,cls='')=>'<a class="'+cls+'" data-link="'+id+'" href="#/read/'+id+'">'+body+'</a>';
function store(k,v){try{localStorage.setItem(E.repo+'-1-'+k,JSON.stringify(v))}catch{}}
function recall(k,v){try{return JSON.parse(localStorage.getItem(E.repo+'-1-'+k))??v}catch{return v}}
let saved=new Set(recall('saved',[])),mode=recall('mode','tiles'),lang=recall('lang','zh'),heroN=0,active='',here=null,pageData=null,openView=null,renderNo=0,observer,toastTimer,searchTimer,returnTo='',returnY=0,mediaLimit=18,mediaIds=[],showAlert=new Set();
const norm=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\s_\-.'’·]/g,'');
const tag=d=>d.src==='cari'?d.era:d.group;
ATLAS.forEach(d=>{d.find=norm([d.t,d.z,d.group,d.era,d.aliases?.join(' '),d.tags?.join(' '),names[d.src],labels[d.src]].filter(Boolean).join(' '))})
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('live');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('live'),1800)}
function saveBtn(id,wide=false){let ok=saved.has(id),t=ok?'取消收藏':'收藏';return '<button data-save="'+id+'" title="'+t+'" aria-label="'+t+' '+esc(index.get(id).z)+'" aria-pressed="'+ok+'" class="'+(wide?'btn ':'')+'save '+(ok?'active':'')+'">'+ico('bookmark')+(wide?(ok?'已收藏':'收藏'):'')+'</button>'}
function save(id){let yes=saved.has(id);if(yes)saved.delete(id);else saved.add(id);store('saved',[...saved]);count();$$('[data-save="'+id+'"]').forEach(e=>e.outerHTML=saveBtn(id,e.classList.contains('btn')));toast(yes?'已移出收藏':'已加入我的收藏');if(!here&&active==='saved')list()}
function count(){$('#count').textContent=saved.size||''}
const heroItems=E.hero;
function hero(){
 let [id,n,c,p]=heroItems[heroN],d=index.get(id);
 return '<div class="heroimg"><img src="'+local(n)+'" alt="" style="--pos:'+p+'"></div><div class="herobody"><div class="kicker">精选风格　/　'+names[d.src]+'</div>'+jump(id,'<h1>'+esc(d.z)+'</h1>')+'<p class="heroeng">'+esc(d.t)+'</p>'+jump(id,'阅读条目 '+ico('next'),'btn')+'</div><span class="credit">'+esc(c)+'</span><div class="slider"><span>0'+(heroN+1)+'　/　0'+heroItems.length+'</span><button aria-label="上一个精选" data-slide="-1">'+ico('left')+'</button><button aria-label="下一个精选" data-slide="1">'+ico('right')+'</button></div>'
}
const picks=["w-impressionism","w-ukiyo-e","w-art-nouveau-modern","w-romanticism","w-post-impressionism","w-early-christian","w-mozarabic","w-medieval-art","w-proto-renaissance","w-early-renaissance","w-high-renaissance","w-mannerism-late-renaissance","w-northern-renaissance","w-renaissance","w-baroque","w-tenebrism","w-rococo","w-classicism","w-academicism","w-orientalism","w-costumbrismo","w-biedermeier","w-neo-rococo","w-luminism","w-realism","w-american-realism","w-naturalism","w-na-ve-art-primitivism","w-social-realism","w-symbolism","w-tonalism","w-magic-realism","w-pointillism","w-divisionism","w-abstract-art","w-japonism","w-verism","w-art-deco","w-cloisonnism","w-synthetism","w-intimism","w-fauvism","w-muralism","w-pictorialism","w-expressionism","w-neo-romanticism","w-abstract-expressionism","w-cubism","w-suprematism","w-neo-byzantine","w-spectralism","w-modernismo","w-analytical-realism","w-outsider-art","w-art-brut","w-neoplasticism","w-neo-impressionism","w-gongbi","w-ink-and-wash-painting","w-joseon-dynasty","w-shin-hanga","w-s-saku-hanga","w-suiboku-ga-0","w-yamato-e","w-kano-school","w-nanga-bunjinga","w-nihonga","w-abbasid-period","w-mughal","w-safavid-period","w-documentary-photography"];
const order=new Map(picks.map((id,i)=>[id,i]));

ATLAS.forEach((d,i)=>{if(!order.has(d.id))order.set(d.id,1000+i)});
function parse(){
 const [route,params]=location.hash.slice(2).split('?'),[tab,id]=route.split('/'),p=new URLSearchParams(params||'');
 return {tab:tab||'all',id,src:'all',sort:p.get('sort')||'curated',g:p.get('g')||'',q:p.get('q')||'',scope:['works','body'].includes(p.get('scope'))?p.get('scope'):'',p:Math.max(1,Math.floor(+p.get('p'))||1)}
}
function url(v){
 let p=new URLSearchParams();for(let [k,x] of Object.entries(v))if(x&&k!=='tab'&&k!=='id'&&!(k==='src'&&x==='all')&&!(k==='p'&&x===1)&&!(k==='sort'&&x==='curated'))p.set(k,x)
 return '#/'+(v.tab==='all'?'':v.tab)+(String(p)?'?'+p:'')
}
function change(v,replace=false,keep=false){let old=scrollY,link=url(v);if(replace)history.replaceState(null,'',link);else history.pushState(null,'',link);route(keep?old:0)}
function update(part,keep=false){let v=parse();change({...v,p:1,...part},false,keep)}
function fallback(d){return ico(d.warning?'lock':'image')+'<span>'+(d.warning?'含内容提示':'文字条目')+'</span>'}
function tile(d,isList){
 let pic='<div class="pic '+(!d.pic?'emptyimg':'')+'">'+(d.pic?'<img src="'+local(d.pic)+'" alt="" loading="lazy" decoding="async">':fallback(d))+(!isList?'<span class="src">'+esc(d.group)+'</span>':'')+'</div>';
 let info='<h2>'+esc(d.z)+'</h2><span class="en" lang="en">'+esc(d.t)+'</span>';
 if(isList)return '<article class="listing">'+jump(d.id,pic+'<div>'+info+'</div><div class="meta"><div>'+names[d.src]+'<small>'+esc(d.group)+'</small></div></div>')+saveBtn(d.id)+'</article>';
 return '<article class="card">'+jump(d.id,pic).replace('<a ','<a aria-label="浏览'+esc(d.z)+'" ')+'<div class="text">'+jump(d.id,info)+saveBtn(d.id)+'</div></article>'
}
function choose(field,arr,value,sym){
 let section=arr.find(e=>e[0]===value)||arr[0];
 return '<label class="choose">'+ico(sym)+'<span>'+esc(section[1])+'</span>'+ico('down')+'<select data-choice="'+field+'" aria-label="'+(field==='g'?'选择分类':'选择顺序')+'">'+arr.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
}
function pager(p,total){
 if(total<=1)return '';
 let n=Array.from(new Set([1,p-1,p,p+1,total])).filter(x=>x>=1&&x<=total).sort((a,b)=>a-b);
 return '<div class="pager"><button data-page="'+(p-1)+'" aria-label="上一页" '+(p<=1?'disabled':'')+'>'+ico('left')+'</button>'+n.map((i,j)=>(j>0&&n[j-1]<i-1?'<span>…</span>':'')+'<button data-page="'+i+'" '+(i===p?'aria-current="page" class="selected"':'')+'>'+i+'</button>').join('')+'<button data-page="'+(p+1)+'" aria-label="下一页" '+(p>=total?'disabled':'')+'>'+ico('right')+'</button></div>'
}
const loading=new Map();
// Each volume is a gzip-compressed JSON document loaded only when needed.
function unpack(key){
 if(loading.has(key))return loading.get(key);
 let job=new Promise((resolve,reject)=>{
  let s=document.createElement('script');s.src=key+'.js';
  s.onerror=()=>{s.remove();reject(Error('加载失败'))};
  s.onload=async()=>{
   try{
    let bytes=Uint8Array.from(atob(PACKS[key]),c=>c.charCodeAt(0));
    delete PACKS[key];
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    resolve(await new Response(stream).json());
   }catch(e){reject(e)}finally{s.remove()}
  };document.head.append(s)
 }).catch(e=>{loading.delete(key);throw e});
 loading.set(key,job);return job
}
async function loadIndex(kind){
 let field=kind==='works'?'ARTINDEX':'TEXTINDEX';
 if(!window[field])window[field]=await unpack(kind==='works'?'works':'text')
}
async function loadBook(id){
 if(!LIB[id])Object.assign(LIB,await unpack('volume-'+index.get(id).volume));
 if(!LIB[id])throw Error('找不到条目');
 return LIB[id]
}

let launchedSearch=null;
function scopes(v){
 if(!v.q)return '';
 return '<div class="row scopes">'+[['','风格与标签'],['body','条目全文'],['works','作品与作者']].map(([key,lab])=>'<button class="btn '+(key===v.scope?'fill':'')+'" data-scope="'+key+'">'+lab+'</button>').join('')+'</div>'
}
function list(){
 let v=parse(),q=norm(v.q),guides=v.tab==='guides',fav=v.tab==='saved',sorting=v.sort;
 let pool=fav?[...saved].reverse().map(k=>index.get(k)).filter(Boolean):ATLAS.filter(d=>guides?d.ext:!d.ext||q);
 const field=v.scope==='works'?'ARTINDEX':'TEXTINDEX';
 if(q&&v.scope&&!window[field]){
   main.innerHTML='<div class="pagehead"><h1>搜索</h1>'+scopes(v)+'<p id="pending">正在读取检索数据…</p></div>';
   const serial=renderNo;
   loadIndex(v.scope).then(()=>{if(serial===renderNo&&!here)list()}).catch(()=>{if($('#pending'))$('#pending').textContent='索引未能载入，请刷新页面重试。'});return
 }
 if(q)pool=pool.filter(d=>v.scope?(window[field]?.[d.id]||'').includes(q):d.find.includes(q));
 let all=pool.filter(d=>v.src==='all'||v.src===d.src);
 let groups=Array.from(new Set(all.map(d=>d.group))).sort((a,b)=>a.localeCompare(b,'zh-CN'));
 let selected=groups.includes(v.g)?v.g:'';
 let result=all.filter(d=>!selected||d.group===selected);
 const rank=d=>q?(norm(d.z)===q||norm(d.t)===q?-10000:norm(d.t).startsWith(q)||norm(d.z).startsWith(q)?-5000:0):0;
 if(sorting==='name')result.sort((a,b)=>a.z.localeCompare(b.z,'zh-CN'));
 else if(sorting==='alpha')result.sort((a,b)=>a.t.localeCompare(b.t,'en'));
 else if(sorting==='images')result.sort((a,b)=>b.n-a.n);
 else if(!fav&&!guides)result.sort((a,b)=>rank(a)-rank(b)+order.get(a.id)-order.get(b.id));
 const take=guides?40:32,total=Math.ceil(result.length/take),p=Math.min(total||1,v.p),rows=result.slice(take*(p-1),take*p);
 let head='';
 if(v.q||fav||guides){let title=v.q?'“'+esc(v.q)+'”':guides?'资料室':'我的收藏';
 let hint=v.q?'找到 '+cnt(result.length)+' 个相关条目':guides?'研究方法、常用术语和项目资料的原站索引。':'保存在当前浏览器中，最近收藏的条目排在前面。';
 head='<div class="pagehead"><h1>'+title+'</h1>'+scopes(v)+'<p>'+hint+(q&&v.scope==='works'?'，点击条目可查看匹配的记录。':q&&v.scope==='body'?'，进入条目可看到匹配的段落。':'')+'</p></div>'}
 else if(p===1&&v.src==='all'&&!selected)head='<section class="hero" aria-label="精选风格">'+hero()+'</section>';
 else head='<div class="pagehead"><h1>'+(selected?esc(selected):names[v.src]?labels[v.src]+' · '+names[v.src]:'全部风格')+'</h1></div>';
 let tabs='<a href="#/" class="tab on">'+(guides?'延伸阅读':fav?'收藏条目':v.q?'搜索结果':E.title)+' <b>'+cnt(result.length)+'</b></a>';
 let isList=mode==='list'||(guides&&mode!=='guidetile');
 let tools='<div class="view">'+(groups.length>1?choose('g',[['',E.src==='cari'?'全部年代':'全部分类'],...groups.map(g=>[g,g])],selected,'filter'):'')+choose('sort',[['curated',fav?'收藏顺序':guides?'默认顺序':'推荐顺序'],['name','中文拼音'],['alpha','英文 A–Z'],['images','作品数量']],sorting,'sort')+'<div class="sep"></div>'+['tiles','list'].map((e,i)=>'<button class="'+(isList===!!i?'on':'')+'" data-mode="'+e+'" aria-label="'+(i?'列表':'网格')+'视图" title="'+(i?'列表':'网格')+'视图">'+ico(e)+'</button>').join('')+'</div>';
 let empty='<div class="empty"><h2>'+(fav&&!saved.size?'还没有收藏':'没有找到相符的条目')+'</h2><p>'+(fav&&!saved.size?'点击风格名称旁的书签，即可保存在这里。':'试试更短的关键词，或清除分类条件。')+'</p><a class="btn" href="#/">浏览全部风格</a></div>';
 main.innerHTML=head+'<div class="sourcebar"><div class="tabs">'+tabs+'</div>'+tools+'</div>'+(rows.length?'<div class="'+(isList?'rows':'grid')+'">'+rows.map(d=>tile(d,isList)).join('')+'</div>'+pager(p,total):empty);
}
function getLang(a,b){return lang==='en'?b||a:a||b}
function block(s,i){
 let [zh,cn,en,orig]=s;
 return '<section id="sec'+i+'"><h2>'+esc(getLang(zh,en))+(lang==='both'&&en!==zh?'<small>'+esc(en)+'</small>':'')+'</h2>'+(lang!=='en'?'<div class="words">'+text(cn)+'</div>':'')+(lang!=='zh'?'<div class="words enbody '+(lang==='both'?'secondary':'')+'" lang="en">'+text(orig)+'</div>':'')+'</section>'
}
function smallpic(a,zoom=false){
 let address=zoom&&a[0]?a[0]:a[7]?local(a[7]):a[0];
 if(!address)return '<div class="pic emptyimg">'+ico('image')+'<span>请到原站查看</span></div>';
 let backup=zoom&&a[7]?local(a[7]):zoom&&a[0]?.includes('!Large.')?a[0].replace('!Large.','!PinterestSmall.'):'';
 return '<div class="pic"><img alt="'+esc(a[1]||a[2]||'图例')+'" '+(zoom?'':'loading="lazy"')+' referrerpolicy="no-referrer" src="'+esc(address)+'" data-fallback="'+esc(backup)+'"></div>'
}
function credit(a){return [getLang(a[3],a[4]),a[6]].filter(Boolean).join(' · ')}
function drawWorks(reset=false){
 if(!$('#works')||!$('#shots'))return;
 if(reset){
   const word=norm($('#findwork')?.value),only=$('#localOnly')?.checked;
   mediaLimit=18;mediaIds=[];
   pageData.images.forEach((a,i)=>{if(only&&!a[7])return;if(!word||norm(a.slice(1,5).join('')+a[6]).includes(word))mediaIds.push(i)});
   $('#shots').replaceChildren()
 }
 const start=$('#shots').children.length,show=mediaIds.slice(start,mediaLimit);
 $('#shots').insertAdjacentHTML('beforeend',show.map((i,j)=>{
   const a=pageData.images[i],t=esc(getLang(a[1],a[2])||'图例 '+(i+1));
   const body='<strong>'+t+'</strong>'+(lang==='both'&&a[1]&&a[2]?'<small>'+esc(a[2])+'</small>':'')+'<small>'+esc(credit(a))+'</small>';
   if(a[7])return '<button data-photo="'+(start+j)+'" class="shot">'+smallpic(a)+body+'</button>';
   return '<a class="shot record" target="_blank" rel="noopener noreferrer" href="'+esc(a[5]||here.url)+'"><span>'+String(i+1).padStart(2,'0')+'　↗</span>'+body+'</a>'
 }).join(''));
 $('#showmore').innerHTML=!mediaIds.length?'<span class="fine">没有匹配记录，请更换关键词。</span>':'<span class="fine">已显示 '+cnt(Math.min(mediaIds.length,mediaLimit))+' / '+cnt(mediaIds.length)+'</span>'+(mediaLimit<mediaIds.length?'<button class="btn" data-action="more">继续加载 '+ico('down')+'</button>':'');
}
function note(d,b){
 if(d.src==='aesthetics')return '原文由 Aesthetics Wiki 贡献者撰写，本站整理、节选并翻译。译文依 '+external(E.license,E.label)+' 共享，另有注明除外。'+external(d.url,'原条目')+' · '+external(b.history,'作者与修订记录')+' · '+external('https://www.fandom.com/licensing','社区许可')+'。图例链接指向原站，图像权利归各自权利人。';
 if(d.src==='cari')return '研究和分类来自 '+external(d.url,'CARI 原页')+'。本站制作了中文导读和风格示意图。查阅档案时请参阅 '+external(E.license,E.label)+'。';
 return external(d.url,'WikiArt 风格页')+' 列出 '+cnt(d.total)+' 条作品归类记录，本站收录 '+cnt(d.n)+' 条。'+(b.source?'流派介绍摘译自'+external(b.source,'维基百科贡献者的原文')+'，原文和译文遵循 '+external(E.license,E.label)+'。':'')+'配图为原站标记为公版的作品或抽象配色示意图。';
}
function about(){
 overlay('<div class="modal"><button class="modalclose" aria-label="关闭" data-action="close">'+ico('close')+'</button><h2>风格志 · '+E.title+'</h2><p>'+esc(E.intro)+'</p><h3>收录与署名</h3><p>'+esc(E.rights)+'</p><p>'+external(E.site,E.brand+' 原站')+'　'+external(E.license,E.label)+'</p><h3>阅读提示</h3><p>本站是独立整理的非官方中文图鉴。译文含机器翻译，专名、年代和作品归属请参照原文。收藏仅保存在当前浏览器中。</p><p>'+external(E.repoUrl,'在 GitHub 查看本项目 ↗')+'</p></div>');
}

function book(){
 let d=here,b=pageData;
 const sections=b.sections||[],pics=b.images||[],warn=d.warning&&!showAlert.has(d.id);
 let chapters=sections.map((s,i)=>['sec'+i,getLang(s[0],s[2])]);
 if(pics.length)chapters.push(['works','作品与出处']);
 let rel=(b.related||[]).filter(k=>k!==d.id&&index.has(k));
 let twins=ATLAS.filter(x=>x.src!==d.src&&!x.ext&&(norm(x.t)===norm(d.t)||x.z===d.z));
 if(twins.length)rel.unshift(...twins.map(x=>x.id));
 rel=[...new Set(rel)];
 if(rel.length)chapters.push(['rel','关联条目']);
 chapters.push(['refs','资料来源']);
 const links=b.links||[];
 let article=(b.note?'<p class="notice">'+esc(b.note)+'</p>':'')+sections.map(block).join('');
 if(d.id==='aw-89')article='<p><a class="dimlink" href="#/?sort=alpha">查看可按名称检索的风格目录 ↗</a></p>'+article;
 let topics=d.tags?.length?'<div class="row topics">'+d.tags.slice(0,12).map(t=>'<a href="#/?q='+encodeURIComponent(t)+'">'+esc(t)+'</a>').join('')+'</div>':'';
 let notice=warn?'<div class="notice">此条目含敏感题材，相关链接已收起。请先阅读内容提示，再决定是否展开。<button class="btn" data-action="reveal">展开相关链接</button></div>':'';
 const cached=pics.filter(a=>a[7]).length;
 let only=cached?'<label class="offline"><input type="checkbox" id="localOnly">只看公版图版（'+cached+'）</label>':'';
 let gallery=pics.length?'<section id="works"><h2>作品与出处 <small>'+cnt(pics.length)+'</small></h2>'+(warn?notice:'<div class="arttools"><span class="fine">选中图版可放大。点击文字记录可前往作品页。</span>'+only+(pics.length>0?'<input type="search" id="findwork" aria-label="筛选作品" placeholder="筛选名称、年份或作者">':'')+'</div><div id="shots" class="works"></div><div class="shot-bottom" id="showmore"></div>')+'</section>':'';
 let related=rel.length?'<section id="rel"><h2>关联条目</h2><div class="rel">'+rel.map(id=>{let x=index.get(id);return jump(id,esc(x.z)+'<small>'+esc(x.src!==d.src?names[x.src]:x.t)+'</small>')}).join('')+'</div></section>':'';
 const explanation=E.src==='cari'?'中文导读 · 原创示意图':E.src==='wikiart'?'作品名称及部分介绍含机译':'正文含机器翻译 · 可切换原文';
 let y=d.pic, lead=d.blurb||'';
 let cover=y?'<button data-action="cover" class="cover" title="放大封面"><img src="'+local(y)+'" alt="'+esc(d.z)+'"></button>':warn?'<div class="cover emptyimg">'+fallback(d)+'</div>':'';
 let hitcount=d.src==='wikiart'?'<div class="meta"><span>已收录作品记录 '+cnt(d.n)+' / 原站 '+cnt(d.total)+'</span>'+(d.n<d.total?external(d.url,'查看原站目录 ↗','dimlink'):'')+'</div>':'';
 let title='<div><div class="meta"><b>'+names[d.src]+'</b><span>'+esc(d.group)+'</span>'+(d.era&&d.era!==d.group?'<span>'+esc(d.era)+'</span>':'')+'</div><h1>'+esc(getLang(d.z,d.t))+'</h1><div class="alt">'+esc(lang==='en'?d.z:d.t)+'</div>'+(lead&&lang!=='en'?'<p>'+esc(lead)+'</p>':'')+(d.aliases?.length?'<div class="meta">别名　'+esc(d.aliases.join(' · '))+'</div>':'')+topics+hitcount+'</div>';
 main.innerHTML='<div class="row crumb"><button class="plain" data-action="back">'+ico('back')+' 返回目录</button><div class="row">'+saveBtn(d.id,true)+external(d.url,'原站 ↗','btn')+'</div></div><div class="mainhead" '+(!cover?'style="display:block"':'')+'>'+title+cover+'</div><div class="reader"><aside class="toc"><b>本页目录</b>'+chapters.map(([key,label])=>'<button data-scroll="'+key+'">'+esc(label||'正文')+'</button>').join('')+'</aside><div class="story"><div class="row langs"><div class="lang">'+[['zh','中文'],['both','对照'],['en','原文']].map(([k,x])=>'<button data-lang="'+k+'" class="'+(lang===k?'on':'')+'">'+x+'</button>').join('')+'</div><span class="fine">'+explanation+'</span></div>'+article+gallery+related+'<section id="refs"><h2>资料来源</h2><p class="fine">'+note(d,b)+'</p>'+(links.length?'<details '+(links.length<=8?'open':'')+'><summary>参考链接（'+links.length+'）</summary><ol class="refs">'+links.map(([t,u])=>'<li>'+external(u,t)+'</li>').join('')+'</ol></details>':'')+'</section></div></div>';
 drawWorks(true);observer?.disconnect();
 observer=new IntersectionObserver(ar=>{for(let e of ar)if(e.isIntersecting)$$('[data-scroll]').forEach(btn=>btn.classList.toggle('on',btn.dataset.scroll===e.target.id))},{rootMargin:'-5% 0px -65% 0px'});
 $$('.story section').forEach(s=>observer.observe(s));
}
function showMatch({q,scope}){
 if(scope==='works'&&$('#findwork')){$('#findwork').value=q;drawWorks(true);$('#works').scrollIntoView();return}
 if(scope==='body'){
   let key=norm(q),i=pageData.sections?.findIndex(s=>s.some(t=>norm(t).includes(key)))??-1;
   if(i<0){$('.mainhead')?.scrollIntoView();return;}
   let entry=$('#sec'+i);
   if(!norm(entry.textContent).includes(key)){lang='both';book();entry=$('#sec'+i)}
   for(let t of entry.querySelectorAll('div,h2')){
     let bits=t.textContent.split(new RegExp('('+Array.from(q).map(c=>String.fromCharCode(92)+'u{'+c.codePointAt(0).toString(16)+'}').join('')+')','giu'));
     if(bits.length>1)t.replaceChildren(...bits.map((v,k)=>{if(k%2===0)return document.createTextNode(v);let m=document.createElement('mark');m.textContent=v;return m}))
   }
   (entry.querySelector('mark')||entry).scrollIntoView({block:'center'});return
 }
 scrollTo(0,0)
}
function overlay(contents,view=false){
 dialog.className=view?'viewer':'';
 dialog.innerHTML=contents;
 if(!dialog.open)dialog.showModal();
}
function light(n){
 let isCover=n===-1;openView=n;let d=here,ar=pageData.images||[],a=isCover?ar.find(x=>x[7]===d.pic):ar[mediaIds[n]];
 if(!a)a=['',d.z,d.t,'原创示意图','Illustration','', '',d.pic];
 
 let large=a.slice();if(large[7]?.startsWith('plate')||isCover||($('#localOnly')?.checked&&large[7]))large[0]='';
 if(large[0]?.includes('wikiart.org/'))large[0]=large[0].replace('!PinterestSmall.','!Large.');
 const pair=(z,en)=>lang==='en'?en||z:!en||!z||norm(z)===norm(en)?z||en:z+'\n'+en;
 let hasNext=!isCover&&mediaIds.filter(i=>ar[i][7]).length>1;
 let foot='<div><strong>'+esc(pair(a[1],a[2])||d.z)+'</strong><p>'+esc([pair(a[3],a[4]),a[6],a[9]?'公版图版':''].filter(Boolean).join(' · '))+'</p></div>';
 overlay('<div class="light"><div class="row"><span>'+esc(d.z)+(isCover?'　·　封面':'　 '+cnt(mediaIds.slice(0,n+1).filter(i=>ar[i][7]).length)+' / '+cnt(mediaIds.filter(i=>ar[i][7]).length))+'</span><button data-action="close" aria-label="关闭">'+ico('close')+'</button></div><div class="frame">'+(hasNext?'<button data-step="-1" aria-label="上一幅">'+ico('left')+'</button>':'')+smallpic(large,true)+(hasNext?'<button data-step="1" aria-label="下一幅">'+ico('right')+'</button>':'')+'</div><div class="artcredit">'+foot+external(a[5]||d.url,'查看来源 ↗')+'</div></div>',true)
}
async function route(y=0){
 const current=++renderNo;let v=parse();here=null;pageData=null;observer?.disconnect();if(dialog.open)dialog.close();active=v.tab;
 query.value=v.q;document.title='风格志 · '+E.title+' | '+E.brand+' 中文图鉴';
 $$('#nav a').forEach(el=>{if(el.dataset.top===(active==='read'?'all':active==='all'&&v.sort==='alpha'&&E.src==='wikiart'?'alpha':active))el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 if(v.tab==='read'&&index.has(v.id)){
   const d=here=index.get(v.id);document.title=d.z+' · '+E.title+' · 风格志';main.innerHTML='<div class="empty">正在打开条目…</div>';
   try{let b=await loadBook(v.id);if(current!==renderNo)return;pageData=b;book();if(launchedSearch?.id===d.id){showMatch(launchedSearch);launchedSearch=null;return}}
   catch(e){console.error(e);main.innerHTML='<div class="empty"><h2>无法打开条目</h2><p>请刷新重试，或到原站查阅。</p>'+external(d.url,'访问原文 ↗','btn')+'</div>'}
 }else{list()}
 window.scrollTo(0,y||0)
}
function closeDialog(){dialog.close();dialog.replaceChildren();openView=null}
function step(dir){if(openView!=null&&openView>=0&&mediaIds.length){let shown=mediaIds.map((k,i)=>pageData.images[k][7]?i:-1).filter(i=>i>=0);if(shown.length>1)light(shown[(shown.indexOf(openView)+dir+shown.length)%shown.length])}}
function back(){if(returnTo){let dest=returnTo,y=returnY;returnTo='';history.pushState(null,'',dest);route(y)}else location.hash='#/'}
document.addEventListener('click',e=>{
 let b=e.target.closest('button,a');if(!b)return;let x=b.dataset;
 if(x.scope!=null)update({scope:x.scope,src:'all',g:''});if(x.link&&!here){let v=parse();launchedSearch=v.q&&v.scope?{q:v.q,scope:v.scope,id:x.link}:null;returnTo=location.hash||'#/';returnY=scrollY;history.replaceState({y:scrollY},'',location.href)}
 if(x.jump)closeDialog();if(x.save)save(x.save);
 if(x.slide){heroN=(heroN+Number(x.slide)+heroItems.length)%heroItems.length;$('.hero').innerHTML=hero()}
 if(x.step)step(+x.step);
 if(x.src){update({src:x.src,g:''})}
 if(x.mode){mode=active==='guides'&&x.mode==='tiles'?'guidetile':x.mode;store('mode',mode);list()}
 if(x.page)update({p:+x.page});
 if(x.lang){lang=x.lang;store('lang',lang);let old=scrollY;let checked=$('#localOnly')?.checked,word=$('#findwork')?.value;book();if(checked&&$('#localOnly'))$('#localOnly').checked=true;if(word&&$('#findwork'))$('#findwork').value=word;if(checked||word)drawWorks(true);scrollTo(0,old)}
 if(x.scroll)document.getElementById(x.scroll)?.scrollIntoView({block:'start'});
 if(x.photo!=null)light(+x.photo);
 switch(x.action){
 case'close':closeDialog();break;
 case'back':back();break;
 case'about':about();break;
 case'up':window.scrollTo(0,0);break;
 case'cover':light(-1);break;
 case'reveal':{showAlert.add(here.id);book();$('#works')?.scrollIntoView();break}
 case'more':mediaLimit+=30;drawWorks();break;
 case'random':{let all=ATLAS.filter(d=>!d.ext&&!d.warning&&d!==here);if(!here){returnTo=location.hash||'#/';returnY=scrollY}location.hash='#/read/'+all[Math.floor(Math.random()*all.length)].id;break}
 }
});
document.addEventListener('change',e=>{let key=e.target.dataset.choice;if(e.target.id==='localOnly')drawWorks(true);if(key)update({[key]:e.target.value})});
document.addEventListener('input',e=>{if(e.target.id==='findwork')drawWorks(true)});
document.addEventListener('error',e=>{
 let img=e.target;if(img.tagName!=='IMG')return;
 if(img.dataset.fallback){let f=img.dataset.fallback;img.dataset.fallback='';img.src=f;return}
 if(img.parentElement?.classList.contains('pic')){img.parentElement.classList.add('emptyimg');img.parentElement.innerHTML=ico('image')+'<span>预览未载入 · 查看来源</span>'}
},true);
function search(){
 let q=query.value.trim();let v=parse();change({tab:here?'all':v.tab,q,src:'all',scope:q?v.scope:''},true);query.focus()
}
query.addEventListener('input',e=>{if(e.isComposing)return;clearTimeout(searchTimer);searchTimer=setTimeout(search,150)});
query.addEventListener('compositionend',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(search,150)});
document.addEventListener('keydown',e=>{
 if(dialog.open){if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1);return}
 if(e.target===query&&e.key==='Enter'&&!e.isComposing){clearTimeout(searchTimer);search();return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();query.focus();query.select()}
 if(e.key==='Escape'&&here)back()
});
dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});dialog.addEventListener('close',()=>{openView=null});
window.addEventListener('scroll',()=>{$('#up').hidden=scrollY<670},{passive:true});
window.addEventListener('hashchange',()=>{clearTimeout(searchTimer);route(history.state?.y||0)});
history.scrollRestoration='manual';count();main.innerHTML='<p class="pagehead">正在载入图鉴…</p>';unpack('art').then(data=>{drawings=data}).catch(()=>{toast('插图未能载入，请稍后刷新。')}).finally(()=>route());
