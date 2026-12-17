import {setPhotoMode} from './assets.js'
const direct=(p,q)=>q.directRatio===(q.ratio||p.ratio)&&['direct','repair'].includes(q.printMode)
const whole = q => q.mode==='photo'
const source = (p,q) => direct(p,q)?q.direct:whole(q) ? q.photo : group(p,q).bg
const structured=(p,q)=>q.kind===4||q.variant==='schedule'||['countdown','lesson','story','collage'].includes(q.layout[q.ratio||p.ratio]?.style)
const minimal = (p,q) => q.layout[q.ratio||p.ratio].style==='minimal'
export const sizeNames = {'4:3':'横版 4:3','3:4':'小红书竖版 3:4','1:1':'朋友圈方图 1:1','2:3':'长竖画报 2:3','9:16':'长竖攻略 9:16'}
export const styleNames = {dark:'暗调静奢大片',sun:'温润日光画报',minimal:'极简纯字海报',gallery:'居中画廊展签',magazine:'纪实杂志',lesson:'白框插图+要点干货卡',collage:'上下两联或三联实拍拼版',story:'分段横线叙事长图',countdown:'巨型数字倒计时官宣版'}
const moodNames = {dark:'电影暗调',sun:'柔和日光',auto:'自动把文字底衬清楚'}
const densityNames = {tight:'紧凑',normal:'舒适',airy:'大气'}
let expanded=false
const $ = s => document.querySelector(s)
const num = i => String(i + 1).padStart(2,'0')
const group = (p,q) => p.groups['g'+q.group]
const names = {title:'标题 / 姓名',body:'正文',theme:'公共主题',date:'日期',place:'地点',info:'详情栏'}
const textDefaults = {x:0,y:0,zoom:100,tracking:0,wrap:0,weight:0}
const buttons = {fx:'暗房',bg:'背景',fg:'主体',text:'文字',logo:'标识'}
const clone = structuredClone
const btn = (k,v,cls='',disabled=false) =>
  `<button type="button" data-do="${k}" class="${cls}" ${disabled?'disabled':''}>${v}</button>`
const smallCache = new Map(), masters = new Map()
let serial=0, stripSeq=0, uiKey='', tab='fx', part='title', marker='', syncTo=''
let waiting, timer, painting=false, thumbsBusy=false, pendingThumbs
let observer
function signature(p,i) {
  const q=p.pages[i], g=group(p,q)
  return JSON.stringify([p.id,q.uid,p.ratio,issues(p,q),q.role,q.title,q.body,q.fields.map(k=>p.fields[k]),
    q.core,q.kind,q.steps,q.variant,q.slots,q.corner,q.number,q.unit,q.markSize,q.margin,q.ratio,p.brand?.id,p.brand?.color,p.brand?.palette,p.brand?.logo,q.color,q.palette,q.mode,q.photo,q.printMode,q.direct,q.directText,q.directRatio,q.logoRect,q.logoClean,q.fg,q.layout[q.ratio||p.ratio],g.bg,g[q.ratio||p.ratio]])
}
function parts(p,q) {
  const keys=new Set()
  if (q.title) keys.add('title')
  if (q.body) keys.add('body')
  const labels={theme:/主题|标题|活动名/,place:/地点|场馆|位置/,date:/时间|日期/}
  for (const i of q.fields) {
    const field=p.fields[i]
    if (!field?.value && !field?.show) continue
    keys.add(Object.keys(labels).find(k=>!keys.has(k)&&labels[k].test(field.label))||'info')
  }
  return [...keys]
}
function remember(cache,key,item,max) {
  if (cache.size>=max && !cache.has(key)) {
    const first=cache.keys().next().value
    URL.revokeObjectURL(cache.get(first).url)
    cache.delete(first)
  }
  cache.set(key,item)
}
function issues(p,q) {
  const g=group(p,q), out=[]
  if (!p.confirmed) out.push('请核对需求')
  if (direct(p,q))return q.direct?out:['请先导入整张海报']
  if (structured(p,q))return out
  if (whole(q)) {
    if (!q.photo && !minimal(p,q)) out.push('待补整张照片')
    if (q.photo && p.pages.some(x=>x!==q&&whole(x)&&q.group===x.group&&x.photo===q.photo)) out.push('这一组有重复照片')
  } else {
    if (!g.bg && !minimal(p,q)) out.push('待补背景')
    if (!q.fg && q.role==='系列分页') out.push('待补人物或产品')
    if (!q.fg && q.kind===3) out.push('待补原照')
  }
  for (const id of (whole(q) ? [q.photo] : [g.bg,q.fg]).filter(Boolean)) {
    const a=p.assets.find(x=>x.id===id)
    if (!a?.checked) out.push('素材待检查或重新定位')
    else if (!whole(q)&&id===q.fg) {
      const same=p.pages.filter(x=>x.group===q.group)
      if ((q.role==='系列分页'||same.length>1)&&!a.alpha) out.push('请使用去过背景的人物或产品图')
      if (same.some(x=>x!==q&&!whole(x)&&x.fg===id)) out.push('同组重复动作')
    }
  }
  if (q.core!=='C'&&!(q.title||q.body||q.fields.length)) out.push('待补上图文字')
  return [...new Set(out)]
}
async function render(ctx,i,mode,small) {
  const r=await ctx.request('preview',{p:ctx.p,i,mode,small})
  const info=JSON.parse(r.headers.get('X-Render') || '{}')
  return {url:URL.createObjectURL(await r.blob()),warnings:info.warnings||[],boxes:info.boxes||[]}
}
function notify(msg,warn=false) {
  $('#status').textContent=msg
  $('#status').classList.toggle('warn',warn)
}
function ready(ctx,yes) {
  const b=$('#tools [data-do="final"]')
  if (b) b.disabled=!yes && !ctx.p.pages[ctx.i].final
}
function strip(ctx) {
  const {p,i,esc,mode}=ctx, wrap=$('#strip'), old=wrap.scrollLeft
  const stage=$('#stage')
  const id=++stripSeq
  const jobs=[]
  const markup=grid=>p.pages.map((q,n)=>{
    const label=num(n)+' '+esc(q.name||q.role)+(q.final?' ✓':'')
    return `<button type="button" title="${label}" class="${n===i?'on':''}" data-page="${n}">
      <img alt="等待预览" data-thumb="${n}">${label}</button>`
  }).join('')
  wrap.innerHTML=markup(false)
  wrap.scrollLeft=old
  const selected=wrap.children[i]
  if (selected && (selected.offsetLeft - wrap.offsetLeft < old ||
      selected.offsetLeft - wrap.offsetLeft + selected.offsetWidth > old+wrap.clientWidth)) {
    wrap.scrollLeft=selected.offsetLeft-wrap.offsetLeft-(wrap.clientWidth-selected.offsetWidth)/2
  }
  if (mode==='grid') {
    const top=stage.scrollTop
    stage.className='grid'
    stage.innerHTML=markup(true)
    stage.scrollTop=top
  }
  function pick(event) {
    const b=event.target.closest('[data-page]')
    if (b) ctx.pick(+b.dataset.page)
  }
  wrap.onclick=pick
  if (mode==='grid') stage.onclick=pick
  p.pages.forEach((q,n)=>{
    const key=signature(p,n)
    const nodes=[...document.querySelectorAll('[data-thumb="'+n+'"]')]
    const paint=entry=>{
      for (const img of nodes) {
        img.src=entry.url
        img.alt=q.name||q.role
        img.title=[...issues(p,q),...entry.warnings].join(' · ')
      }
    }
    if (!source(p,q)&&!minimal(p,q)&&!structured(p,q)) {
      nodes.forEach(img=>{
        const slot=document.createElement('span')
        slot.className='empty-thumb'
        slot.textContent=whole(q)?'待补照片':'待补背景'
        img.replaceWith(slot)
      })
    } else if (smallCache.has(key)) paint(smallCache.get(key))
    else jobs.push({key,n,nodes,paint})
  })
  pendingThumbs={ctx,jobs,id}
  if (!thumbsBusy) runThumbs()
}
async function runThumbs() {
  thumbsBusy=true
  try {
    while (pendingThumbs?.jobs.length) {
      const {ctx,jobs,id}=pendingThumbs
      const {key,n,nodes,paint}=jobs.shift()
      if (!nodes[0].isConnected || signature(ctx.p,n)!==key) continue
      try {
        let entry=smallCache.get(key)
        if (!entry) {
          entry=await render(ctx,n,'full',true)
          remember(smallCache,key,entry,96)
        }
        if (id===stripSeq && signature(ctx.p,n)===key) paint(entry)
      } catch(error) {
        for (const img of nodes) {img.alt='请检查素材';img.title=error.message}
      }
    }
  } finally { thumbsBusy=false }
}

