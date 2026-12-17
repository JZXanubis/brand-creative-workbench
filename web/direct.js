import {conflict,review} from './assets.js'

const css=`
.local-art{container-type:inline-size;--leaf:#184b3c;--fog:#f5f6f1;--line:#dce4dc;display:grid;gap:14px;color:#1c3d35;font:14px/1.65 "Microsoft YaHei UI",sans-serif;overflow-wrap:anywhere}
.local-art *{box-sizing:border-box;min-width:0}
.local-art [hidden]{display:none!important}
.local-art .la-bar{display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px}
.local-art .la-bar strong{margin-right:auto}
.local-art :is(label,summary){cursor:pointer}
.local-art :is(button,input,select){font:inherit;line-height:1.6;accent-color:var(--leaf)}
.local-art :is(button,select){height:auto;padding:6px 12px;white-space:normal}
.local-art button:disabled{opacity:.44}
.local-art :is(input[type=radio],input[type=checkbox]){width:15px;height:15px;vertical-align:middle;margin:0 6px 2px 0}
.local-art .la-type{border-radius:8px;display:flex;gap:12px 20px;padding:10px 14px;background:var(--fog);flex-wrap:wrap}
.local-art .la-type label:has(:checked){color:var(--leaf);font-weight:600}
.local-art .la-help{font-size:12px;color:#596e62}
.local-art .la-note{background:#fff3e3;color:#895120;border-radius:7px;padding:8px 12px;font-size:13px}
.local-art .la-drop{display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;min-height:108px;padding:14px;border:1px dashed #a4b5a5;border-radius:9px;background:#f9faf7}
.local-art .la-drop.active{background:#e3eee3;border-color:var(--leaf)}
.local-art .la-drop img{height:80px;max-width:120px;object-fit:contain}
.local-art .la-source{max-width:100%;display:grid;gap:8px;grid-template-columns:minmax(0,1fr)}
.local-art .la-cards{display:grid;align-items:start;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr))}
.local-art .la-card{display:grid;gap:7px;width:100%}
.local-art .la-image{width:fit-content;max-width:100%;margin:0 auto;position:relative;cursor:zoom-in}
.local-art .la-image img{width:auto;max-width:100%;max-height:47vh;display:block;object-fit:contain;user-select:none}
.local-art .la-image.draw{touch-action:none;cursor:crosshair}
.local-art .la-card button{border:none;text-align:right;background:transparent;padding:0;font-size:12px;color:var(--leaf)}
.local-art .la-selection{position:absolute;border:2px solid #f9be44;outline:1px solid #443f36;pointer-events:none;background:#ffda6717}
.local-art .la-box{display:grid;gap:9px;padding:12px 16px;background:var(--fog);border-radius:8px}
.local-art .la-coords{display:flex;gap:8px 16px;flex-wrap:wrap;align-items:center}
.local-art .la-coords label{font-size:13px}
.local-art .la-coords input{width:74px;height:auto;padding:4px;margin:0 0 0 6px;border:1px solid var(--line);border-radius:5px}
.local-art .la-checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(245px,100%),1fr));gap:8px 16px}
.local-art .la-checks label{white-space:pre-wrap;display:grid;grid-template-columns:20px minmax(0,1fr);align-items:start;font-size:13px}
.local-art .la-checks input{margin-top:4px}
.local-art .la-review{display:grid;gap:14px;border-top:1px solid var(--line);padding-top:12px}
.local-art .la-end{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
@container(max-width:540px){.local-art .la-type{gap:6px}.local-art .la-coords label{max-width:50%}.local-art .la-drop{flex-direction:column;text-align:center}}
`
const sourceUrl=id=>'/img/'+encodeURIComponent(id)
const digest=async file=>'a'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
const defaultBox=meta=>meta?.h>meta?.w?{x:81,y:2,w:17,h:9}:{x:78,y:1,w:20,h:17}
const round=n=>Math.round(n*10)/10
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))

