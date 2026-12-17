import {briefPanel} from './brief.js'
import {libraryPanel} from './library.js'
import {assetsPanel,confirmAsset} from './assets.js'
import {copyPanel,feedPanel,publicationRisks} from './copy.js'
import {editor,showArt} from './editor.js'
import {providersPanel} from './providers.js'
import {designerPanel} from './designer.js'
import {ideasPanel,attachPaste} from './ideas.js'
let brands=[],drafts=new Map()
const $=s=>document.querySelector(s), dialog=$('dialog'), root=$('#modal')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const clone=structuredClone
let p,db,i=0,stack=[],dirty=false,notice,style=null,mode='full',saving=false
function toast(msg){
 const t=$('#toast')
 ;(dialog.open?dialog:document.body).append(t)
 t.hidden=false;t.textContent=msg;clearTimeout(notice);notice=setTimeout(()=>t.hidden=true,3600)
}
async function request(action,d){
 const r=await fetch('/api/'+action,{method:'POST',headers:{'X-Studio':'local'},body:d instanceof Blob?d:JSON.stringify(d)})
 if(!r.ok)throw Error(await r.json())
 return r
}
async function api(action,d={}){return (await request(action,d)).json()}
window.addEventListener('unhandledrejection',e=>toast(e.reason.message))
window.onbeforeunload=e=>{if(dirty||[...drafts].some(([id,d])=>id!==p.brand.id&&d.dirty)){e.preventDefault();e.returnValue=true}}
function close(){dialog.close()}
function panel(title,fun){
 $('#mt').textContent=title;root.innerHTML='';root.scrollTop=0
 if(!dialog.open)dialog.showModal()
 fun(root,ctx())
}
$('#close').onclick=close

function ask(title,value=null){
 const d=$('#question'),box=d.querySelector('input')
 d.querySelector('h3').textContent=title
 box.hidden=value===null;box.value=value??''
 d.returnValue='';d.querySelector('button').onclick=()=>d.close('')
 d.showModal();if(value!==null)box.select()
 return new Promise(resolve=>d.onclose=()=>resolve(d.returnValue==='yes'?value===null?true:box.value:null))
}
function runtime(online){
 $('#runtime').textContent=online?'已选线上服务 · 调用前确认':'本地安全运行中'
}
async function acceptPlan(draft){
 const result=await api('build',{draft})
 if(result.brand.id!==p.brand.id)throw Error('品牌已切换，请重新选择当前品牌')
 if(p.pages.length&&dirty)await save('口语建项前保存')
 openProject(result);dirty=true;refresh()
 await save('核对分张并建立项目')
}
const panels={
 plan:['放需求 · 一句话建立项目',async(el,c)=>(await import('./planner.js')).plannerPanel(el,c)],
 catalog:['按形态找图',async(el,c)=>p.brand.id==='bcw'&&db?.notes?.length?(await import('./catalog.js')).catalogPanel(el,c):libraryPanel(el,c)],
 produce:['逐页制作',async(el,c)=>(await import('./production.js')).productionPanel(el,c)],
 plog:['实拍批量快发',async(el,c)=>(await import('./plog.js')).plogPanel(el,c)],
 brief:['放需求 · 核对原文',briefPanel],ideas:['全网找参考 · 外部灵感板',ideasPanel],
 refs:['品牌参考库',libraryPanel],media:['摄影素材与无字提示词',assetsPanel],
 versions:['审改与版本',versions],write:['写文案 · 发前体检',copyPanel],
 feed:['小红书首页效果',feedPanel],designer:['转给设计师精修',designerPanel],
 models:['模型与接口设置',providersPanel],brandEdit:['品牌设置',brandEdit]
}
for(const [key,value] of Object.entries(panels)) $('#'+key).onclick=()=>panel(...value)
$('#fine').onclick=()=>{if(!p.pages.length)return $('#brief').click();mode='full';refresh();$('#right').scrollTo(0,0);$('#stage').scrollIntoView({block:'nearest'})}
function ctx(){return {p,i,db,esc,edit,save,api,request,toast,acceptBrief,close,panel,refresh,mode,ask,runtime,applyBrand,acceptPlan,createProject:async project=>{
    if(p.brand.id!==project.brand.id)throw Error('品牌已变更，请重新核对')
    if(dirty&&p.pages.length)await save('新建前保存')
    openProject(project);dirty=true;refresh();await save('实拍批量快发')
 },current:()=>({p,i}),
 produce:()=>$('#produce').click(),plog:()=>$('#plog').click(),
 importDirect:()=>panel('导入整稿与无字图',async(el,c)=>(await import('./direct.js')).directPanel(el,c)),
 repairDirect:()=>panel('用官方 Logo 修正',async(el,c)=>(await import('./direct.js')).directPanel(el,c,true)),
 localEdit:()=>panel('基于当前画面让 AI 局部修改',async(el,c)=>(await import('./providers.js')).localEditPanel(el,c)),
 generate:()=>panel('AI 生成本页无字配图',async(root,c)=>(await import('./providers.js')).generatePanel(root,c)),
 models:()=>$('#models').click(),
 ideas:()=>$('#ideas').click(),library:()=>$('#refs').click(),media:()=>$('#media').click(),
 brief:()=>$('#brief').click(),copy:()=>$('#write').click(),
 setMode:x=>{mode=x;refresh()},pick:select,confirmAsset:(id,name)=>confirmAsset(ctx(),id,name)}}