function annotate(ctx,img,boxes) {
  const {p,i,mode}=ctx, q=p.pages[i]
  const stage=$('#stage')
  function pins() {
    if (!img.isConnected) return
    stage.querySelectorAll('.ed-pin').forEach(x=>x.remove())
    const comments=p.annotations.filter(a=>a.uid===q.uid && a.ratio===(q.ratio||p.ratio))
    if (mode==='raw'||mode==='bg') return
    comments.forEach((a,k)=>{
      const pin=document.createElement('button')
      pin.className='ed-pin'
      pin.style.left=img.offsetLeft+img.clientWidth*a.x/100+'px'
      pin.style.top=img.offsetTop+img.clientHeight*a.y/100+'px'
      pin.textContent=k+1
      pin.title=a.note
      pin.onclick=async()=>{
        const text=await ctx.ask('修改批注，清空文字可删除',a.note)
        if (text!==null && text.trim()!==a.note) ctx.edit(()=>{
          if (text.trim()) Object.assign(a,{note:text.trim(),rev:p.rev})
          else p.annotations.splice(p.annotations.indexOf(a),1)
        })
      }
      stage.append(pin)
    })
  }
  observer?.disconnect()
  observer=new ResizeObserver(pins)
  observer.observe(img)
  pins()
  img.onclick=async event=>{
    const rect=img.getBoundingClientRect()
    const x=(event.clientX-rect.left)/rect.width*100,y=(event.clientY-rect.top)/rect.height*100
    if (marker==='note') {
      marker=''
      const note=(await ctx.ask('第 '+num(i)+' 页 · 添加位置批注',''))?.trim()
      if (note) ctx.edit(()=>p.annotations.push({uid:q.uid,rev:p.rev,ratio:q.ratio||p.ratio,x:+x.toFixed(1),y:+y.toFixed(1),note}))
      else ctx.refresh()
      return
    }
    if (marker==='spot') {
      marker=''
      const g=group(p,q)
      if (g.locks.fx) return ctx.toast('请先解锁暗房')
      ctx.edit(()=>Object.assign(g[q.ratio||p.ratio].fx,{cx:Math.round(x),cy:Math.round(y)}))
      return
    }
    const box=boxes.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)
    if (box?.key in names) {tab='text';part=box.key}
    else if (box?.key==='logo') tab='logo'
    else tab=whole(q)||mode==='bg'||!q.fg?'bg':'fg'
    controls(ctx,true)
  }
}
function empty(ctx,message,retry=false) {
  $('#stage').innerHTML='<div class="empty"><h3>'+ctx.esc(message)+'</h3>'+btn('media','查看摄影素材','primary')+
    (retry?' '+btn('retry','重试预览'):'')+'</div>'
  $('#stage button').onclick=ctx.media
  if (retry) $('#stage [data-do="retry"]').onclick=ctx.refresh
  notify('第 '+num(ctx.i)+' 页 · 请在摄影素材中检查用图',true)
  ready(ctx,false)
}
async function paint() {
  if (painting || !waiting) return
  painting=true
  const job=waiting
  waiting=null
  const {ctx,id,key,host,mode}=job
  const valid=()=>id===serial && host.isConnected
  try {
    if (!valid()) return
    let entry=masters.get(key)
    if (!entry) {
      entry=await render(ctx,ctx.i,mode,false)
      remember(masters,key,entry,4)
    }
    if (!valid()) return
    const {p,i}=ctx, q=p.pages[i],img=new Image()
    img.src=entry.url
    img.alt=q.name||q.role
    img.id='art'
    img.draggable=false
    if (ctx.mode==='phone') img.style.maxWidth='min(390px,96%)'
    await img.decode()
    if (!valid()) return
    $('#stage').replaceChildren(host,img)
    const warnings=[...new Set([...issues(p,q),...entry.warnings])]
    const hint=marker==='note'?'点击画布添加批注':marker==='spot'?'点击画布移动聚光中心':
      mode==='bg'?'仅显示背景与暗房':mode==='raw'?'原图对照 · 未调光':
      ctx.mode==='phone'?'手机预览 · '+img.clientWidth+' px':'点击画布选取文字、标识或摄影图层'
    notify([img.naturalWidth+' × '+img.naturalHeight,...warnings,hint].join('　·　'),!!warnings.length)
    ready(ctx,mode==='full'&&!warnings.length)
    annotate(ctx,img,entry.boxes)
  } catch(error) {
    if (valid()) empty(ctx,error.message,true)
  } finally {
    painting=false
    if (waiting) paint()
  }
}
export function showArt(ctx,instant=false) {
  const {p,i}=ctx,q=p.pages[i],stage=$('#stage'),id=++serial
  ready(ctx,false)
  clearTimeout(timer)
  waiting=null
  observer?.disconnect()
  const mode=['raw','bg'].includes(ctx.mode)?ctx.mode:'full'
  if (ctx.mode==='grid') {
    if (!instant) timer=setTimeout(()=>strip(ctx),220)
    const missing=p.pages.filter(a=>issues(p,a).length).length
    notify(missing?missing+' 页待核对素材':'整套预览 · 点击任意页面进入编辑',!!missing)
    return
  }
  stage.onclick=null
  stage.className=''
  if (!source(p,q)&&!minimal(p,q)&&!structured(p,q)) return empty(ctx,issues(p,q).join(' · '))
  const key=mode+signature(p,i)
  const uid=p.id+q.uid+(q.ratio||p.ratio)+mode
  if (stage.dataset.artKey!==uid || !$('#art')) stage.replaceChildren()
  stage.dataset.artKey=uid
  if ($('#art')) $('#art').onclick=null
  stage.querySelectorAll('.ed-pin,.ed-host').forEach(el=>el.remove())
  const host=document.createElement('span')
  host.className='ed-host'
  host.hidden=true
  stage.append(host)
  notify('正在生成第 '+num(i)+' 页高清预览…')
  function enqueue() {
    if (!host.isConnected || id!==serial) return
    waiting={ctx,id,key,host,mode}
    paint()
  }
  if (instant||masters.has(key)) enqueue()
  else timer=setTimeout(enqueue,170)
}