export async function directPanel(root,ctx,onlyRepair=false){
  const {p,i,esc,api,request,edit,close,toast}=ctx
  const q=p.pages[i],stamp=JSON.stringify(p),dialog=root.closest('dialog')
  if(!q||!p.confirmed){root.textContent='请先确认原文并选择页面。';return}
  const ratio=q.ratio||p.ratio
  if(!onlyRepair&&(q.core==='C'||q.core!=='A'&&q.layout[ratio]?.style==='collage')){
    root.textContent='实拍批量和拼版页请在「切换与编辑」中换照片。导入整稿或独立无字图，请先切换到 A 或普通 B 版式。'
    return
  }
  const [rw,rh]=ratio.split(':').map(Number)
  const hasLogo=!!p.brand?.logo
  const asset=id=>p.assets.find(a=>a.id===id)
  const panel=document.createElement('div')
  panel.className='local-art'
  panel.textContent='正在核对本页原文…'
  root.replaceChildren(panel)
  const $=s=>panel.querySelector(s)
  const all=s=>[...panel.querySelectorAll(s)]
  const active=()=>panel.isConnected&&(!dialog||dialog.open)
  const check=()=>{
    const live=ctx.current?.()||ctx
    if(!active()||live.p!==p||live.i!==i||stamp!==JSON.stringify(p))throw Error('页面或项目已变化，请回到原页重新核对。')
  }
  let literal
  try{
    literal=await api('literal',{p,i})
    check()
    if(typeof literal!=='string')throw Error('未读到本页逐字内容，请重新核对需求。')
    if(onlyRepair){
      if(!q.direct||q.directRatio!==ratio||!asset(q.direct)?.checked)throw Error('请先在对应画幅导入并核对完整海报。')
      if(!hasLogo)throw Error('请先在品牌设置添加官方透明 Logo。')
      if(q.directText!==literal)throw Error('本页文字已修改，请退回精排或重新导入整稿。')
    }
  }catch(err){if(active())panel.textContent=err.message;return}
  const originalPool=p.assets.filter(a=>a.checked&&/^a[0-9a-f]{64}$/.test(a.id)
    &&!a.generated&&!a.original&&!a.direct&&!a.aiPortrait
    &&a.id!==p.brand?.logo&&(!a.projectId||a.projectId===p.id)&&(!a.brandId||a.brandId===p.brand?.id)
    &&!/^(参考库|gpt-image|gemini-|doubao-seedream)/i.test(a.source||''))
  const personId=(onlyRepair&&asset(q.direct)?.original)||q.person||asset(q.fg)?.original||''
  const lines=literal.split(/\r?\n/).filter(s=>s.trim())
  const guides=onlyRepair&&q.directGuides?.length===lines.length?structuredClone(q.directGuides):lines.map(()=>null)
  const mustVerify=!!personId||q.kind===3||/本人|真人|指定人物|实物依据|指定产品|保真/.test(q.instruction||'')
  let file=null,key='',inputURL='',resultURL='',meta=null,trial=null,sequence=0,reading=false,timer
  const release=()=>{clearTimeout(timer);sequence++;URL.revokeObjectURL(inputURL);URL.revokeObjectURL(resultURL)}
  dialog?.addEventListener('close',release,{once:true})
  const checks=(items,k)=>items.map(t=>`<label><input type="checkbox" data-proof="${k}"><span>${esc(t)}</span></label>`).join('')
  panel.innerHTML=`<style>${css}</style>
    <div class="la-bar"><strong>第 ${i+1} 页 · ${esc(q.name||q.role)} · ${esc(ratio)}</strong>
      <span class="la-help">${esc(p.brand?.name)}　${esc(p.name)}　版本 ${esc(p.rev)}</span>
    </div>
    <div class="la-type" ${onlyRepair?'hidden':''}>
      <label><input type="radio" name="localArt" value="direct" checked>整张海报 · 已含文字与标识</label>
      <label><input type="radio" name="localArt" value="photo">无字底图 · 用本页文字和标识精排</label>
    </div>
    <div class="la-drop" ${onlyRepair?'hidden':''}>
      <img data-selected hidden alt="已选文件">
      <div><strong data-name>拖入本页图片</strong>
        <div class="la-help">PNG、JPEG、WebP · 一次一张 · 不超过 60 MB · 本机处理，不联网</div>
      </div>
      <input data-file hidden type="file" accept="image/png,image/jpeg,image/webp">
      <button data-browse>选择文件</button>
    </div>
    <div class="la-source" ${!originalPool.length&&!mustVerify?'hidden':''}>
      <label>真人或产品原照　<span class="la-help">保真换景时请选择已审核的身份或实物依据。</span></label>
      <select aria-label="真人或产品原照" data-person ${onlyRepair?'disabled':''}>
        <option value="">${mustVerify?'请指定获准原照':'不涉及真人或产品换景'}</option>
        ${originalPool.map(a=>`<option value="${esc(a.id)}" ${a.id===personId?'selected':''}>${esc(a.name)}</option>`).join('')}
      </select>
      ${mustVerify&&!originalPool.length?'<div class="la-note">请先在摄影素材中导入并审核指定原照。</div>':''}
    </div>
    <div class="la-bar" ${onlyRepair?'hidden':''}>
      <label><input data-permit type="checkbox">文件已获授权且已脱敏，同意在本机保留预览副本</label>
      <button data-build class="primary" disabled>预览本页</button>
    </div>
    <div data-error role="alert" class="la-note" hidden></div>
    <div data-review hidden class="la-review">
      <div class="la-bar"><b data-info></b>
        <label data-repair-label ${onlyRepair?'hidden':''}><input type="checkbox" data-repair ${onlyRepair?'checked':''}>用官方 Logo 修正</label>
      </div>
      <div class="la-box" data-box hidden>
        <div class="la-bar"><label>官方标识位置 <select data-corner ><option value="tr">右上</option><option value="tl">左上</option><option value="br">右下</option><option value="bl">左下</option></select></label>
          </div>
        <label>在原稿上拖框标注　<select data-zone><option value="">清理原标识及残影</option>
          ${lines.map((line,n)=>`<option value="${n}">工程文字 ${n+1} · ${esc(line)}</option>`).join('')}</select></label>
        <div data-guide-help class="la-help"></div>
        <div class="la-coords">${Object.entries({x:'左边距',y:'上边距',w:'宽度',h:'高度'}).map(([k,name])=>`<label>${name}<input type="number" step="0.1" min="0" max="100" data-coord="${k}">%</label>`).join('')}
          <button data-reset>恢复默认区域</button></div>
        <label><input type="checkbox" data-clean>标识位置已留白，跳过清理，只叠加官方标识</label>
      </div>
      <div class="la-cards"></div>
      <div role="status" data-state class="la-help"></div>
      <div data-signoff hidden class="la-box">
        <b>逐项核对 · 有偏差时请保留原稿</b>
        <div class="la-checks" data-words>${checks(literal.split(/\r?\n/).filter(x=>x.trim()),'word')}</div>
        <div class="la-checks" data-checks></div>
      </div>
    </div>
    <div class="la-end">
      <button data-apply disabled class="primary">目检通过，采用本页</button>
      <button data-cancel>取消，保留原稿</button>
      <span class="la-help">仅修改本页，可撤销。原图和原有编辑图层会保留。</span>
    </div>`

  const isDirect=()=>$('[name="localArt"]:checked').value==='direct'
  const repair=()=>isDirect()&&$('[data-repair]').checked
  const original=()=>originalPool.find(a=>a.id===$('[data-person]').value)
  const box=()=>Object.fromEntries(all('[data-coord]').map(x=>[x.dataset.coord,x.valueAsNumber]))
  let patch=defaultBox()
  const zone=()=>$('[data-zone]').value
  const guideBounds=()=>guides[Number(zone())]||{x:10,y:35,w:40,h:10}
  function storeBox(){
    if(zone()==='')patch=box()
    else guides[+zone()]=box()
  }
  const warn=message=>{
    $('[data-error]').textContent=message||''
    $('[data-error]').hidden=!message
  }
  function update(){
    $('[data-build]').disabled=!file||reading||!$('[data-permit]').checked||mustVerify&&!original()
    $('[data-apply]').disabled=!trial||reading||(!onlyRepair&&!$('[data-permit]').checked)||!!$('[data-proof]:not(:checked)')
  }
  function clear(){
    clearTimeout(timer)
    sequence++
    reading=false
    trial=null
    URL.revokeObjectURL(resultURL)
    resultURL=''
    $('[data-review]').hidden=true
    $('[data-signoff]').hidden=true
    $('[data-repair]').checked=onlyRepair
    $('[data-clean]').checked=onlyRepair&&!!q.logoClean
    $('[data-corner]').value=q.corner||q.logoCorner||'tr'
    $('[data-zone]').value=''
    patch=onlyRepair&&q.logoRect||defaultBox()
    writeBox(patch)
    warn('')
    update()
  }
  function validate(){
    check()
    const auth=original()
    if(mustVerify&&!auth)throw Error('请先指定并核准本页的真人或产品原照。')
    if(auth?.id===key)throw Error('请使用已完成保真换景的候选，原照片只用于对照。')
    if(q.locks?.photo||q.locks?.fg||isDirect()&&q.locks?.logo)
      throw Error('本页图片或标识已锁定，请先在专业微调中解锁。')
    if(isDirect()){
      if(!literal.trim())throw Error('整稿需要本页已确认的上图文字，请先核对需求。')
      if(!onlyRepair&&[q.locks,p.groups['g'+q.group]?.locks].some(locks=>Object.values(locks||{}).some(Boolean)))
        throw Error('本页有锁定图层，请先解锁再导入整张海报。')
      if(repair()&&!hasLogo)throw Error('请先在品牌设置添加官方透明 Logo。')
    }
    if(!onlyRepair&&!$('[data-permit]').checked)throw Error('请先确认本次素材使用权限。')
  }
  function inspectSize(w,h){
    if(!w||!h||w*h>48000000)throw Error('文件不可读或超过 4800 万像素，请重新选择。')
    const long=['2:3','9:16'].includes(ratio)
    if(w*rh!==h*rw&&!(long&&w*4===h*3))
      throw Error('此图为 '+w+' × '+h+'，请选择 '+ratio+' 的图片，或先在画布上切换画幅。')
  }
  async function select(files){
    guides.fill(null)
    clear()
    const ticket=sequence
    file=meta=null
    key=''
    URL.revokeObjectURL(inputURL)
    inputURL=''
    $('[data-selected]').hidden=true
    $('[data-permit]').checked=false
    $('[data-name]').textContent='正在核验本机图片…'
    reading=true;update()
    try{
      check()
      if(files.length!==1)throw Error('请一次只选择一张本页图片。')
      const source=files[0]
      if(!source.size||source.size>60*1024*1024)throw Error('文件为空或超过 60 MB。')
      if(!/^image\/(jpeg|png|webp)$/i.test(source.type))throw Error('请选择 JPEG、PNG 或 WebP 文件。')
      const hash=await digest(source)
      if(ticket!==sequence||!active())return
      inputURL=URL.createObjectURL(source)
      const image=$('[data-selected]')
      image.src=inputURL
      await image.decode()
      if(ticket!==sequence||!active())return
      inspectSize(image.naturalWidth,image.naturalHeight)
      key=hash
      file=source
      image.hidden=false
      $('[data-name]').textContent=source.name+' · '+image.naturalWidth+' × '+image.naturalHeight
    }catch(e){
      if(ticket===sequence){
        $('[data-name]').textContent='拖入本页图片'
        warn(e.message)
      }
    }finally{if(ticket===sequence){reading=false;update()}}
  }
  async function build(){
    clear()
    const ticket=sequence
    reading=true;update()
    try{
      validate()
      if(onlyRepair){
        key=q.direct
        meta=asset(key)
      }else{
        if(!file)throw Error('请先选择图片。')
        const stored=await api('import',file)
        if(ticket!==sequence||!active())return
        check()
        if(stored.id!==key)throw Error('图片内容已变化，请重新选择。')
        const prior=asset(key)
        if(!!prior?.direct!==isDirect()&&prior)throw Error('这张图片已按另一种用途入库，请核对用图方式。')
        if(prior?.original!==original()?.id&&prior)throw Error('原照关联与已审核素材不符，请另选文件或核对原照。')
        meta=prior?{...prior,checked:true}:{...stored,name:file.name,source:'本机导入 · '+(isDirect()?'整稿':'无字底图'),checked:true}
        if(isDirect())meta.direct=true
        if(original())Object.assign(meta,{original:original().id,aiPortrait:true})
      }
      inspectSize(meta.w,meta.h)
      const initial=q.logoRect
      const oldDefault=initial&&Object.entries(defaultBox()).every(([k,value])=>initial[k]===value)
      if(!onlyRepair||!initial||q.printMode==='direct'&&oldDefault){
        patch=defaultBox(meta)
        writeBox(patch)
      }
      const cards=[...(original()?[['original','授权原照',sourceUrl(original().id)]]:[]),
        ['input',isDirect()?'原始整稿':'无字底图',sourceUrl(key)],['result','应用后预览','']]
      $('.la-cards').innerHTML=cards.map(([name,title,src])=>`<div class="la-card">
        <div class="la-bar"><strong>${title}</strong><button data-zoom="${name}">查看原尺寸</button></div>
        <div class="la-image" data-frame="${name}"><img data-image="${name}" alt="${title}" draggable="false" ${src?'src="'+esc(src)+'"':''}>
        ${name==='input'?'<span hidden class="la-selection"></span>':''}</div></div>`).join('')
      for(const [name,title] of cards){
        const frame=$('[data-frame="'+name+'"]'),img=frame.querySelector('img')
        const zoom=()=>{if(img.naturalWidth)review(img.src,title,0,1,true)}
        $('[data-zoom="'+name+'"]').onclick=zoom
        frame.onclick=()=>{if(name!=='input'||!repair())zoom()}
      }
      $('[data-repair-label]').hidden=onlyRepair||!isDirect()||!hasLogo
      $('[data-info]').textContent=(isDirect()?'整稿不再叠印文字':'用已核对文字进行本地精排')+' · 原图 '+meta.w+' × '+meta.h
      const checksList=['画幅与清晰度合适，主体完整，无额外水印、残影或遮挡',
        ...(meta.w*rh!==meta.h*rw?['原图 '+meta.w+' × '+meta.h+' 已等比适配 '+ratio+'，已核对留白、人物和文字边界']:[]),
        ...(hasLogo?['只保留一枚完整准确的官方 Logo，位置正确']:[]),
        ...(!isDirect()?['导入底图无新增文字与标识，套版文字有足够留白']:[]),
        ...(original()?['已核对授权原照，人物五官、姿态与衣着或实物外形、色彩和材质一致']:[]),
        '已获授权并脱敏，未把对照样图当作成品']
      $('[data-checks]').innerHTML=checks(checksList,'visual')
      $('[data-review]').hidden=false
      bindRegion()
      schedule(0)
      $('[data-review]').scrollIntoView({block:'start'})
    }catch(e){if(ticket===sequence){reading=false;warn(e.message);update()}}
  }

  function renderDraft(){
    validate()
    const copy=structuredClone(p)
    const existing=copy.assets.find(a=>a.id===meta.id)
    if(!existing)copy.assets.push({...meta})
    else if(!onlyRepair)Object.assign(existing,meta)
    const row=copy.pages[i]
    row.final=false
    if(original())row.person=original().id
    if(isDirect()){
      delete row.savedPrintMode
      row.core='A'
      row.direct=key
      row.directRatio=ratio
      row.directText=literal
      row.printMode=repair()?'repair':'direct'
      const rect=patch
      if(repair()&&(!Object.values(rect).every(Number.isFinite)||rect.x<0||rect.y<0||rect.w<3||rect.h<3||
         rect.w>40||rect.h>40||rect.x+rect.w>100||rect.y+rect.h>100))
        throw Error('请将选区完整放在图内，宽度与高度各为画幅的 3% 至 40%。')
      row.logoRect=rect
      if(guides.some(g=>g&&(!Object.values(g).every(Number.isFinite)||g.x<0||g.y<0||g.w<1||g.h<1||g.x+g.w>100||g.y+g.h>100)))
        throw Error('请将文字范围完整框在图内，宽高各不少于 1%。')
      row.directGuides=structuredClone(guides)
      row.logoClean=$('[data-clean]').checked
      row.corner=$('[data-corner]').value
      row.markSize=q.markSize??11
      row.margin=q.margin??4
    }else{
      if(row.layout[ratio].style==='collage')throw Error('独立无字图请先切换到普通 B 版式，拼版照片请在图片槽中更换。')
      delete row.savedPrintMode
      row.core='B'
      row.mode='photo'
      row.printMode=''
      row.photo=key
      const reason=conflict(copy,row,'photo',meta)
      if(reason)throw Error(reason)
      if(row.layout[ratio].style==='minimal'){
        if(row.locks?.style)throw Error('本页已锁定纯字版式，请先切换到带图版式。')
        row.layout[ratio].style='magazine'
      }
    }
    return copy
  }
  function showBox(){
    if(!$('.la-selection'))return
    const enabled=repair()
    $('[data-box]').hidden=!enabled
    const marker=$('.la-selection')
    const guide=zone()!==''
    $('[data-guide-help]').textContent=guide?'框住该条完整原文，换行时请框住全部行。只影响工程文件中的隐藏文字参考，不改变成图。已标注 '+guides.filter(Boolean).length+' / '+lines.length+' 条。':'请框住原标识及残影。切换到任一工程文字可选标其位置，便于设计师对齐改字。'
    marker.hidden=!enabled||!guide&&$('[data-clean]').checked
    marker.style.borderColor=guide?'#5de2c4':'#f9be44'
    $('[data-frame="input"]').classList.toggle('draw',!marker.hidden)
    const {x,y,w,h}=box()
    Object.assign(marker.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'})
  }
  function writeBox(values){
    for(const el of all('[data-coord]'))el.value=round(values[el.dataset.coord])
    showBox()
  }
  function invalidate(){
    clearTimeout(timer)
    sequence++
    reading=false
    trial=null
    $('[data-signoff]').hidden=true
    $('[data-image="result"]').hidden=true
    $('[data-state]').textContent='正在本机生成预览…'
    for(const input of all('[data-proof]'))input.checked=false
    warn('')
    update()
  }
  function schedule(delay=180){
    invalidate()
    showBox()
    const ticket=sequence
    timer=setTimeout(async()=>{
      try{
        const next=renderDraft()
        const response=await request('preview',{p:next,i})
        const warnings=JSON.parse(response.headers.get('X-Render')||'{}').warnings||[]
        const blob=await response.blob()
        if(ticket!==sequence||!active())return
        check()
        const image=$('[data-image="result"]')
        URL.revokeObjectURL(resultURL)
        image.src=resultURL=URL.createObjectURL(blob)
        await Promise.all(all('[data-image]').map(img=>img.decode()))
        if(ticket!==sequence||!active())return
        check()
        image.hidden=false
        const w=image.naturalWidth,h=image.naturalHeight
        $('[data-state]').textContent='预览与导出 · '+w+' × '+h+' · 可点击图片放大核对'
        if(w*rh!==h*rw)throw Error('实际画面比例与目标不一致，请重新调整。')
        if(warnings.length)throw Error('请先处理套版问题 · '+warnings.join('，'))
        trial=next
        $('[data-signoff]').hidden=false
        update()
      }catch(e){
        if(ticket===sequence&&active()){
          $('[data-state]').textContent=''
          warn(e.message)
        }
      }
    },delay)
  }
  function bindRegion(){
    const frame=$('[data-frame="input"]')
    let from=null
    const point=e=>{
      const r=frame.getBoundingClientRect()
      return {x:clamp((e.clientX-r.left)/r.width*100,0,100),y:clamp((e.clientY-r.top)/r.height*100,0,100)}
    }
    frame.onpointerdown=e=>{
      if(!frame.classList.contains('draw')||e.button!==0||from)return
      e.preventDefault()
      frame.setPointerCapture(e.pointerId)
      from={...point(e),id:e.pointerId,initial:box()}
      // 拖动时保留原有预览高度，避免滚动位置改变导致鼠标选区偏离原图。
      clearTimeout(timer)
      sequence++
      trial=null
      reading=false
      for(const input of all('[data-proof]'))input.checked=false
      update()
    }
    frame.onpointermove=e=>{
      if(!from||from.id!==e.pointerId)return
      const to=point(e)
      const limit=zone()===''?40:100
      const dx=clamp(to.x-from.x,-limit,limit),dy=clamp(to.y-from.y,-limit,limit)
      writeBox({x:from.x+Math.min(0,dx),y:from.y+Math.min(0,dy),w:Math.abs(dx),h:Math.abs(dy)})
    }
    frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=e=>{
      if(!from||from.id!==e.pointerId)return
      const {w,h}=box()
      const min=zone()===''?3:1
      if(w<min||h<min||e.type==='pointercancel')writeBox(from.initial)
      else storeBox()
      from=null
      schedule(0)
    }
  }
  const drop=$('.la-drop')
  const picker=$('[data-file]')
  $('[data-browse]').onclick=()=>picker.click()
  picker.onchange=()=>{if(picker.files.length)select([...picker.files]);picker.value=''}
  panel.ondragover=e=>{e.preventDefault();if(!onlyRepair)drop.classList.add('active')}
  panel.ondragleave=e=>{if(!panel.contains(e.relatedTarget))drop.classList.remove('active')}
  panel.ondrop=e=>{
    e.preventDefault()
    drop.classList.remove('active')
    if(!onlyRepair)select([...e.dataTransfer.files])
  }
  for(const input of all('[name="localArt"],[data-person]'))input.onchange=clear
  $('[data-permit]').onchange=()=>{if(!$('[data-permit]').checked)clear();else update()}
  $('[data-build]').onclick=build
  $('[data-repair]').onchange=()=>schedule(0)
  $('[data-clean]').onchange=()=>schedule(0)
  $('[data-corner]').onchange=()=>schedule(0)
  $('[data-zone]').onchange=()=>{
    writeBox(zone()===''?patch:guideBounds())
    $('[data-reset]').textContent=zone()===''?'恢复默认区域':'撤销该条标注'
  }
  $('[data-reset]').onclick=()=>{
    if(zone()===''){patch=defaultBox(meta);writeBox(patch)}
    else {guides[+zone()]=null;writeBox(guideBounds())}
    schedule(0)
  }
  for(const input of all('[data-coord]'))input.oninput=()=>{storeBox();schedule()}
  $('[data-signoff]').onchange=update
  $('[data-cancel]').onclick=close
  $('[data-apply]').onclick=()=>{
    try{
      update()
      if(!trial||$('[data-apply]').disabled)return
      validate()
      const approved=trial
      trial=null
      update()
      edit(()=>{
        p.assets=approved.assets
        p.pages[i]=approved.pages[i]
      })
      close()
      toast('第 '+(i+1)+' 页已更新，可撤销或保存版本。')
    }catch(e){warn(e.message)}
  }
  clear()
  if(onlyRepair)await build()
}