function signature(a,q){
 const g=a.groups['g'+q.group]
 return JSON.stringify([q.ratio||a.ratio,q.core,q.kind,q.variant,q.art,q.plog,q.corner,q.markSize,q.margin,q.steps,q.number,q.unit,q.slots,a.brand.logo,q.palette??a.brand.palette??a.brand.color,q.mode,q.photo,q.printMode,q.direct,q.directText,q.directRatio,q.logoRect,q.logoClean,q.role,q.title,q.body,q.fields.map(k=>a.fields[k]),q.fg,q.layout,g.bg,g[q.ratio||a.ratio]])
}
function remember(){stack.push(clone(p));if(stack.length>45)stack.shift()}
function edit(fn,light=false){
 remember();const prev=stack.at(-1)
 fn()
 for(let q of p.pages){
   const old=prev.pages.find(x=>x.uid===q.uid)
   if(!old||signature(p,q)!==signature(prev,old))q.final=false
 }
 dirty=true
 if(light){summary();if(light!=='copy')showArt(ctx())}else refresh()
}
$('#undo').onclick=async()=>{
 if(!stack.length)return
 const back=stack.at(-1)
 if(JSON.stringify(back.brand)!==JSON.stringify(p.brand))await storeBrand(back.brand)
 const {id,rev}=p;p=stack.pop();Object.assign(p,{id,rev});dirty=true;refresh()
}
async function save(label='手动保存'){
 if(saving)throw Error('正在保存，请稍后重试')
 if(!p.name){p.name=(await ask('项目名称',''))?.trim();if(!p.name)throw Error('请填写项目名称')}
 saving=true
 try{
 const before=JSON.stringify(p),data=p
 const saved=await api('save',{p,label})
 if(p!==data)return
 dirty=before!==JSON.stringify(p);Object.assign(p,saved)
 history.replaceState(null,'','#'+p.id);summary();toast('已保存 · v'+p.rev)
 }finally{saving=false}
}
$('#save').onclick=()=>save()
function select(index){i=index;mode='full';refresh()}
function openProject(a){
 p=a;style=null;dirty=false;stack=[];close()
 history.replaceState(null,'',location.pathname+(p.rev?'#'+p.id:''))
 select(0)
}