const pagesLabel=(p,list)=>'第 '+list.map(q=>num(p.pages.indexOf(q))).join('、')+' 页'
function layoutLocked(p,q) {
  return q.locks.style||q.locks.density||q.locks.text||parts(p,q).some(k=>q.locks[k])
}
function series(p,q) {
  const groups=new Map()
  for (const row of p.pages) {
    if (!groups.has(row.group)) groups.set(row.group,[])
    groups.get(row.group).push(row)
  }
  if (groups.get(q.group)?.length>1) return groups.get(q.group)
  const others=[...groups.values()].filter(rows=>rows.length>1)
  if (others.length===1 && (p.pages[0]===q || /主图|主海报|封面/.test(q.role))) return others[0]
  return []
}
function switchSize(ctx,value) {
  if (!(value in sizeNames)) return
  if (ctx.p.ratio===value&&!ctx.p.pages.some(x=>x.ratio&&x.ratio!==value)) return ctx.toast('当前已是'+sizeNames[value])
  ctx.edit(()=>{ctx.p.ratio=value;for(const row of ctx.p.pages)delete row.ratio})
  ctx.toast('全部 '+ctx.p.pages.length+' 页已切换为'+sizeNames[value]+'，请检查文字和取景')
}
function syncSeries(ctx) {
  const {p,i,toast}=ctx,q=p.pages[i],list=series(p,q)
  if (!list.length) return toast('未找到适用的系列，请先在需求核对中指定同一组')
  const src=group(p,q),dest=group(p,list[0]),r=q.ratio||p.ratio
  const peers=list.filter(x=>x!==q)
  const l=q.layout[r],fields=['style','density','text']
  const apply=x=>{
    const copy={style:l.style||'dark',density:l.density||'normal',text:clone(x.layout[r].text)}
    for (const key of parts(p,x)) {
      if (!parts(p,q).includes(key)) continue
      if (l.text[key]) copy.text[key]=clone(l.text[key])
      else delete copy.text[key]
    }
    return copy
  }
  const changes=peers.map(x=>[x,apply(x)]).filter(([x,copy])=>fields.some(k=>
    JSON.stringify(x.layout[r][k]??({style:'dark',density:'normal'})[k])!==JSON.stringify(copy[k])))
  const fx=src!==dest&&JSON.stringify(src[r].fx)!==JSON.stringify(dest[r].fx)
  if (changes.some(([x])=>layoutLocked(p,x)) || (fx&&dest.locks.fx)) {
    return toast('系列中的版式、文字或光影已锁定，未做更改')
  }
  const scope=pagesLabel(p,list)
  if (!fx&&!changes.length) return toast(scope+' 的版式与光影已一致，无需重复同步')
  ctx.edit(()=>{
    if (fx) dest[r].fx=clone(src[r].fx)
    for (const [x,copy] of changes) Object.assign(x.layout[r],copy)
  })
  toast(scope+' 已同步版式与光影，各页图片、取景和文字保留')
}

