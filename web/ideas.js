// 离线按视觉概念匹配，不把原稿片段、文件名或品牌档案拼进站外链接。
const uses = ['光影','构图','字体','配色']
const industries = [
  [/运动|体育|健身|sport|fitness/i,'运动','sports'], [/咖啡|coffee/i,'咖啡','coffee'],
  [/烘焙|面包|bakery/i,'烘焙','bakery'], [/茶饮|茶叶|茶馆|\btea\b/i,'茶饮','tea'],
  [/餐饮|食品|美食|饮品|food|dining/i,'美食','food'], [/珠宝|首饰|jewel/i,'珠宝','jewellery'],
  [/服饰|服装|时尚|fashion/i,'时装','fashion'], [/护肤|美妆|美容|beauty/i,'美妆','beauty'],
  [/室内设计|家居|家具|装饰|interior/i,'家居','interiors'], [/建筑|地产|architect/i,'建筑','architecture'],
  [/摄影|写真|photograph/i,'摄影','photography'], [/文旅|旅游|旅行|travel/i,'旅行','travel'],
  [/汽车|车展|automotive/i,'汽车','automotive'], [/数码|科技|软件|technology/i,'科技','technology'],
  [/艺术|画展|艺术展|art gallery/i,'艺术','art'], [/文化|出版|图书|book/i,'书刊','publishing'],
  [/宠物|宠粮|pet\b/i,'宠物','pet'], [/教育|培训|education/i,'教育','education'],
]
const themes = [
  [/比赛|赛事|tournament/i,'赛事','tournament'], [/开业|开幕|opening/i,'开幕','opening'],
  [/上新|新品|发布|launch/i,'新品发布','product launch'], [/展览|展会|exhibition/i,'展览','exhibition'],
  [/节日|节庆|假日|holiday/i,'节日','holiday'], [/周年|anniversary/i,'周年','anniversary'],
  [/招募|招新|招生|recruit/i,'招募','recruitment'], [/体验|试用|体验课|trial/i,'体验','experience'],
  [/活动|campaign|event/i,'活动','campaign']
]
const subjects = [
  [/运动员|athlete/i,'运动抓拍','action shot'],
  [/半身|人像|模特|形象照|人物肖像|portrait/i,'人物肖像','portrait'],
  [/特写|close.up/i,'细节特写','close up'], [/产品|商品|静物|单品|product/i,'产品静物','still life'],
  [/群像|团队|团体|team/i,'团队合影','group portrait']
]
const scenes = [
  [/森林|林间|树林|forest/i,'林间','forest'], [/海边|海岸|海滩|beach/i,'海岸','coast'],
  [/城市|街头|街道|urban/i,'街头','street'], [/户外|室外|outdoor/i,'户外','outdoor'],
  [/室内|室内空间|interior/i,'室内','indoor'], [/门店|店铺|商店|实景|store/i,'实景','on location'],
  [/影棚|棚拍|studio/i,'棚拍','studio']
]
const tones = [
  [/静奢|老钱|奢华|奢感|高净值|quiet luxury/i,'静奢','quiet luxury'],
  [/极简|简约|克制|minimal/i,'极简','minimal'], [/复古|怀旧|vintage/i,'复古','vintage'],
  [/优雅|高级|精致|高端|elegant/i,'优雅','elegant'], [/活力|活泼|年轻|青春|动感|dynamic/i,'活力','dynamic'],
  [/自然|清新|轻盈|natural/i,'自然','natural'], [/温暖|温润|柔和|warm/i,'温润','warm'],
  [/专业|严谨|专业感|professional/i,'专业','professional'], [/现代|未来|modern/i,'现代','modern'],
  [/电影|戏剧|cinema/i,'电影感','cinematic'], [/可爱|童趣|cute/i,'童趣','playful']
]
const find = (list,text) => list.find(([re])=>re.test(text))?.slice(1)