async function acceptBrief(draft){
 const same=draft.id===p.id
 const a=await api('init',{p:{...draft,id:p.id,rev:p.rev,brand:p.brand,direction:p.direction,
    refs:same?p.refs:{},assets:same?p.assets:[],inspiration:same?p.inspiration:[]},style:same&&p.pages.length?null:style})
 const changed=!same||['raw','fields','gaps'].some(k=>JSON.stringify(p[k])!==JSON.stringify(a[k]))||
  JSON.stringify(p.pages.map(q=>[q.uid,q.title,q.body,q.fields]))!==JSON.stringify(a.pages.map(q=>[q.uid,q.title,q.body,q.fields]))
 if(changed){
  Object.assign(a,{copyApproved:false,copyHook:'',copySource:'',copyPreset:'',copyDrafts:{}})
  a.copy=await api('copy',{p:a})
 }
 if(!same)a.annotations=[]
 edit(()=>{p=a;i=0;mode='full'});style=null;close()
 toast('已核对需求 · 请保存版本')
}
async function canLeave(){return !dirty||await ask('尚有未保存的改动，放弃并继续？')}
async function fresh(reuse=false){
 if(!await canLeave())return
 const old=p
 openProject(await api('empty',{brand:old.brand}))
 if(reuse){
  p.direction=old.direction
  style={}
  for(const q of old.pages)style[q.role]=Object.fromEntries(['4:3','3:4','1:1','2:3','9:16'].map(r=>[r,{format:{style:q.layout[r].style,density:q.layout[r].density},text:q.layout[r].text,logo:q.layout[r].logo,fx:old.groups['g'+q.group][r].fx}]))
 }
 panel('需求核对',briefPanel)
}
$('#new').onclick=()=>fresh()
$('#projects').onclick=()=>panel('本地项目库',async el=>{
 const list=await api('list',{brand:p.brand.id})
 el.innerHTML='<div class="row"><button class="primary">＋ 空白项目</button><button>复用当前版式新建</button><button>完整复制当前项目</button></div>'+list.map(x=>`<div class="item"><b>${esc(x.name)}</b><small>v${x.rev}　${x.stamp}</small><span class="spacer"></span><button>打开项目</button></div>`).join('')
 const [a,b,c,...buttons]=el.querySelectorAll('button')
 a.onclick=()=>fresh();b.onclick=()=>fresh(true);c.onclick=async()=>{
  const name=(await ask('副本名称',p.name+' · 副本'))?.trim()
  if(!name)return
  const copy=clone(p)
  if(dirty&&p.name)await save()
  Object.assign(copy,{id:crypto.randomUUID(),rev:0,name,results:[],copyApproved:false})
  copy.inspiration.forEach(a=>a.projectId=copy.id);copy.pages.forEach(q=>q.final=false)
  openProject(copy);dirty=true;await save('复制项目')
 }
 buttons.forEach((btn,j)=>btn.onclick=async()=>{if(await canLeave())openProject(await read(list[j].id))})
})