function quick(ctx,kind,v) {
  const {p,i,edit,toast,db}=ctx,q=p.pages[i],g=group(p,q),r=q.ratio||p.ratio,l=q.layout[r]
  if (kind==='ratio') return switchSize(ctx,v)
  if (kind==='mood') {
    if (g.locks.fx) return toast('这一组光影已锁定，请先在专业微调中解锁')
    const f=g[r].fx, auto=v==='auto'||v==='shade'
    let fx,name
    if (auto) {
      const boxes=masters.get('full'+signature(p,i))?.boxes.filter(b=>b.key!=='logo')||[]
      const right=boxes.length?Math.max(...boxes.map(b=>b.x+b.w)):f.edge
      fx={...f,light:v==='shade'?false:f.light,
        space:Math.min(100,Math.max(92,f.space+12)),
        edge:Math.min(100,Math.max(f.edge,Math.round(right+4))),soft:Math.max(22,f.soft)}
    } else {
      name=Object.keys(db.presets)[v==='sun'?1:0]
      if (!name) return toast('当前品牌未配置这一套光影')
      fx=clone(db.presets[name])
    }
    const scope=pagesLabel(p,p.pages.filter(x=>x.group===q.group))
    const summary=v==='shade'?'加强文字下方暗部':moodNames[v]
    if (JSON.stringify(fx)===JSON.stringify(f)) return toast(scope+' 已应用该氛围，无需重复调整')
    edit(()=>{g[r].fx=fx;if(name)p.direction=name})
    return toast(scope+' · '+summary)
  }
  if (layoutLocked(p,q) || kind==='style'&&(
    q.locks.logo||q.locks.photo||q.locks.fg||g.locks.bg||g.locks.fx
  )) return toast('当前页有锁定项，未更改版式或松紧。请在专业微调中解锁')
  if (kind!=='density'&&kind!=='style') return
  const label=(kind==='density'?densityNames:styleNames)[v]
  if (!label) return
  if ((l[kind] || (kind==='density'?'normal':'dark'))===v) return toast('当前已是'+label)
  edit(()=>{l[kind]=v})
  toast('仅第 '+num(i)+' 页 · '+label+(v==='minimal'?'，需要人物的页面请在定稿前换回带图版式':''))
}