function hue(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) return
  const [r,g,b] = hex.slice(1).match(/../g).map(s=>parseInt(s,16))
  const max = Math.max(r,g,b), min = Math.min(r,g,b), diff = max-min
  if (diff<15) return max>205 ? ['白色','white'] : max<45 ? ['黑色','black'] : ['灰色','grey']
  const h = ((max===r ? (g-b)/diff : max===g ? 2+(b-r)/diff : 4+(r-g)/diff)*60+360)%360
  if (max<130 && h>=80 && h<178) return ['深绿','dark green']
  if (max<155 && h>=15 && h<50) return ['棕色','brown']
  const [,zh,en] = [[15,'红色','red'],[43,'橘色','orange'],[72,'黄色','yellow'],
    [160,'绿色','green'],[195,'青色','teal'],[254,'蓝色','blue'],[296,'紫色','purple'],
    [340,'粉色','pink'],[360,'红色','red']].find(([stop])=>h<stop)
  return [zh,en]
}
export function searchTerms(p,i=0,focus='综合') {
  const q=p.pages?.[i]||{}, brand=p.brand||{}, ratio=q.ratio||p.ratio||'4:3'
  const layout=q.layout?.[ratio]||{}, fx=p.groups?.['g'+q.group]?.[ratio]?.fx||{}
  const content=(q.fields||[]).map(k=>p.fields?.[k]?.value).join(' ')
  const page=[q.title,q.instruction,q.pose,q.body,content].join(' ')
  const context=[p.name,page,p.scene].join(' ')
  const sector=find(industries,context)||find(industries,brand.industry||'')
  const topic=find(themes,context)
  const subject=[q.pose,q.title,q.role,q.instruction,q.body].filter(Boolean)
    .map(text=>find(subjects,text)).find(Boolean)
  const scene=find(scenes,[p.scene,q.instruction,content].join(' '))
  const tone=find(tones,[brand.tone,p.direction].join(' '))
  const bright=layout.style ? layout.style==='sun' : /日光|温润|窗影|暖|^B$/i.test(p.direction)
  const light=bright||fx.window>40 ? ['窗边日光','window light'] :
    fx.side>30||/侧光|逆光|暗调|深森/.test(p.direction)||layout.style==='dark'
      ? ['暗调侧光','low key side light'] : ['柔光','soft light']
  const composition=layout.style==='gallery' ? ['居中构图','centered'] :
    ['3:4','2:3','9:16'].includes(ratio) ? ['竖版留白','vertical copy space'] :
    ratio==='1:1' ? ['方形构图','square composition'] : ['横版留白','landscape copy space']
  const w=layout.text?.title?.weight
  const type=w>=600 ? ['粗体排版','bold type'] : (w>0&&w<=300) ? ['细体排版','light typography'] :
    layout.style==='minimal' ? ['极简文字','minimal typography'] : ['画报排版','editorial typography']
  const color=hue(q.palette?.[0]||brand.palette?.[0]||brand.color)
  const picks={
    光影:[subject,scene,light,color], 构图:[topic,subject,composition],
    字体:[topic,type,['海报','poster']], 配色:[color,light,['配色','palette']],
    综合:[topic,subject,scene,light,composition,type,color]
  }
  const terms=[sector,tone,...picks[focus]].filter(Boolean)
  return [0,1].map(n=>[...new Set(terms.map(pair=>pair[n]))].join(' '))
}

const sites=[
  ['小红书',0,'https://www.xiaohongshu.com/search_result?keyword='],
  ['花瓣',0,'https://huaban.com/search?q='],
  ['站酷',0,'https://www.zcool.com.cn/search/content?word='],
  ['Pinterest',1,'https://www.pinterest.com/search/pins/?q='],
  ['Behance',1,'https://www.behance.net/search/projects?search='],
  ['Unsplash',1,'https://unsplash.com/s/photos/']
]
// 自填关键词也只接受短语。常见凭据、联系方式、外部路径不会被拼入链接。
const privateText=/(?:https?:|@|[\\/]|[a-z]:|密钥|密码|验证码|电话|手机号码|住址|微信号|(?:\d[\s-]?){7}|api[_ -]?key|bearer|token|password|sk[-_]|[a-z0-9_-]{26})/i
export function searchLinks(zh,en) {
  return sites.map(([name,n,base])=>{
    const term=[zh,en][n].trim()
    const ok=term && term.length<=160 && !privateText.test(term) && !/^\.{1,2}$/.test(term)
    return {name,n,url:ok ? base+encodeURIComponent(term) : ''}
  })
}