async function storeBrand(brand){
 const saved=await api('brand',{brand})
 brands=await api('brands')
 return saved
}
async function applyBrand(brand){
 const saved=await storeBrand(brand)
 const recolor=saved.color!==p.brand.color||JSON.stringify(saved.palette)!==JSON.stringify(p.brand.palette)
 edit(()=>{
  if(recolor)for(const q of p.pages){
    if(q.locks.style||p.groups['g'+q.group].locks.fx) q.palette??=p.brand.palette||[p.brand.color]
    else delete q.palette
  }
  p.brand=saved
 })
}
function brandEdit(el,context,newBrand=false){
 const b=newBrand?{color:'#625747',refs:[],logo:''}:clone(p.brand)
 el.innerHTML=`<form class="bform"><h3>${newBrand?'＋ 新建品牌':'当前品牌'}</h3>
 <label>品牌名<input name="name" value="${esc(b.name)}" required maxlength="70"></label>
 <label>行业<input name="industry" value="${esc(b.industry)}"></label>
 <label>调性<textarea name="tone" rows="2">${esc(b.tone)}</textarea></label>
 <label>主色<input name="color" type="color" value="${esc(b.color)}"></label>
 <label>品牌 Logo<input name="logo" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <label>添加已授权参考图 · 可多选<input name="refs" type="file" multiple accept="image/jpeg,image/png,image/webp"></label>
 <button class="primary">${newBrand?'创建并切换':'保存品牌设置'}</button></form>`
 el.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,f=form.elements
  form.querySelector('button').disabled=true
  try{
   if(b.color!==f.color.value)delete b.palette
   Object.assign(b,{name:f.namedItem('name').value.trim(),industry:f.industry.value.trim(),tone:f.tone.value.trim(),color:f.color.value})
   if(f.logo?.files[0]){b.logo=(await api('import',f.logo.files[0])).id;b.logoName=f.logo.files[0].name}
   for(const file of f.refs.files){
    const {id,colors}=await api('import',file)
    if(!b.refs.some(a=>a.id===id)) b.refs.push({id,colors,name:file.name,source:file.name})
   }
   if(newBrand)await switchBrand(await storeBrand(b))
   else await applyBrand(b)
   close();toast('品牌设置已保存')
  }finally{form.querySelector('button').disabled=false}
 }
}
async function read(id,rev){
 const a=await api('init',{p:await api('load',{id,rev})})
 if(!rev)a.brand.refs=brands.find(b=>b.id===a.brand.id)?.refs||[]
 return a
}
async function switchBrand(brand,id){
 if(p) drafts.set(p.brand.id,{p,stack,i,dirty,style,mode})
 const list=await api('list',{brand:brand.id})
 db=await api('db',{brand})
 const state=drafts.get(brand.id)
 if(state){
  ;({p,stack,i,dirty,style,mode}=state)
  history.replaceState(null,'',location.pathname+(p.rev?'#'+p.id:''))
  refresh()
 }else openProject(list.length?await read(list.find(x=>x.id===id)?.id||list[0].id):await api('empty',{brand}))
}
$('#brand').onchange=async e=>{
 const id=e.target.value
 e.target.value=p.brand.id
 if(id==='+')return panel('新建品牌',(el,c)=>brandEdit(el,c,true))
 if(dirty&&p.name)await save('切换品牌前保存')
 await switchBrand(brands.find(b=>b.id===id))
}
function summary(){
 $('#brand').innerHTML=brands.map(b=>`<option value="${esc(b.id)}" ${b.id===p.brand.id?'selected':''}>${esc(b.name)}</option>`).join('')+'<option value="+">＋ 新建品牌</option>'
 const mark=$('#brandMark'),src=p.brand.logo?'/img/'+p.brand.logo:''
 mark.hidden=!src
 if(src&&mark.getAttribute('src')!==src)mark.src=src
 if(!src)mark.removeAttribute('src')
 $('#summary').innerHTML=`<h3>${esc(p.name)||'未命名项目'}</h3><small>${p.pages.length} 张设计　·　${dirty?'尚未保存':p.rev?'版本 '+p.rev+' 已保存':'新项目'}</small>`
 $('#undo').disabled=!stack.length
}
function refresh(){
 summary()
 i=Math.max(0,Math.min(i,p.pages.length-1))
 const q=p.pages[i],gaps=Object.keys(p.gaps).filter(k=>!p.gaps[k])
 $('#facts').innerHTML=(q?`<small>本页需求　/　${esc(q.name)}</small><p>${esc(q.title||p.fields[q.fields[0]]?.value)}<br>${esc(q.body||q.instruction)}</p>`:'')+(gaps.length?`<em>待业务确认 · ${gaps.length}</em><p>${gaps.map(esc).join('、')}</p>`:'')+(q?'<small>'+(p.confirmed?'需求已核对':'需求待核对')+'　·　'+p.pages.filter(x=>x.final).length+' 张定稿</small>':'')
 if(!q){
   for(let id of ['tools','right','strip','status','speak'])$('#'+id).innerHTML=''
   $('#stage').className=''
   $('#stage').innerHTML=`<section class="welcome">
     <div class="covers" aria-hidden="true"><i></i><i></i><i>Aa</i></div>
     <small>BRAND CREATIVE WORKBENCH</small>
     <h2>从一句话开始</h2>
     <p>写下想做的图文，逐页核对标题、画幅和配图。<br>还没定的内容可以留空，稍后补齐。</p>
     <button class="primary" id="firstPlan">放需求　→</button>
     <button id="firstWord">导入 Word</button>
   </section>`
   $('#firstPlan').onclick=()=>$('#plan').click()
   $('#firstWord').onclick=()=>$('#brief').click()
   $('#right').innerHTML=`<section class="startGuide">
     <small>开始前</small><h3>选一条创作路径</h3>
     <button data-start="plan"><b>01　文字与排版</b>从需求拆解到逐页精排，纯文字海报无需配图。</button>
     <button data-start="plog"><b>02　实拍快发</b>导入获准使用的原片，统一画幅与色调后批量导出。</button>
     <button data-start="brandEdit"><b>03　建立品牌档案</b>设置品牌色、标识和调性，供后续项目复用。</button>
     <p>本地排版无需配置模型。项目与素材保存在这台电脑上。</p>
   </section>`
   document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>$('#'+b.dataset.start).click())
   return
 }
 editor(ctx())
}
async function versions(el){
 const q=p.pages[i],v=await api('list',{id:p.id})
 el.innerHTML='<h3>本页批注</h3><p>在画布点「批注」再点击目标位置。位置按画幅百分比记录。</p>'+
 p.annotations.filter(x=>x.uid===q?.uid).map(x=>`<p>${esc(x.ratio)} · ${x.x}%, ${x.y}%　${esc(x.note)}</p>`).join('')+
 '<h3>版本记录</h3><div id="compare" class="row"></div>'+v.map(x=>`<div class="item">v${x.rev}　${esc(x.label)}　${x.stamp}<span class="spacer"></span><button>对比</button><button>回退至此版</button></div>`).join('')
 el.querySelectorAll('.item').forEach((row,j)=>{
  const [a,b]=row.querySelectorAll('button')
  const past=()=>read(p.id,v[j].rev)
  b.onclick=async()=>{const old=await past();remember();old.rev=p.rev;p=old;dirty=true;refresh();close();toast('已回退，可撤销或另存版本')}
  a.onclick=async()=>{
   const old=await past(),pos=old.pages.findIndex(x=>x.uid===q?.uid||x.name===q?.name)
   const wrap=$('#compare');wrap.replaceChildren()
   for(let [project,n,desc] of [[old,pos,'v'+old.rev],[p,i,'当前']]){
    const box=document.createElement('div');box.style.width='48%';box.textContent=desc;wrap.append(box)
    if(!project.pages[n]){box.append(' · 此版无该页');continue}
    const img=new Image();img.className='full'
    img.src=URL.createObjectURL(await (await request('preview',{p:project,i:n})).blob());img.onload=()=>URL.revokeObjectURL(img.src)
    box.append(img)
   }
  }
 })
}