async function titleSize(ctx,delta) {
  const {p,i,toast}=ctx,q=p.pages[i],r=q.ratio||p.ratio
  const key=q.title?'title':parts(p,q).includes('theme')?'theme':null
  if (!key) return toast('本页没有标题，请在需求核对中指定')
  if (q.locks[key]||q.locks.text||q.locks.style) return toast('本页标题或版式已锁定，未做更改')
  const l=q.layout[r]
  const zoom=(l.text[key]?.zoom??100)+delta
  if (zoom<60||zoom>175) return toast('已达建议字号范围，请调整换行或排版松紧')
  const data={...l.text[key],zoom}
  const test=clone(p)
  test.pages[i].layout[r].text[key]=data
  const check=serial
  if (source(p,q)||minimal(p,q)||structured(p,q)) {
    try {
      const sample=await render({...ctx,p:test},i,'full',false)
      if (check!==serial) {URL.revokeObjectURL(sample.url);return}
      const problem=sample.warnings.find(t=>/超出|越界|溢出|重叠|遮挡|字号偏小|裁字/.test(t))
      if (problem) {
        URL.revokeObjectURL(sample.url)
        return toast(problem+'。已保留原稿，可先试紧凑排版或调节换行')
      }
      remember(masters,'full'+signature(test,i),sample,4)
    } catch {
      return toast('未能检查标题是否超出画面，已保留原稿，请检查图片后重试')
    }
  }
  if (check!==serial) return
  ctx.edit(()=>{l.text[key]=data})
  toast('仅第 '+num(i)+' 页 · 标题已'+(delta>0?'放大':'缩小')+'一级')
}
async function spoken(ctx,input) {
  if (direct(ctx.p,ctx.p.pages[ctx.i])) return ctx.toast('当前为完整海报，请先退回精排或使用局部修改')
  const s=input.trim().replace(/[\s，。！!、,.～~]/g,'').replace(/^(请|麻烦|帮我|请帮我|把|将)+/,'').replace(/(吧|啦|谢谢)$/,'')
  if (/^(主标题|标题|大标题|标题字|标题字号|标题字体)(再|稍微|稍|调|改|变|弄|放|放得|改得|调得)*(大|放大|增大|加大)(一|几)?(点|点儿|些|下|号|级|一点点)?$/.test(s)) return titleSize(ctx,5)
  if (/^(主标题|标题|大标题|标题字|标题字号|标题字体)(再|稍微|稍|调|改|变|弄|缩|缩得|改得|调得)*(小|缩小|减小)(一|几)?(点|点儿|些|下|号|级|一点点)?$/.test(s)) return titleSize(ctx,-5)
  if (/^((文字|字)(下面|下方|后面|底下)的?)?(背景|底图|底色)(再|稍微|调|压|变|加|弄|改|降)*(暗|深)(一?点|一?些|一点点|下来)?((让|使)?(文字|字|文案)(更|看得|看起来更)?(清楚|清晰|好读|明显)(一?点)?)?$/.test(s)
      || /^(压暗|加深|调暗)(文字|字)?(背景|底图|底色)(一?点)?$/.test(s)) return quick(ctx,'mood','shade')
  if (/^(改成|切到|切成|换|换成|切换到|切换成|调成|改为|换为|用|换个)?(温润|柔和|温暖|自然|暖)?(日光|阳光)(画报|风格|风|效果|感|氛围)?$/.test(s)) return quick(ctx,'mood','sun')
  if (/^(一键)?(同步|应用|套用|用)(给|到|在)?(全部|所有|整组|这一组|这组|全套|整套|同组)?(系列页|系列图|系列页面|系列分页|系列|页面|分页)$/.test(s)) return syncSeries(ctx)
  if (/^(改|切|换|调|调整|切换|使用|用)?(为|成|到)?(小红书)?(竖版|竖图|竖屏|纵版|竖向|3[:：比]4)(3[:：比]4)?$/.test(s)) return switchSize(ctx,'3:4')
  ctx.toast('没听懂，原稿未改。可试“标题大一点”“背景压暗让字清楚”或“换成温润日光风格”')
}
function speech(ctx) {
  const box=$('#speak')
  if (!box) return
  if (!box.querySelector('input') || box.dataset.project!==ctx.p.id) {
    box.dataset.project=ctx.p.id
    box.innerHTML='<label for="ed-voice">说句人话直接改图</label><input id="ed-voice" autocomplete="off" maxlength="120" placeholder="标题大一点 / 换成温润日光风格">'+btn('go','改图','primary')
  }
  const field=box.querySelector('input'),submit=box.querySelector('button')
  async function go() {
    if (submit.disabled||!field.value.trim()) return
    const s=field.value
    submit.disabled=true
    try {
      await spoken(ctx,s)
      if (field.value===s) field.select()
    } finally {submit.disabled=false}
  }
  submit.onclick=go
  field.onkeydown=e=>{if (!e.isComposing&&e.key==='Enter') {e.preventDefault();go()}}
}
function simple(ctx) {
  const {p,i}=ctx,q=p.pages[i],l=q.layout[q.ratio||p.ratio],g=group(p,q)
  const current=Object.keys(ctx.db.presets).findIndex(k=>JSON.stringify(ctx.db.presets[k])===JSON.stringify(g[q.ratio||p.ratio].fx))
  const rows=(kind,labels,active)=>'<div class="ed-options ed-'+kind+'">'+Object.entries(labels).map(([k,label])=>
    '<button type="button" data-quick="'+kind+'" data-value="'+k+'" aria-pressed="'+(active===k)+'">'+label+'</button>').join('')+'</div>'
  const peers=p.pages.filter(x=>x.group===q.group)
  const head='<div class="ed-source"><b>'+({A:'AI 设计与改图',B:'精排与拼版',C:'实拍批量快发'}[q.core]||'精排与拼版')+'</b>　'+btn('produce','切换与编辑')+'</div>'
  const imports='<div class="ed-bottom">'+btn('generate','AI 生成本页无字配图','primary')+'</div><div class="ed-bottom">'+btn('importDirect','导入整稿与无字图')+btn('localEdit','基于当前画面让 AI 局部修改')+'</div>'
  if(direct(p,q))return head+'<div class="ed-simple"><h4>当前使用完整海报</h4><p>保留原图尺寸，文字与标识不重复叠印。</p><div class="ed-bottom">'+btn('repairDirect','用官方 Logo 修正')+btn('restore','退回工作台精排')+'</div>'+imports+'</div>'
  return head+'<div class="ed-simple"><h4>杂志版式</h4>'+rows('style',styleNames,l.style||'dark')+
    (minimal(p,q)?'<small>需要人物的页面，定稿前请换回带图版式。</small>':'')+
    '<h4>画面氛围</h4>'+rows('mood',moodNames,current===0?'dark':current===1?'sun':'auto')+
    '<small>影响'+pagesLabel(p,peers)+'</small>'+
    '<h4>排版松紧</h4>'+rows('density',densityNames,l.density||'normal')+
    '<h4>画幅</h4>'+rows('ratio',sizeNames,q.ratio||p.ratio)+
    '<div class="ed-bottom">'+btn('media','选图与更换素材')+' '+btn('series','同步给全部系列页')+'</div>'+imports+'</div>'
}