const css=`
.idea{font-size:13px;overflow-wrap:anywhere;container-type:inline-size}
.idea .row{flex-wrap:wrap;gap:8px}
.idea h3{font-size:16px;margin:0}
.idea :is(a,button){font-size:13px;padding:6px 10px;border-radius:6px}
.idea .site a{background:#eef4ef;color:#184d3e;text-decoration:none}
.idea .site a:hover{text-decoration:underline}
.idea .site span{color:#84501b}
.idea .site{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
.idea .query{display:grid;grid-template-columns:auto minmax(100px,1fr) auto 263px;align-items:center;gap:10px;margin:10px 0}
.idea .query textarea{resize:vertical;line-height:1.45;min-height:54px;field-sizing:content}
.idea .tip{color:#576b62;font-size:12px;margin:7px 0}
.idea .drop{margin:16px 0;padding:16px;border:1px dashed #93b09e;background:#f4f7f3;border-radius:9px}
.idea.drag .drop{background:#e2efe4;border-color:#185642;outline:2px solid #578579}
.idea .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(303px,100%),1fr));gap:16px;margin-top:13px}
.idea .tile{min-width:0;border:1px solid var(--line);border-radius:9px;padding:13px;display:flex;flex-direction:column;gap:10px}
.idea .tile.selected{border-color:#53836a;box-shadow:inset 0 3px #53836a}
.idea .preview{display:block;border-radius:5px;background:#f2f2ef;cursor:zoom-in}
.idea .preview img{display:block;width:100%;height:188px;object-fit:contain}
.idea .swatches{display:grid;grid-template-columns:repeat(5,1fr);gap:3px;text-align:center;font:12px/1.8 Consolas,monospace}
.idea .swatches i{display:block;width:100%;height:29px;border:1px solid #0001;border-radius:3px}
.idea .uses{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.idea .uses label{display:flex;align-items:center;cursor:pointer;gap:4px}
.idea .tile input[type=text]{flex:1}
.idea .tile .row:last-child{margin-top:auto}
.idea .tile .row:last-child button:first-child{margin-right:auto}
.idea button[aria-pressed=true]{background:var(--green);color:white}
@container(max-width:760px){
.idea .query{grid-template-columns:auto 1fr auto;gap:6px}
.idea .site{grid-column:1/-1}
.idea .query textarea{min-height:80px}
.idea .swatches{font-size:11px}
}
`
const brandId=p=>p.brand?.id||'bcw'
const board=p=>(p.inspiration||[]).filter(x=>!x.brandId||x.brandId===brandId(p))
const refs=p=>(p.brand?.refs||[]).filter(x=>!x.brandId||x.brandId===brandId(p))
const paletteOK=colors=>Array.isArray(colors)&&colors.length===5&&colors.every(v=>/^#[0-9a-f]{6}$/i.test(v))
const locked=(p,q)=>q?.locks?.style || p.groups?.['g'+q?.group]?.locks?.fx
const imageFiles=list=>Array.from(list||[]).filter(f=>f&&(/^image\/(png|jpeg|webp)$/i.test(f.type)||(!f.type && /\.(png|jpe?g|webp)$/i.test(f.name))))
let active

// 只接收图片，不接管可编辑区域或其它正在使用的弹窗。
export function attachPaste(ctxGetter) {
  const handle=event=>{
    if (event.defaultPrevented || event.target?.closest?.('input,textarea,select,[contenteditable]')) return
    const data=event.clipboardData
    if (!data) return
    const files=imageFiles(data.files)
    if (!files.length) files.push(...imageFiles(Array.from(data.items||[],item=>item.kind==='file'&&item.getAsFile())))
    if (!files.length) return
    const current=document.querySelector('dialog[open]')
    if (current && !current.querySelector('.idea[data-board]')) return
    const ctx=ctxGetter()
    if (!ctx?.p) return
    event.preventDefault()
    if (!current) ctx.ideas()
    if (active?.p===ctx.p && active.node.isConnected) active.add(files,'剪贴板')
  }
  document.addEventListener('paste',handle)
  return ()=>document.removeEventListener('paste',handle)
}

function search(section,{p,i,toast,esc}) {
  const fields=section.querySelectorAll('textarea')
  let focus='综合', previous=[]
  function links() {
    const results=searchLinks(fields[0].value,fields[1].value)
    section.querySelectorAll('.site').forEach((box,n)=>{
      const local=results.filter(s=>s.n===n)
      box.innerHTML=local[0].url ? local.map(s=>`<a target="_blank" rel="noreferrer noopener" referrerpolicy="no-referrer" href="${esc(s.url)}">${s.name} ↗</a>`).join('') :
        '<span>请填简短搜图词，移除联系方式、路径或敏感字符</span>'
    })
  }
  function suggest(next,keepEdits=false) {
    focus=next
    const words=searchTerms(p,i,focus)
    fields.forEach((el,n)=>{
      if (!keepEdits || el.value===previous[n]) el.value=words[n]
    })
    previous=words
    section.querySelectorAll('[data-focus]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.focus===focus)))
    links()
  }
  section.addEventListener('input',links)
  section.addEventListener('click',async ev=>{
    const btn=ev.target.closest('button')
    if (!btn) return
    if (btn.dataset.focus) suggest(btn.dataset.focus)
    if (btn.dataset.copy!=null) {
      const el=fields[+btn.dataset.copy]
      if (!el.value.trim()) return toast('请先填写搜图词')
      try {
        await navigator.clipboard.writeText(el.value.trim())
        toast('已复制搜图词')
      } catch {
        el.focus()
        el.select()
        toast('已选中搜图词，请按 Ctrl+C 复制')
      }
    }
  })
  suggest('综合')
  return ()=>suggest(focus,true)
}

function show(root,ctx,library) {
  const {p,i=0,esc:e,toast,edit}=ctx
  root.innerHTML=`<div class="idea" ${library?'':'data-board'}>
    <style>${css}</style>
    <div class="row">
      <h3>${e(p.brand?.name||'当前品牌')} · ${library?'品牌参考库':e(p.name||'当前项目')}</h3>
      <span class="spacer"></span>
      <button data-switch>${library?'打开外部灵感板':'品牌参考库 · '+refs(p).length}</button>
      ${brandId(p)==='bcw'&&ctx.db?.notes?.length?'<button data-local>本地参考与洞察</button>':''}
    </div>
    ${library?'':`<section style="margin:20px 0 0;padding:0;border:none">
      <div class="row"><b>按当前画面找参考</b>${['综合',...uses].map(f=>`<button data-focus="${f}">${f}</button>`).join('')}</div>
      ${['中文','英文'].map((lang,n)=>`<div class="query">
        <label for="idea-${n}">${lang}</label>
        <textarea id="idea-${n}" aria-label="${lang}搜图词" rows="2" maxlength="160" autocomplete="off"></textarea>
        <button data-copy="${n}">复制</button><div class="site"></div>
      </div>`).join('')}
      <div class="tip">点击站名才会将该行搜图词发往外站。可先编辑，请勿填写隐私。外站可能要求登录或限制访问，离线时仍可生成和复制。</div>
    </section>
    <div class="drop row"><h3>外部灵感板</h3>
      <span>拖入图片或按 Ctrl+V 粘贴截图</span><span class="spacer"></span>
      <input type="file" multiple hidden accept="image/jpeg,image/png,image/webp">
      <button class="primary" data-files>选择图片</button>
      <span aria-live="polite"></span>
    </div>`}
    <div class="row"><b data-count></b><span class="spacer"></span><span class="tip">${library?'加入灵感板后再选择用途。':'勾选的用途会同步到网页生图提示词和设计师执行单，取消即移除。'}参考图不会直接用于发布。</span></div>
    <div class="cards"></div>
  </div>`
  const node=root.querySelector('.idea')
  const $=selector=>node.querySelector(selector)
  $('[data-switch]').onclick=()=>library?ctx.ideas():brandPanel(root,ctx)
  if ($('[data-local]')) $('[data-local]').onclick=()=>ctx.library()
  const list=()=>library?refs(p):board(p)
  const cards=$('.cards')
  const refreshTerms=library ? null : search($('section'),ctx)
  const hasImage=(items,id)=>items.some(x=>x.id===id)
  function draw(){
    const q=p.pages?.[i],items=list(), count=items.filter(x=>x.uses?.length).length
    $('[data-count]').textContent=items.length+' 张'+(library?'':(' · 已选 '+count+' 张'))
    if (!library) $('[data-switch]').textContent='品牌参考库 · '+refs(p).length
    cards.innerHTML=items.map((img,n)=>{
      const id=encodeURIComponent(img.id), name=e(img.name||'外部参考')
      const saved=refs(p).find(x=>x.id===img.id)
      const using=hasImage(board(p),img.id)
      const colors=paletteOK(img.colors)?img.colors:[]
      const source=e(img.source||'')
      return `<div data-n="${n}" class="tile ${!library && img.uses?.length?'selected':''}">
        <a class="preview" href="/img/${id}" target="_blank" rel="noreferrer noopener" title="另开原图">
          <img alt="${name}" src="/thumb/${id}" loading="lazy">
        </a>
        <b>${name}</b>
        ${library?`<span class="tip">${source||'未填写来源'}</span>`:`<label class="row">来源<input type="text" placeholder="可选，网站或作者" value="${source}" maxlength="180"></label>
        <div class="uses">${uses.map(use=>`<label><input type="checkbox" value="${use}" ${img.uses?.includes(use)?'checked':''}>参考${use}</label>`).join('')}</div>`}
        ${colors.length?`<div class="swatches">${colors.map(c=>`<span><i style="background:${c}"></i>${c}</span>`).join('')}</div>
        <div class="row"><small>应用配色到</small>
          <button data-do="page" ${!q||locked(p,q)?'disabled':''}>当前画面${!q?'（暂无）':locked(p,q)?'（已锁定）':''}</button>
          <button data-do="brand">当前品牌</button>
        </div>`:'<span class="tip">无法读取配色，请重新添加原图</span>'}
        <div class="row">${library?`<button data-do="join" class="primary">${using?'已在本项目 · 查看':'加入本项目灵感板'}</button>`:
          `<button data-do="save" ${saved&&(saved.source||'')===(img.source||'')?'disabled':''}>${!saved?'存入品牌库':(saved.source||'')===(img.source||'')?'已存品牌库':'更新来源'}</button>
          <button data-do="clear" ${img.uses?.length?'':'disabled'}>取消参考</button>`}
          <button data-do="remove">移除</button>
        </div>
      </div>`
    }).join('')||`<div class="empty muted">${library?'暂无品牌参考，可从灵感板存入。':'尚未添加图片。支持 JPG、PNG 和 WebP。'}</div>`
  }
  cards.addEventListener('change',ev=>{
    const el=ev.target,tile=el.closest('.tile')
    if (!tile || library) return
    const img=list()[+tile.dataset.n]
    if (el.type==='text'){
      const source=el.value.trim()
      if (img.source===source) return
      edit(()=>{img.source=source})
      const saved=refs(p).find(x=>x.id===img.id)
      if (saved){
        const button=tile.querySelector('[data-do="save"]')
        button.disabled=(saved.source||'')===source
        button.textContent=button.disabled?'已存品牌库':'更新来源'
      }
      return
    }
    if (el.type==='checkbox'){
      const selected=Array.from(tile.querySelectorAll(':checked'),box=>box.value)
      edit(()=>{img.uses=selected})
      draw()
    }
  })
  let saving=false
  cards.addEventListener('click',async ev=>{
    const btn=ev.target.closest('[data-do]')
    if (!btn||btn.disabled||saving) return
    const img=list()[+btn.closest('.tile').dataset.n], action=btn.dataset.do
    if (action==='clear') edit(()=>{img.uses=[]})
    if (action==='remove') {
      if (!confirm(library?'从当前品牌参考库移除？已加入项目的图片不受影响。':'从当前灵感板移除这张参考图？品牌参考库不受影响。')) return
      if (!library) edit(()=>{p.inspiration=p.inspiration.filter(x=>x!==img)})
    }
    if (action==='join') {
      if (!hasImage(board(p),img.id)) edit(()=>{(p.inspiration??=[]).push({...structuredClone(img),uses:[],brandId:brandId(p),projectId:p.id})})
      return ctx.ideas()
    }
    if (action==='page'){
      const q=p.pages?.[i]
      if (!q||locked(p,q)) return toast('请先选中画面并解锁版式与光影')
      edit(()=>{q.palette=img.colors.slice()})
      refreshTerms?.()
      toast('配色已应用到第 '+(i+1)+' 张，可撤销')
    }
    if (action==='brand'||action==='save'||(library&&action==='remove')){
      const brand=structuredClone(p.brand)
      const {id,name,source,colors}=img
      if (action==='brand') {
        brand.palette=colors.slice()
        brand.color=colors[0]
      } else {
        brand.refs=(brand.refs||[]).filter(x=>x.id!==id)
        if (action==='save') brand.refs.push({id,name,source,colors:colors.slice()})
      }
      saving=true
      btn.disabled=true
      try{
        await ctx.applyBrand(brand)
        if (action==='brand') refreshTerms?.()
        toast(action==='brand'?'已应用品牌配色，锁定画面保持原样，可撤销':action==='save'?'已存入当前品牌参考库':'已从品牌参考库移除')
      } catch(error){toast(error.message)}
      finally{saving=false;btn.disabled=false}
    }
    draw()
  })
  draw()
  if (library) return
  const picker=$('input[type=file]'),progress=$('[aria-live]')
  let pending=0
  async function add(files,origin){
    if (!files.length) return toast('请选择 JPG、PNG 或 WebP 图片')
    const status=()=>{progress.textContent=pending?'正在提取配色 · '+pending+' 张':''}
    pending+=files.length
    status()
    const added=[],errors=[]
    let repeats=0
    try{
      for (const file of files){
        if (!node.isConnected || node.closest('dialog')?.open===false) return
        try{
          if (file.size>60*1024*1024) throw Error('单张上限为 60 MB')
          const {id,colors}=await ctx.api('import',file)
          if (!id||!paletteOK(colors)) throw Error('未提取到五色，请检查图片')
          if (hasImage(added,id)||hasImage(board(p),id)) {repeats++;continue}
          let name=file.name || '截图'
          if (origin==='剪贴板'&&/^(image|blob)(\.\w+)?$/i.test(name)) name='截图'
          const base=name
          let n=1
          while ([...board(p),...added].some(x=>x.name===name)) name=base+' · '+(++n)
          added.push({id,name,colors,uses:[],source:origin,projectId:p.id,brandId:brandId(p)})
        } catch(error){errors.push(file.name+' · '+error.message)}
      }
      if (!node.isConnected || node.closest('dialog')?.open===false) return
      const unique=added.filter(x=>!hasImage(board(p),x.id))
      repeats+=added.length-unique.length
      if (unique.length) edit(()=>{(p.inspiration??=[]).unshift(...unique)})
      draw()
      const report=['已添加 '+unique.length+' 张']
      if (repeats) report.push('跳过重复 '+repeats+' 张')
      if (errors.length) report.push('失败 '+errors.length+' 张，'+errors[0])
      toast(report.join(' · '))
    }finally{pending-=files.length;status()}
  }
  active={p,node,add}
  $('[data-files]').onclick=()=>picker.click()
  picker.onchange=()=>{
    const files=imageFiles(picker.files)
    picker.value=''
    add(files,'本地文件')
  }
  node.ondragover=ev=>{
    ev.preventDefault()
    ev.dataTransfer.dropEffect='copy'
    node.classList.add('drag')
  }
  node.ondragleave=ev=>{if (!node.contains(ev.relatedTarget)) node.classList.remove('drag')}
  node.ondrop=ev=>{
    ev.preventDefault()
    node.classList.remove('drag')
    add(imageFiles(ev.dataTransfer.files),'拖入')
  }
}

export function ideasPanel(root,ctx) { show(root,ctx,false) }
export function brandPanel(root,ctx) { show(root,ctx,true) }