$('#export').onclick=()=>panel('导出 · '+p.ratio,async el=>{
 const status=await api('report',{p})
 const risks=publicationRisks(p)
 const gaps=Object.keys(p.gaps).filter(k=>!p.gaps[k])
 el.innerHTML='<p>发布包仅含按页排序的无损 PNG 和可编辑发稿文本。内部核对清单请另存。不会自动发布。</p>'+
  (gaps.length?'<div class="warnText">待业务确认 · '+gaps.map(esc).join('、')+'。未确认信息不会带入发稿文本，请先确认后再发布。</div>':'')+
  (risks.length?'<p class="warnText">高风险用语 · '+risks.map(x=>esc(x.word)).join('、')+'。请先回到文案修改并复核。</p>':'')+
  '<div class="row" style="flex-wrap:wrap"><button>当前页 PNG</button><button class="primary">一键导出发布包</button><button>另存内部核对清单</button></div><pre>'+esc(status)+'</pre>'
 el.querySelectorAll('button').forEach((b,k)=>b.onclick=async()=>{
  if(!p.pages.length)return toast('请先导入需求')
  if(k===1&&risks.length)return $('#write').click()
  if(k===1&&(!p.copyApproved||p.pages.some(q=>!q.final))&&!await ask('有画面或文案尚未定稿，仍导出当前稿供核对？'))return
  b.disabled=true
  try{
   if(dirty)await save('导出前快照')
   toast('正在生成本地文件…')
   const blob=k===2?new Blob(['\ufeff',await api('report',{p})],{type:'text/plain'}):await (await request(k?'bundle':'png',{p,i})).blob()
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=p.name+'-v'+p.rev+(k===2?'内部核对.txt':k?'.zip':'-'+String(i+1).padStart(2,'0')+'.png');a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('已生成，请查看本机下载')
  }finally{b.disabled=false}
 })
})
async function start(){
 brands=await api('brands')
 const key=location.hash.slice(1)
 const current=key&&(await api('list')).find(x=>x.id===key)
 const brand=current?(await api('load',{id:key})).brand:brands[0]
 await switchBrand(brand||brands[0],key)
 attachPaste(ctx)
 runtime((await api('model-status')).online)
}
start()