function controls(ctx,top=false) {
  const {p,i,edit,esc,toast,db}=ctx,q=p.pages[i],g=group(p,q),ratio=q.ratio||p.ratio
  const right=$('#right'), scroll=right.scrollTop
  if (top) expanded=true
  if (whole(q)&&tab==='fg') tab='bg'
  const isText=tab==='text', shared=tab==='fx'||(tab==='bg'&&!whole(q))
  const textKeys=parts(p,q)
  if (!textKeys.includes(part)) part=textKeys[0]||'title'
  const key=isText?part:tab==='bg'&&whole(q)?'photo':tab, owner=shared?g:q
  const locked=!!owner.locks[key]
  const peers=p.pages.filter(x=>x.group===q.group&&(!['bg','fg'].includes(tab)||whole(x)===whole(q)))
  const pages=xs=>xs.map(x=>num(p.pages.indexOf(x))).join('、')
  const targets=peers.filter(x=>x!==q&&!x.locks[key])
  const presets=Object.keys(db.presets)
  const groups=[...new Set(p.pages.map(x=>x.group))].sort((a,b)=>
    p.pages.filter(x=>x.group===b).length-p.pages.filter(x=>x.group===a).length)
  if (!groups.includes(syncTo)) syncTo=groups[0]
  function value(x=q) {
    const l=x.layout[ratio]
    if (shared) return g[ratio][key==='bg'?'crop':'fx']
    if (isText) return {...textDefaults,...l.text[key]}
    if (key==='photo') return l.crop||{x:50,y:50,zoom:100}
    return l[key==='fg'?'subject':'logo']
  }
  function put(v,x=q) {
    const l=x.layout[ratio]
    if (shared) g[ratio][key==='bg'?'crop':'fx']=clone(v)
    else if (isText) l.text[key]=clone(v)
    else if (key==='photo') l.crop=clone(v)
    else l[key==='fg'?'subject':'logo']=clone(v)
  }
  const v=value()
  const range=(k,label,min=0,max=100,step=1)=>
    `<label class="slider">${label}<input type="range" data-key="${k}" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${+v[k]}"><output>${+v[k]}</output></label>`
  const header=s=>'<h4>'+s+'</h4>'
  const toggle=(k,label)=>`<label class="ed-check"><input type="checkbox" data-check="${k}" ${v[k]?'checked':''}> ${label}</label>`
  const opt=(k,text,current)=>`<option value="${esc(k)}" ${k===current?'selected':''}>${esc(text)}</option>`
  const style=`<style>
  #right .ed-simple h4{font-size:14px;font-weight:600;margin:15px 0 7px}
  #right .ed-simple h4:first-child{margin-top:0}
  #right .ed-options{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:6px}
  #right .ed-options button{font-size:12px;padding:8px 3px;line-height:1.4;min-height:38px}
  #right .ed-options [aria-pressed=true]{background:#e6f0e9;color:#164937;border-color:#578579;font-weight:600}
  #right .ed-mood button:last-child,#right .ed-ratio button:last-child{grid-column:1/-1}
  #right .ed-density{grid-template-columns:repeat(3,minmax(0,1fr))}
  #right .ed-simple .ed-bottom{display:flex;flex-wrap:wrap;gap:5px}
  #right .ed-simple .ed-bottom button{flex:auto;padding:6px;font-size:12px}
  #right details{border-top:1px solid var(--line);margin-top:14px}
  #right summary{cursor:pointer;font-size:13px;line-height:1.7;padding:12px 0;color:var(--green);font-weight:bold}
  #right .ed-source button{padding:3px 5px;margin-top:4px}
  #speak{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 14px 12px;background:#f9faf7;font-size:13px}
  #speak input{flex:1 1 125px;font-size:13px}
  #speak label{font-weight:600;color:var(--green)}
  #speak:empty{display:none}
  #right fieldset{border:0;padding:0;margin:0;min-width:0}#right fieldset:disabled{opacity:.65}
  #right h4{font-weight:600;font-size:13px;margin:14px 0 4px;color:var(--green)}
  #right .ed-tabs{display:flex;gap:2px;background:#eff2ed;border-radius:7px;padding:3px;margin:0 0 12px}
  #right .ed-tabs button{flex:1;padding:6px 0;border:0;font-size:12px}
  #right .ed-tabs button:not(.active){background:none}
  #right .ed-lock{display:flex;align-items:center;gap:5px;margin:4px 0 9px}
  #right .ed-lock small{flex:1;overflow-wrap:anywhere}
  #right .ed-lock button{padding:3px 7px;font-size:12px}
  #right select{width:100%;margin-bottom:7px;font-size:13px}
  #right .ed-check{display:flex;align-items:center;gap:5px;margin:8px 0;font-size:13px}
  #right .ed-bottom{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}
  #right .preset{font-size:12px;text-align:left}
  #right .preset i{flex:none;width:39px;height:30px}
  #right .ed-source{font-size:12px;overflow-wrap:anywhere;color:var(--muted);margin-bottom:8px}
  #stage .ed-pin{position:absolute;transform:translate(-50%,-50%);border-radius:50%;padding:0;width:25px;height:25px;color:white;background:#bc362f;font-weight:bold;box-shadow:0 1px 7px #16291e66;border:1px solid #fff}
  #stage.grid button{width:100%;overflow-wrap:anywhere}
  #stage.grid img{display:block;object-fit:contain;margin-bottom:6px}
  #strip{position:relative;flex-shrink:0}
  #tools button{font-size:12px}
  #tools select{font-size:12px}
  </style>`
  let body=''
  if (tab==='fx') {
    body=presets.map((name,n)=>`<button class="preset ${n?'sun':''}" data-preset="${n}"><i></i>${esc(name)}</button>`).join('')+
      header('方向光与窗影')+range('side','侧光强度')+range('window','窗影强度')+
      header('主体柔聚光')+range('spot','聚光强度')+range('cx','水平中心')+range('cy','垂直中心')+range('radius','照明范围',5,100)+
      btn('spot',marker==='spot'?'取消选点':'在画布定位光心',marker==='spot'?'active':'')+
      header('文字底色衬托')+toggle('light',v.light?'柔白渐变 · 取消切回暗部':'自然暗部 · 勾选改用柔白')+
      range('space','渐变强度')+range('edge','覆盖位置')+range('soft','过渡范围',1,100)+
      header('色彩与质感')+range('temp','色温',-100,100)+range('green','品牌色校正')+
      range('vignette','自然暗角')+range('grain','胶片质感')
  } else if (tab==='bg'||tab==='fg') {
    const asset=p.assets.find(a=>a.id===(tab==='fg'?q.fg:source(p,q)))
    body='<div class="ed-source">'+esc(asset?.name||'未分配摄影素材')+'</div>'+btn('media','选图与更换素材')+
      (tab==='bg'?header(whole(q)?'本页照片取景':'背景取景')+range('zoom','放大比例',100,350)+range('x','横向焦点')+range('y','纵向焦点'):
        header('主体位置与蒙版')+range('zoom','主体高度',15,200)+range('x','中心位置',-20,120)+
        range('y','底部位置',10,185)+range('fade','左侧渐隐')+toggle('flip','水平镜像'))
  } else if (tab==='logo') {
    body='<small>官方标识等比缩放，锚点为右上角。</small>'+
      range('zoom','大小比例',40,180)+range('x','右侧位置',10,100,.5)+range('y','顶部位置',0,95,.5)
  } else {
    const weights={0:'版式默认',200:'极细',300:'细体',450:'标准',700:'加粗'}
    if (v.weight && !weights[v.weight]) weights[v.weight]='当前粗细'
    body=range('zoom','字号比例',60,175)+range('tracking','字间距',-10,30)+
      range('wrap','每行字数',0,45)+'<small>每行字数设为 0 时自动换行。</small>'+
      header('字体粗细')+'<select aria-label="字体粗细" data-weight>'+Object.entries(weights).map(([w,t])=>opt(+w,t,v.weight)).join('')+'</select>'+
      header('位置偏移')+range('x','横向偏移',-70,70,.5)+range('y','纵向偏移',-70,70,.5)
  }
  const sync=tab==='fx'?`<div class="ed-bottom">
    <b>同步当前光影</b><p><small>仅覆盖目标组 ${esc(ratio)} 暗房，保留背景、动作与文字。</small></p>
    <select aria-label="同步目标组" data-group>${groups.map((name,n)=>
      opt(n,name+' · '+pages(p.pages.filter(x=>x.group===name))+' 页',groups.indexOf(syncTo))).join('')}</select>
    ${btn('sync','同步到目标组')}</div>`:''
  const visibleTabs=whole(q)?{fx:'光影',bg:'照片',text:'文字',logo:'标识'}:buttons
  right.innerHTML=style+simple(ctx)+
    '<details '+(expanded?'open':'')+'><summary>'+(expanded?'收起':'展开')+'专业微调</summary>'+
    '<div class="ed-source">'+(whole(q)?'整张照片直接用':'共用背景换人物或产品')+' · '+btn('method','切换用图方式')+'</div>'+
    '<div class="ed-tabs">'+Object.entries(visibleTabs).map(([k,label])=>btn(k,label,tab===k?'active':'')).join('')+'</div>'+
    (isText?'<select aria-label="文字图层" data-part>'+textKeys.map(k=>opt(k,names[k],part)).join('')+'</select>':'')+
    `<div class="ed-lock"><small>${shared?'这一组系列图 · '+pages(peers)+' 页':'本页 · '+num(i)} · ${esc(ratio)}</small>${btn('lock',locked?'解锁图层':'锁定图层',locked?'active':'')}</div>
    <fieldset ${locked||(isText&&!textKeys.length)?'disabled':''}>${body}<div class="row ed-bottom">${btn('reset','复位本层')}</div></fieldset>
    ${isText?btn('brief','回需求核对改字'):''}
    ${!shared && key!=='photo' && peers.length>1?'<div class="ed-bottom"><p><small>仅复制本层参数，跳过锁定页，保留各页内容。</small></p>'+btn('apply','应用至组内 '+(pages(targets)||'无可用')+' 页','',!targets.length)+'</div>':''}
    ${sync}<div class="ed-bottom">${btn('styleLock',q.locks.style?'解锁版式':'锁定版式',q.locks.style?'active':'')}</div></details>`
  const more=right.querySelector('details')
  more.hidden=direct(p,q)
  more.ontoggle=()=>{
    if (!more.isConnected) return
    expanded=more.open
    more.querySelector('summary').textContent=(expanded?'收起':'展开')+'专业微调'
    if (expanded && !scroll) right.scrollTop=more.offsetTop-right.offsetTop
  }
  right.scrollTop=top?more.offsetTop-right.offsetTop:scroll
  function set(k,val,light=false) {
    if (locked) return
    const change=()=>put({...value(),[k]:val})
    if (!light) return edit(change)
    // 每次滑动仅保留一个撤销起点。第一步已使相关定稿失效。
    if (dragging!==k) {dragging=k;edit(change,true)}
    else {change();showArt(ctx)}
  }
  let dragging=''
  right.oninput=event=>{
    const el=event.target
    if (el.dataset.key) {
      el.nextElementSibling.value=el.value
      set(el.dataset.key,+el.value,true)
    }
  }
  right.onchange=event=>{
    const el=event.target
    if (el.dataset.key) {
      if (value()[el.dataset.key]!==+el.value) set(el.dataset.key,+el.value,true)
      ctx.refresh()
      right.querySelector('[data-key="'+el.dataset.key+'"]')?.focus({preventScroll:true})
    } else if (el.dataset.check) set(el.dataset.check,el.checked)
    else if (el.hasAttribute('data-weight')) set('weight',+el.value)
    else if (el.hasAttribute('data-part')) {part=el.value;controls(ctx,true)}
    else if (el.hasAttribute('data-group')) syncTo=groups[+el.value]
  }
  right.onclick=event=>{
    const b=event.target.closest('button')
    if (!b||b.disabled) return
    const action=b.dataset.do
    if (b.dataset.quick) return quick(ctx,b.dataset.quick,b.dataset.value)
    if (action in buttons) {tab=action;marker='';controls(ctx,true);return}
    if (b.hasAttribute('data-preset')&&!locked) {
      const name=presets[+b.dataset.preset]
      return edit(()=>{put(db.presets[name]);p.direction=name})
    }
    switch (action) {
      case 'method': setPhotoMode(ctx,q,whole(q)?'layers':'photo');break
      case 'series': syncSeries(ctx);break
      case 'styleLock': edit(()=>{q.locks.style=!q.locks.style});break
      case 'lock': edit(()=>{owner.locks[key]=!locked});break
      case 'brief': ctx.brief();break
      case 'media': ctx.media();break
      case 'generate': ctx.generate();break
      case 'produce':ctx.produce();break
      case 'importDirect':ctx.importDirect();break
      case 'repairDirect':ctx.repairDirect();break
      case 'localEdit':ctx.localEdit();break
      case 'restore':edit(()=>{q.printMode='';q.core='B'});break
      case 'spot':
        marker=marker==='spot'?'':'spot'
        ctx.setMode('full');break
      case 'sync': {
        const dest=p.groups['g'+syncTo]
        if (dest===g) return toast('当前组共用同一套光影，组内已同步')
        if (dest.locks.fx) return toast('目标组暗房已锁定')
        edit(()=>{dest[ratio].fx=clone(g[ratio].fx)})
        toast('已同步至 '+syncTo+' 组');break
      }
      case 'apply':
        if (!shared&&targets.length) {
          const unlocked=targets.filter(x=>!x.locks[key])
          if (!unlocked.length) return toast('目标页面已锁定')
          edit(()=>unlocked.forEach(x=>put(value(),x)))
          toast('已应用至 '+pages(unlocked)+' 页')
        }
        break
      case 'reset': {
        if (locked) return
        const wide=ratio==='4:3'
        const defaults={fx:db.presets[p.direction]||db.presets[presets[0]],bg:{x:50,y:50,zoom:100},
          fg:{x:wide?74:63,y:wide?100:68,zoom:wide?81:58,flip:false,fade:0},
          logo:{x:94,y:6,zoom:100}}
        edit(()=>{if (isText) delete q.layout[ratio].text[key];else put(defaults[tab])})
      }
    }
  }
}

