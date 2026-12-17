import {review} from './assets.js'
import {sizeNames,styleNames} from './editor.js'

const forms=['','大片与数字官宣','系列与课表','真人名片','插画与平面','干货教学卡','拼版与叙事','纯文字肌理','实拍纪实']
const versions={illustration:'主题插画',grid:'虚线亮点宫格',wire:'几何线框',map:'复古导览'}
const engines={A:'AI 设计与改图',B:'精排与拼版',C:'实拍批量快发'}
const corners={tr:'右上角',tl:'左上角',br:'右下角',bl:'左下角'}
const newSlot=()=>({id:'',x:50,y:50,zoom:100})
const words=q=>[q.number&&q.number+(q.unit||''),...(q.steps||[]).flatMap(s=>[s.title,s.body])].filter(Boolean).join(' / ')
const byKind=['','magazine','magazine','magazine','gallery','lesson','collage','minimal','magazine']
const attrs='accept="image/jpeg,image/png,image/webp" type="file"'

export function productionPanel(root,ctx){
  const {p,i,esc,ask,toast}=ctx, q=p.pages[i]
  if(!q){
    root.innerHTML='<p>请先放入需求并核对页数，或用三至十八张实拍直接快发。</p><button class="primary">实拍批量快发</button>'
    root.querySelector('button').onclick=ctx.plog
    return
  }
  const item=structuredClone(q),assets=[...p.assets],el=s=>root.querySelector(s)
  const effective=()=>item.ratio||p.ratio
  const layout=()=>item.layout[effective()]
  const options=(obj,val)=>Object.entries(obj).map(([k,label])=>`<option value="${esc(k)}" ${String(val)===k?'selected':''}>${esc(label)}</option>`).join('')
  const select=(label,key,obj,val,disabled=false)=>`<label>${label} <select id="make-${key}" ${disabled?'disabled':''}>${options(obj,val)}</select></label>`
  const meta=id=>assets.find(a=>a.id===id)
  const hasText=()=>item.fields.length||item.title||item.body||words(item)
  const locked=q.locks.style||q.locks.text||q.locks.fg||q.locks.photo||q.locks.logo||q.locks.density||p.groups['g'+q.group].locks.bg||p.groups['g'+q.group].locks.fx
  item.core??='B'
  item.kind??=q.role==='人物或产品介绍'?3:q.role==='系列分页'?2:1
  item.slots??=[]
  item.steps??=[]
  let dragging=null,working=false,stash=[],modified=false
  function resize(n){
    while(item.slots.length>n)stash.push(item.slots.pop())
    while(item.slots.length<n)item.slots.push(stash.pop()||newSlot())
  }
  function slot(a,j){
    const slider=(key,label,from,to)=>`<label>${label} <input data-crop="${key}" type="range" min="${from}" max="${to}" value="${a[key]}"><output>${a[key]}%</output></label>`
    return `<div class="mk-slot" draggable="true" data-slot="${j}">
    <div class="row"><b>图 ${j+1}</b><span class="spacer"></span><button data-shift="-1" ${j?'':'disabled'}>前移</button><button data-shift="1" ${j===item.slots.length-1?'disabled':''}>后移</button></div>
    <div class="mk-img">${a.id?`<img draggable="false" src="/thumb/${esc(a.id)}" alt="${esc(meta(a.id)?.name)}">`:'拖入图片'}</div>
    <select aria-label="第 ${j+1} 槽素材">${options({'':'选择已核对的素材',...Object.fromEntries(assets.filter(a=>a.checked&&!a.direct).map(a=>[a.id,a.name]))},a.id)}</select>
    <input ${attrs} aria-label="替换第 ${j+1} 张">
    ${slider('x','左右',0,100)}${slider('y','上下',0,100)}${slider('zoom','放大',100,300)}</div>`
  }
  function step(a,j){
    return `<div class="row mk-step" draggable="true" data-step="${j}"><b>⋮⋮　${j+1}</b>
      <input placeholder="小标题 / 时间" value="${esc(a.title)}"><textarea placeholder="正文 / 事项" rows="2">${esc(a.body)}</textarea>
      <button data-shift="-1" ${j?'':'disabled'}>↑</button><button data-shift="1" ${j===item.steps.length-1?'disabled':''}>↓</button><button data-del>移除</button></div>`
  }
  function draw(){
    const scroll=root.scrollTop,style=layout().style||'dark',type=item.kind,v=item.variant
    const collage=style==='collage',schedule=v==='schedule',fast=item.core==='C'
    if(collage&&item.slots.length<2)resize(2)
    if(!collage&&item.slots.length>1)resize(1)
    const steps=schedule||type===4||['story','lesson'].includes(style)||item.steps.length
    const pictures=!schedule&&(collage||['story','lesson','countdown'].includes(style)||type===4)
    const simple=fast?'快发模式保留原始照片、调色与角标。混排用本页，三张以上实拍可另建快发项目。':
      item.core==='A'?'可先离线制作或导入整稿。发送前需逐项确认计费与附件。':'字体、照片和图层均在本机排版，原片保留。'
    root.innerHTML=`<style>
    .mk .row{flex-wrap:wrap;margin:10px 0}.mk-box{background:#f3f5ef;border-radius:9px;padding:14px 18px;margin:12px 0}
    .mk h4{margin:10px 0 5px}.mk-drop{display:block;border:1px dashed #9ea997;padding:12px;background:#fff;border-radius:6px;margin:12px 0}
    .mk-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(214px,1fr));gap:10px}
    .mk-slot{padding:10px;background:white;border-radius:8px;min-width:0;cursor:grab}.mk-slot .row{margin:0 0 8px}
    .mk-slot label{display:flex;align-items:center;gap:8px}.mk-slot input[type=range]{flex:1;padding:0}
    .mk-slot input[type=file],.mk-slot select{width:100%;margin:4px 0;font-size:12px}
    .mk-img{height:125px;background:#eef1ea;display:grid;place-items:center;overflow:hidden;color:var(--muted)}.mk-img img{width:100%;height:125px;object-fit:contain}
    .mk-step b{cursor:grab}.mk-step textarea{flex:2;min-width:140px}.mk-step input{flex:1}
    .mk-foot{position:sticky;bottom:0;background:white;padding:14px 0 6px;border-top:1px solid var(--line)}
    </style><div class="mk"><div class="row"><b>第 ${i+1} 页　${esc(item.name)}</b><span class="spacer"></span><button id="mk-brief">核对标题和原文</button><button id="mk-media">更换原片</button></div>
    <div class="row">${Object.entries(engines).map(([k,label])=>`<button data-core="${k}" class="${item.core===k?'active':''}">${label}</button>`).join('')}</div>
    <small>${simple}</small>
    <div class="mk-box"><div class="row">
    ${select('形态','kind',Object.fromEntries(forms.map((v,k)=>[k,v]).slice(1)),type,locked)}
    ${select('本页画幅','ratio',{'':'跟随整套 '+p.ratio,...sizeNames},item.ratio||'')}
    ${fast?'':select('版式','style',styleNames,style,locked)}
    ${type===4?select('平面结构','variant',versions,v||'illustration',locked):type===2?select('内容','variant',{'':'系列页',schedule:'课表'},v||'',locked):''}
    ${[5,6].includes(type)?select('画面','art',{photo:'纪实摄影',graphic:'平面插图'},item.art||'photo',locked):''}
    </div><div class="row">
    ${select('标识','corner',corners,item.corner||'tr',q.locks.logo)}
    ${['markSize','margin'].map((key,j)=>`<label>${j?'边距':'标识宽'} % <input type="number" style="width:74px" data-mark="${key}" value="${item[key]??(j?4:11)}" min="${j?2:6}" max="${j?12:22}" ${q.locks.logo?'disabled':''}></label>`).join('')}
    </div>${locked?'<em>部分选项受锁定保护，可在专业微调中解锁。</em>':''}
    ${fast?'':style==='countdown'?`<div class="row"><label>确认的数字 <input id="mk-number" value="${esc(item.number)}"></label><label>单位 <input id="mk-unit" value="${esc(item.unit)}"></label></div>`:''}
    </div>
    ${!fast&&pictures?`<div class="mk-box"><div class="row"><b>${collage?'上下拼版':'配图'}</b>
     ${select('','count',collage?{2:'两联',3:'三联'}:{0:'使用主图',1:'一张'},item.slots.length)}<small>拖动卡片可换序，取景和焦点跟随照片。</small></div>
     <label class="mk-drop">拖入${collage?'两到三张不同实拍':'配图'}或选择文件　<input multiple ${attrs}></label>
     <div class="mk-grid">${item.slots.map(slot).join('')}</div></div>`:''}
    ${!fast&&steps?`<div class="mk-box"><div class="row"><b>${schedule?'时间与事项':v==='map'?'已确认的地点与路线':'段落与要点'}</b><span class="spacer"></span><button id="mk-add">＋ 添加一行</button></div>${item.steps.map(step).join('')}</div>`:''}
    <div class="row mk-foot"><button class="primary" id="mk-apply">应用到本页</button>
    ${item.core==='A'?'<button id="mk-ai">应用并预览生成指令</button><button id="mk-patch">应用并局部修改</button><button id="mk-direct">导入整稿</button>':fast?'<button id="mk-batch">另建批量快发</button>':''}
    <span class="spacer"></span><small>关闭放弃本次编辑</small></div></div>`
    root.scrollTop=scroll
    const on=(s,f)=>{const b=el(s);if(b)b.onclick=f}
    const leave=async f=>{if(!modified||await ask('本页设置尚未应用，放弃改动并继续？'))f()}
    on('#mk-brief',()=>leave(ctx.brief));on('#mk-media',()=>leave(ctx.media));on('#mk-batch',()=>leave(ctx.plog))
    on('#mk-direct',()=>commit(ctx.importDirect))
    on('#mk-apply',()=>commit());on('#mk-ai',()=>commit(ctx.generate));on('#mk-patch',()=>commit(ctx.localEdit))
    on('#mk-add',()=>{item.steps.push({title:'',body:''});redraw()})
    root.querySelectorAll('[data-core]').forEach(btn=>btn.onclick=()=>{item.core=btn.dataset.core;redraw()})
    root.querySelectorAll('[data-mark]').forEach(inp=>inp.onchange=()=>{item[inp.dataset.mark]=Math.max(+inp.min,Math.min(+inp.max,+inp.value));redraw()})
    for(const k of ['number','unit']){
      const a=el('#mk-'+k)
      if(a)a.oninput=()=>{item[k]=a.value;modified=true}
    }
    for(const k of ['kind','style','variant','ratio','corner','count','art']){
      const a=el('#make-'+k)
      if(a)a.onchange=()=>{
        if(k==='kind'){
          item.kind=+a.value
          item.variant=item.kind===4?'illustration':''
          item.art='photo'
          layout().style=byKind[item.kind]
        }else if(k==='style')layout().style=a.value
        else if(k==='count')resize(+a.value)
        else item[k]=a.value
        if(k==='variant'&&item.kind===2)layout().style=a.value?'lesson':'magazine'
        if(k==='style'&&a.value!=='lesson'&&item.variant==='schedule')item.variant=''
        redraw()
      }
    }
    function reorder(box,key,j){
      const move=from=>{
        if(!Number.isInteger(from)||from<0||from>=item[key].length||from===j)return
        item[key].splice(j,0,...item[key].splice(from,1));redraw()
      }
      box.ondragstart=e=>{if(e.target.matches('input,textarea,select'))return e.preventDefault();dragging={key,j};e.dataTransfer.setData('text/plain',String(j))}
      box.ondragend=()=>dragging=null
      box.ondragover=e=>e.preventDefault()
      box.ondrop=e=>{
        e.preventDefault()
        if(key==='slots'&&e.dataTransfer.files.length)return insert(e.dataTransfer.files,j)
        if(dragging?.key===key)move(dragging.j)
        dragging=null
      }
      box.querySelectorAll('[data-shift]').forEach(btn=>btn.onclick=()=>move(j+Number(btn.dataset.shift)))
    }
    root.querySelectorAll('[data-step]').forEach((box,j)=>{
      reorder(box,'steps',j)
      box.querySelector('[data-del]').onclick=()=>{item.steps.splice(j,1);redraw()}
      for(const [key,tag] of [['title','input'],['body','textarea']])box.querySelector(tag).oninput=e=>{item.steps[j][key]=e.target.value;modified=true}
    })
    const area=el('.mk-drop')
    if(area){
      area.ondragover=e=>e.preventDefault()
      area.ondrop=e=>{e.preventDefault();insert(e.dataTransfer.files)}
      area.querySelector('input').onchange=e=>insert(e.target.files)
    }
    root.querySelectorAll('[data-slot]').forEach((box,j)=>{
      reorder(box,'slots',j)
      box.querySelector('select').onchange=e=>{item.slots[j]={...newSlot(),id:e.target.value};redraw()}
      box.querySelector('[type=file]').onchange=e=>insert(e.target.files,j)
      box.querySelectorAll('[data-crop]').forEach(input=>input.oninput=()=>{
        item.slots[j][input.dataset.crop]=+input.value
        input.nextElementSibling.textContent=input.value+'%';modified=true
      })
    })
  }
  function redraw(){modified=true;draw()}
  async function insert(list,j){
    if(working||!list.length)return
    if(q.locks.photo)return toast('请先解锁图片')
    const files=Array.from(list)
    if(j!==undefined||layout().style!=='collage'?files.length!==1:files.length>3||files.length<2)return toast('拼版请选择 2 或 3 张。单槽只选 1 张。')
    working=true
    try{
      const incoming=[]
      for(const [index,f] of files.entries()){
        const url=URL.createObjectURL(f)
        try{if(await review(url,f.name,index,files.length)!=='ok')return}
        finally{URL.revokeObjectURL(url)}
        const a=await ctx.api('import',f)
        incoming.push({...a,checked:true,name:f.name,source:f.name})
      }
      const slots=j===undefined?[]:[...item.slots]
      incoming.forEach((a,k)=>slots[j??k]={...newSlot(),id:a.id})
      const ids=slots.map(a=>a.id).filter(Boolean)
      if(new Set(ids).size!==ids.length)return toast('图片重复，原槽位已保留')
      for(const a of incoming)if(!meta(a.id))assets.push(a)
      item.slots=slots;redraw()
    }finally{working=false}
  }
  async function commit(next){
    if(working)return
    working=true
    try{
      const draft=structuredClone(item)
      draft.steps=draft.steps.filter(a=>a.title.trim()||a.body.trim())
      if(draft.core==='C'){
        if([3].includes(draft.kind))return toast('本页需保留指定人物和原文。请另建批量快发项目。')
        if(!draft.photo||draft.mode!=='photo'||!meta(draft.photo)?.checked||['generated','direct','original','aiPortrait'].some(k=>meta(draft.photo)[k]))return toast('请先用「更换原片」指定已核对的实拍整图，或另建批量快发。')
        if(hasText()&&!await ask('快发仅展示调色实拍和角标。已确认的文字保留在项目中，切回精排即可恢复。继续？'))return
        draft.plog=true
        if(draft.kind!==8){draft.previousKind=draft.kind;draft.kind=8}
      }else if(draft.previousKind){
        if(draft.kind===8)draft.kind=draft.previousKind
        delete draft.previousKind
      }
      if(draft.core!=='A'&&draft.printMode){draft.savedPrintMode=draft.printMode;draft.printMode=''}
      if(draft.core==='A'&&draft.savedPrintMode&&draft.direct){draft.printMode=draft.savedPrintMode;delete draft.savedPrintMode}
      if(draft.core!=='C'&&layout().style==='collage'){
        const ids=draft.slots.map(x=>x.id)
        if(![2,3].includes(ids.length)||ids.includes('')||new Set(ids).size!==ids.length)return toast('拼版需要 2 或 3 张不同的已授权照片')
      }
      if(q.locks.photo&&JSON.stringify(draft.slots)!==JSON.stringify(q.slots||[]))return toast('图片已锁定，请先在专业微调中解锁')
      if(q.locks.text&&words(q)!==words(draft))return toast('文字已锁定，请先解锁后逐字核对')
      if(draft.unit&&!draft.number)return toast('请先填写已确认的数字')
      const changed=words(q)!==words(draft)
      if(changed&&!await ask('核对上图文字，原文「'+(words(q)||'空')+'」改为「'+(words(draft)||'空')+'」。确认后需重新定稿。'))return
      if(ctx.current().p!==p||p.pages[i]!==q)return toast('原项目已切换，请重新编辑')
      ctx.edit(()=>{
        Object.assign(q,draft);delete q.previousKind;delete q.savedPrintMode
        if(draft.previousKind)q.previousKind=draft.previousKind
        if(draft.savedPrintMode)q.savedPrintMode=draft.savedPrintMode
        p.assets=assets
        if(changed)Object.assign(p,{copyApproved:false,copyPreset:'',copyDrafts:{},copySource:''})
      })
      ctx.close()
      if(next)next()
      else toast('已应用到第 '+(i+1)+' 页，可撤销')
    }finally{working=false}
  }
  draw()
}