export function editor(ctx) {
  const {p,i,mode,esc,edit}=ctx,q=p.pages[i]
  const key=p.id+q.uid+(q.ratio||p.ratio)
  if (uiKey!==key) {
    marker=''
    if (!uiKey.startsWith(p.id)) {tab='fx';syncTo='';expanded=false}
    if (tab==='text'||part==='title') part=q.title?'title':q.fields.length?'theme':'body'
    uiKey=key
  }
  const tools=$('#tools')
  tools.innerHTML=`<b title="${esc(q.name)}">${num(i)} / ${num(p.pages.length-1)}</b>
    <select aria-label="画布比例">${Object.keys(sizeNames).map(r=>`<option value="${r}" ${r===(q.ratio||p.ratio)?'selected':''}>${sizeNames[r]}</option>`).join('')}</select>`+
    Object.entries({full:'画布',phone:'手机',grid:'整套',raw:'原图',...(!whole(q)&&{bg:'背景层'})}).map(([k,t])=>btn(k,t,mode===k?'active':'')).join('')+
    '<span class="spacer"></span>'+btn('note',marker==='note'?'取消批注':'批注',marker==='note'?'active':'')+
    btn('final',q.final?'取消定稿':'确认定稿',q.final?'':'primary',!q.final)
  tools.onchange=event=>{
    const ratio=event.target.value
    if (ratio!==(q.ratio||p.ratio)) switchSize(ctx,ratio)
  }
  tools.onclick=event=>{
    const button=event.target.closest('button')
    if (!button||button.disabled) return
    const k=button.dataset.do
    if (k==='final') return edit(()=>{q.final=!q.final})
    if (k==='note') {
      marker=marker==='note'?'':'note'
      return ctx.setMode(mode==='phone'?'phone':'full')
    }
    marker=''
    ctx.setMode(k)
  }
  controls(ctx)
  speech(ctx)
  showArt(ctx,true)
  strip(ctx)
}
