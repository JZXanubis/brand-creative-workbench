// 交付稿只读当前四项文字。候选标题、引导语开关、推荐理由与内部缺口分别管理。
const labels = {title:'标题', body:'正文', tags:'标签', comment:'置顶首评'}
const localAngles = () => ['信息梳理','主题故事','读者提问']
const marketing = {impressions:'曝光',clicks:'点击',likes:'点赞',saves:'收藏',comments:'评论',shares:'转发',registrations:'报名人数'}
const timing = {research:'整理与找参考 / 分',assets:'准备素材 / 分',layout:'整套排版 / 秒',revision:'单次修改 / 秒',
  labor:'人工用时 / 分',elapsed:'总周期 / 分',reworks:'返工次数'}
const keys = Object.keys(labels)
const normalize = draft => Object.fromEntries(keys.map(k => [k,draft?.[k] || '']))
const combined = draft => keys.map(k => draft[k]).filter(s => s.trim()).join('\n\n')
const css = `
.cp-panel{--pine:#17493b;--line:#e0e3db;--muted:#64736b;--paper:#f8f7f2;color:#173e33;font:13px/1.6 "Microsoft YaHei UI",sans-serif;container-type:inline-size;overflow-wrap:anywhere}
.cp-panel *{box-sizing:border-box;min-width:0}
.cp-panel [hidden]{display:none!important}
.cp-panel .cp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.cp-panel .cp-between{justify-content:space-between}
.cp-panel .cp-fill{flex:1 1 165px}
.cp-panel .cp-top{margin-top:11px}
.cp-panel :is(input,select,textarea,button){font:inherit;color:inherit;border:1px solid #d8ddd6;border-radius:5px;background:#fff;padding:6px 10px;min-height:33px;width:auto;height:auto;max-width:100%;margin:0}
.cp-panel :is(input,select,textarea){width:100%;display:block}
.cp-panel :is(input,select,textarea,button):focus-visible{outline:2px solid #98b5a7;outline-offset:1px}
.cp-panel textarea{line-height:1.65;resize:vertical;white-space:pre-wrap}
.cp-panel button{cursor:pointer;white-space:normal;line-height:1.35;font-size:12px}
.cp-panel :is(button.primary,.cp-angles button[aria-pressed=true]){background:var(--pine);border-color:var(--pine);color:white}
.cp-panel button:enabled:hover{background:#eaf1ec;border-color:#8ba898;color:var(--pine)}
.cp-panel button:disabled{cursor:default;opacity:.45}
.cp-panel button.cp-link{border:0;background:none;min-height:20px;padding:3px;color:#846338}
.cp-panel .cp-nav{display:flex;gap:20px;border-bottom:1px solid var(--line);margin-bottom:14px;align-items:center;padding:0;flex-wrap:wrap}
.cp-panel .cp-nav button{padding:4px 0 10px;background:none;border:0;border-radius:0;border-bottom:2px solid transparent;color:var(--muted);font-size:14px}
.cp-panel .cp-nav button[aria-pressed=true]{border-bottom-color:var(--pine);font-weight:bold;color:var(--pine)}
.cp-panel .cp-grid{display:grid;gap:18px;grid-template-columns:minmax(0,1.9fr) minmax(235px,1fr);align-items:start}
.cp-panel .cp-side{background:var(--paper);padding:15px;border-radius:7px;max-height:59vh;overflow:auto}
.cp-panel .cp-section{padding:12px 0;border-top:1px solid var(--line)}
.cp-panel .cp-section:first-child{padding-top:0;border:0}
.cp-panel .cp-section:last-child{padding-bottom:0}
.cp-panel small,.cp-panel .cp-dim,.cp-panel summary{color:var(--muted);font-size:12px}
.cp-panel summary{cursor:pointer;margin:4px 0}
.cp-panel .cp-reason{font-size:12px;margin:5px 0}
.cp-panel .cp-warn{color:#885b22;font-size:12px}
.cp-panel .cp-alert{background:#fbf2e1;padding:9px 11px;color:#86561e;font-size:12px;border-radius:4px;margin:8px 0}
.cp-panel .cp-note{white-space:pre-wrap}
.cp-panel .cp-foot{border-top:1px solid var(--line);margin-top:14px;padding-top:12px}
.cp-panel .cp-foot button.primary{padding:9px 15px}
.cp-panel .cp-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.cp-panel .cp-meta label{color:#4b655b;font-size:12px}
.cp-panel .cp-meta :is(input,select){font-size:13px;margin-top:3px;color:#173e33}
.cp-panel .cp-history{background:white;padding:8px 10px;margin:7px 0;border-radius:4px}
.cp-panel .cp-history .cp-row{border-top:1px solid var(--line);padding:4px 0}

.cp-panel .cp-layout{display:grid;grid-template-columns:minmax(0,1fr) min(390px,42%);align-items:start;gap:22px}
.cp-panel .cp-hub{position:sticky;top:0;min-width:0}
.cp-panel .cp-row.cp-angles{gap:6px}
.cp-panel .cp-angles button{flex:1 1 auto}
.cp-panel .cp-draft{min-width:0}
.cp-panel .cp-heading{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:8px 0}
.cp-panel .cp-options{display:grid;gap:5px;margin-top:10px}
.cp-panel .cp-options button{display:flex;gap:10px;text-align:left;line-height:1.55;font-size:13px}
.cp-panel .cp-options b{flex:none;font:italic 17px Georgia,serif;color:#907246}
.cp-panel .cp-options button[aria-pressed=true]{background:#eef5ef;border-color:#63957c;color:var(--pine)}
.cp-panel .cp-risks{border:1px solid var(--line);border-radius:7px;padding:9px 12px;margin:14px 0;background:#fff}
.cp-panel .cp-risks.bad{border-color:#e5b6af;background:#fff6f3}
.cp-panel .cp-risks.bad b{color:#99291f}
.cp-panel .cp-risks button{display:block;width:100%;padding:4px 0;border:0;background:transparent;text-align:left}
.cp-panel .cp-risks mark{color:#a62013;background:#ffddd6;font-weight:600;padding:1px 3px}
.cp-panel .cp-field{position:relative;background:white}
.cp-panel .cp-field textarea,.cp-panel .cp-mirror{font:inherit;line-height:1.65;letter-spacing:normal;white-space:pre-wrap;word-break:normal;overflow-wrap:break-word;padding:6px 10px;border:1px solid #d8ddd6;border-radius:5px;scrollbar-gutter:stable}
.cp-panel .cp-mirror{pointer-events:none;position:absolute;inset:0;overflow:hidden;color:transparent}
.cp-panel .cp-mirror mark{background:#ffcec7;color:transparent;box-shadow:inset 0 -2px #d94839}
.cp-panel .cp-field textarea{position:relative;background:transparent}
.cp-panel .cp-field textarea[aria-invalid=true]{border-color:#d18376}
.cp-panel .cp-row input[type=checkbox]{display:inline;min-height:0;height:15px;width:15px;vertical-align:middle}
.cp-panel .cp-hint{font-size:12px;color:#9b2b22}
.cp-panel .cp-width{width:auto;padding:4px 8px;min-height:28px;font-size:12px}
.cp-panel .cp-phone{width:min(100%,var(--phone,390px));margin:9px auto;border-radius:12px;border:1px solid #e0e2df;background:#f4f4f4;overflow:auto;scrollbar-width:thin;max-height:55vh}
.cp-panel .cp-waterfall{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;padding:6px;align-items:start;overflow-wrap:anywhere}
.cp-panel .cp-card{margin-bottom:7px;background:white;border-radius:8px;overflow:hidden;color:#202124}
.cp-panel .cp-card img{display:block;width:100%;height:auto;object-fit:cover;background:#ebece8}
.cp-panel .cp-card strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:20px;max-height:40px;font-size:14px;font-weight:600;margin:7px 8px 5px;white-space:pre-wrap}
.cp-panel .cp-card small{display:block;padding:0 8px 8px;font-size:11px;line-height:16px;color:#676d6a}
.cp-panel .cp-live{outline:2px solid #497c64;outline-offset:-1px}
.cp-panel .cp-live small{font-weight:600;color:var(--pine)}
.cp-panel .cp-empty{padding:16px;color:#7b6654;background:#f8f3ea}
.cp-panel .cp-caption{font-size:12px;color:var(--muted);margin:5px 0}
.cp-panel .cp-internal{padding:10px 14px;border-radius:7px;background:#f8f8f4;margin:12px 0 0}
.cp-panel .cp-internal details{padding:2px 0}
.cp-panel .cp-layout.full-preview .cp-phone{max-height:69vh}
.cp-panel .cp-layout.full-preview .cp-hub{position:static}
@container (max-width:770px){
  .cp-panel .cp-grid,.cp-panel .cp-layout{grid-template-columns:1fr}
  .cp-panel .cp-side{max-height:none}
  .cp-panel .cp-meta{grid-template-columns:repeat(2,minmax(0,1fr))}
  .cp-panel .cp-nav{gap:10px}
  .cp-panel .cp-hub{position:static}
  .cp-panel .cp-layout.full-preview .cp-hub{grid-row:1}
}
@container (max-width:370px){.cp-panel .cp-meta{grid-template-columns:1fr}}
`

function rationale(p, angle) {
  if (angle === '主题故事') return '围绕已确认的主题串联各页内容，核对叙述顺序。'
  if (angle === '读者提问') return '从读者的角度组织内容，逐项核对回答是否有依据。'
  return '按已确认字段整理信息，再列出各页内容，方便读者查阅。'
}

const copyLabels={...labels,hook:'互动引导语'}
const missingFields = p => Object.keys(p.gaps || {}).filter(k => !p.gaps[k]?.trim())
// 仅做本地文字筛查。提示运营人工复核，不自动改稿或代替平台审核。
const rules=[
  [/全网(?:最低|最强|第一|首家|唯一|最火)|最(?:好(?!奇)|高(?:级|端)?|佳|强|低价|优惠|专业|顶尖|优秀|权威|领先|完美|受欢迎)|史上最|顶级|极品|唯一|国家级|世界级|绝对(?:领先|安全|有效)|行业第一|第一名|全国第一|销量第一|史无前例|独家首创|首屈一指|天花板|无可替代|NO\.\s*1/gi,
   '绝对化或排名表述，请改为可核实的具体事实'],
  [/100\s*[%％]|百分之?百|包教包会|包学会|包会|保过|包过|保证(?:[一二三四五六七八九十\d]+(?:节|次|天|周))?(?:见效|提升|提高|进步|效果|成功|学会|有效|治好|无伤|安全)|必然(?:有效|提升)|立竿见影|无效退款|稳赚|零风险|绝对有效|快速见效|一定(?:见效|有效|学会|提升)/g,
   '可能构成效果保证，请说明实际内容，避免承诺结果'],
  [/治愈|根治|包治|药到病除|治疗(?:疼痛|损伤|疾病)|特效药|疗效|有效预防|永久消除|杜绝受伤|不受伤|零伤病|零副作用/g,
   '涉及疗效或伤病保证，请核实依据并调整措辞'],
  [/加(?:我|微信|微|[Vv])|(?:微信|VX|V信|薇信|微.?信)(?:号|聊|联系|搜索|咨询)|扫码|二维码|站外交易|私信(?:领取|下单|购买|付款|报名)|点击链接|[1][3-9]\d{9}|https?:\/\/[^\s，。]+/gi,
   '涉及站外引导或联系方式，请检查隐私与平台规则'],
  [/点赞(?:收藏)?(?:就|后|领|有礼)|关注(?:就送|领|有礼)|转发抽奖|评论区(?:扣|打)[「“"']?|刷单|互赞|返现/g,
   '可能涉及诱导互动，请改为自然提问'],
  [/名额(?:有限|仅剩)|仅剩\s*\d+|最后\s*\d+\s*(?:个|名|席)|限时抢购|火热招生|正在招生|仍可报名|马上报名/g,
   '请核实当前名额与报名状态，不确定时请移除'],
  [/待业务确认|待确认|待补充?|待定|未确认|待填写|请填写|待核实|【占位/g,
   '含内部提示，请回需求核对补齐，复制和发布将自动过滤未确认片段']
]
export function publicationRisks(p) {
  const fields=normalize(p.copy)
  if (p.copyHook) {
    fields.hook=p.copyHook
    if (fields.comment===fields.hook) fields.comment=''
    else if (fields.comment.endsWith('\n\n'+fields.hook)) fields.comment=fields.comment.slice(0,-fields.hook.length-2)
  }
  const checks=rules
  const hits=[]
  for (const [key,text] of Object.entries(fields)) {
    const found=[]
    for (const [re,reason] of checks) {
      for (const m of text.matchAll(re)) found.push({
        key, label:copyLabels[key], word:m[0], reason, start:m.index, end:m.index+m[0].length
      })
    }
    let last=0
    for (const hit of found.sort((a,b)=>a.start-b.start||b.end-a.end)) {
      if (hit.start<last) continue
      last=hit.end
      hits.push(hit)
    }
  }
  return hits
}

function download(text) {
  const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url
  a.download='发布文案.txt'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}

export function feedReferences(p,db) {
  const ok=id=>id&&!['排除','exclude','excluded'].includes(p.refs?.[id])
  const brand=(p.brand?.refs||[]).filter(x=>ok(x.id)&&(!x.brandId||x.brandId===p.brand?.id))
    .map(x=>({id:x.id,title:x.name||'品牌参考',from:p.brand?.name||'品牌参考'}))
  if (p.brand?.id !== 'bcw') return brand.slice(0,5)
  const local=(db?.notes||[]).filter(n=>ok(n.images?.[0])&&p.refs?.[n.images[0]])
    .map(n=>({id:n.images[0],title:n.title||n.topic,from:n.account}))
  return [...brand,...local].slice(0,5)
}

function coverRatio(p) {
  const ratio=p.pages?.[0]?.ratio||p.ratio
  return ['4:3','3:4','1:1','2:3','9:16'].includes(ratio)?ratio:'4:3'
}

function mountFeed(host,{p,db,request,esc}) {
  const refs=feedReferences(p,db)
  const coverSize=coverRatio(p),ratio=coverSize.replace(':','/')
  const card=x=>`<div class="cp-card"><img src="/thumb/${encodeURIComponent(x.id)}" alt="${esc(x.title)}">
    <strong>${esc(x.title)}</strong><small>${esc(x.from)}</small></div>`
  host.innerHTML=`<div class="cp-row cp-between"><b>小红书首页效果</b>
    <select class="cp-width" aria-label="模拟手机宽度"><option value="390">390 px</option><option value="360">360 px</option><option value="320">320 px</option></select></div>
    <div class="cp-caption">双列模拟预览 · 仅供比较封面和标题</div>
    <div class="cp-phone"><div class="cp-waterfall">
      <div><div class="cp-card cp-live">
        <div class="cp-empty">正在读取当前封面…</div>
        <img alt="当前第 1 页封面" hidden style="aspect-ratio:${ratio}">
        <strong></strong><small>${esc(p.brand?.name||'当前品牌')} · 当前稿</small>
      </div>${refs.filter((_,n)=>n%2).map(card).join('')}</div>
      <div>${refs.filter((_,n)=>!(n%2)).map(card).join('')||'<div class="cp-empty">暂无本品牌同类对照</div>'}</div>
    </div></div>
    <div class="cp-caption cp-lines"></div>
    <div class="cp-caption">${refs.length?'对照来自当前品牌的本地参考。':'可在灵感板存入本品牌参考。'}仅模拟手机浏览，不预测曝光和点击。</div>`
  const find=s=>host.querySelector(s)
  const img=find('.cp-live img'),empty=find('.cp-empty'),label=find('.cp-live strong')
  const phone=find('.cp-phone')
  function measure(){
    if (!host.isConnected||!label.clientWidth) return
    const overflow=label.scrollHeight>label.clientHeight+1
    find('.cp-lines').textContent=coverSize+' · '+Math.round(phone.clientWidth)+' px · '+(overflow?'标题超过两行，末尾会折叠':label.clientHeight>23?'标题换为两行':'标题在一行内')
  }
  find('.cp-width').onchange=ev=>{
    phone.style.setProperty('--phone',ev.target.value+'px')
    measure()
  }
  host.addEventListener('error',ev=>{
    if (ev.target===img) {
      img.hidden=true
      empty.hidden=false
      empty.textContent='当前封面无法读取，请检查配图'
    } else if (ev.target.matches('img')) {
      ev.target.hidden=true
      ev.target.closest('.cp-card').querySelector('small').textContent='对照缺图，请检查参考库'
    }
  },true)
  async function cover(){
    if (!p.pages?.length) {empty.textContent='请先在需求中添加封面';return}
    try {
      const r=await request('preview',{p,i:0})
      const blob=await r.blob()
      if (!host.isConnected) return
      const url=URL.createObjectURL(blob)
      try {
        img.src=url
        await img.decode()
        img.hidden=false
        empty.hidden=true
      } finally {URL.revokeObjectURL(url)}
    } catch {
      empty.textContent='当前封面尚不可用，请先检查第 1 页的配图和排版'
    }
  }
  cover()
  return title=>{
    label.textContent=title||'请填写标题'
    label.title=title
    requestAnimationFrame(measure)
  }
}

function fromPreset(item,previous) {
  const src=previous?.titles?.length===3 ? previous : item
  const {titles,body,tags,comment,hook}=src
  return {titles:[...titles],index:[0,1,2].includes(src.index)?src.index:0,
    body,tags,comment,hook:hook||'',useHook:!!src.useHook}
}
function fromLocal(copy) {
  const {title,body,tags,comment}=normalize(copy)
  return {titles:[title],index:0,body,tags,comment,hook:'',useHook:false}
}
function selected(draft){
  return {title:draft.titles[draft.index],body:draft.body,tags:draft.tags,
    comment:[draft.comment,draft.useHook?draft.hook:''].filter(Boolean).join('\n\n')}
}

export function copyPanel(root,ctx){return openCopy(root,ctx,'write')}
export function feedPanel(root,ctx){return openCopy(root,ctx,'feed')}

async function openCopy(root,ctx,start) {
  const {p,api,toast,esc,save}=ctx
  const edit=fn=>ctx.edit(fn,'copy')
  const e=v=>esc(String(v??''))
  const btn=(action,label,cls='',attrs='')=>
    `<button type="button" data-act="${action}" class="${cls}" ${attrs}>${e(label)}</button>`
  root.innerHTML=`<section class="cp-panel"><style>${css}</style>
    <nav class="cp-nav">${btn('write','发布文案')}${btn('feed','小红书首页效果')}${btn('results','版本复盘')}
      <div style="margin-left:auto" class="cp-dim">${e(p.brand?.name)} · 不自动发布</div></nav>
    <div class="cp-progress" role="status">正在核对当前项目的可选文案…</div>
    <div class="cp-layout" hidden><div class="cp-write"></div><div class="cp-hub"></div></div>
    <div class="cp-results" hidden></div>
  </section>`
  const panel=root.querySelector('.cp-panel')
  const find=s=>panel.querySelector(s)
  const all=s=>[...panel.querySelectorAll(s)]
  const write=find('.cp-write'),result=find('.cp-results')
  const angles=localAngles(p)
  let catalog={angles:[],gaps:[],notice:''}
  if (p.confirmed) {
    try { catalog=await api('angles',{p}) }
    catch { catalog.notice='内置文案暂时不可用，仍可使用本地写稿。' }
  }
  if (!panel.isConnected) return
  const presets=catalog.angles
  const missing=missingFields(p)
  let tab=start,busy=false,series=0,previous,hits=[]
  let preset=presets.find(a=>a.id===p.copyPreset)
  let invalid=!preset&&!!(p.copyPreset||p.copySource==='preset')
  let angle=preset?.label||(angles.includes(p.angle)?p.angle:angles[0])
  let source=preset?'preset':invalid?'local':p.copySource||'local'
  let draft=preset?fromPreset(preset,p.copyDrafts?.[preset.id]):fromLocal(invalid?{}:p.copy)
  const live=mountFeed(find('.cp-hub'),ctx)
  const snapshot=()=>({preset,angle,draft:structuredClone(draft),source})
  function commit(approved=false) {
    if (invalid) return
    edit(()=>{
      p.angle=angle
      p.copySource=source
      p.copyPreset=preset?.id||''
      p.copyHook=draft.useHook?draft.hook:''
      p.copy=selected(draft)
      if (preset) (p.copyDrafts??={})[preset.id]=structuredClone(draft)
      p.copyApproved=approved
    })
  }
  function evidence() {
    const facts=[...new Set(p.pages.flatMap(q=>q.fields))].map(i=>p.fields[i]).filter(f=>f?.value)
    return `<div class="cp-internal">
      <details><summary>推荐依据与原文核对 · 仅内部可见</summary>
        <div class="cp-reason">${e(preset?.why||rationale(p,angle))}</div>
        ${facts.map(f=>`<div class="cp-note">${e(f.label)}　${e(f.value)}</div>`).join('')}
        ${p.pages.map(q=>`<div class="cp-note cp-top">${e([q.title,q.body].filter(Boolean).join('\n'))}</div>`).join('')}
      </details>
    </div>`
  }
  function field(key) {
    const hook=key==='hook'
    const rows={title:2,body:10,tags:2,comment:3,hook:2}
    return `<div class="cp-top">
      <div class="cp-row cp-between"><label for="cp-${key}">${copyLabels[key]}　<small data-count="${key}"></small></label>
      ${hook?`<label><input type="checkbox" data-hook ${draft.useHook?'checked':''}> 附在置顶首评末尾</label>`:
        btn('clip-'+key,'复制'+labels[key],'cp-link')}</div>
      <div class="cp-field"><div class="cp-mirror" aria-hidden="true"></div><textarea id="cp-${key}" rows="${rows[key]}" data-copy="${key}" spellcheck="false"></textarea></div>
      <div data-hint="${key}" class="cp-hint"></div>
    </div>`
  }
  function renderWrite(){
    const blocked=!p.confirmed?'请先在需求核对中确认本单。':invalid?'需求已变化或原文案暂不可用，请重新选稿。':''
    const alert=missing.length?`<div class="cp-alert"><b>待业务确认 · ${missing.map(e).join('、')}</b>
      <div>请回需求核对补齐。未确认的内容不会复制或打入发布包，发稿前请再核实。</div></div>`:''
    write.innerHTML=`${alert}${blocked?`<div class="cp-alert">${blocked}</div>`:''}
      ${catalog.notice?`<div class="cp-heading"><b>${e(catalog.notice)}</b>
        ${preset?btn('reset','恢复本套原稿','cp-link'):''}${previous?btn('undo-copy','还原上一稿','cp-link'):''}</div>`:''}
      ${presets.length?`<div class="cp-row cp-angles">${presets.map((a,n)=>btn('preset-'+n,a.label,'',`aria-pressed="${a===preset}"`)).join('')}</div>`:''}
      <div class="cp-heading">
        ${!preset?`<b>${source==='local'?'本地写稿':'当前稿件'}</b>`:''}
        ${preset?'':!catalog.notice&&previous?btn('undo-copy','还原上一稿','cp-link'):''}
      </div>
      <details ${preset?'':'open'}><summary>按本次需求在本机写稿</summary>
        <div class="cp-row cp-angles">${angles.map((a,n)=>btn('angle-'+n,a,'',`aria-pressed="${!preset&&source==='local'&&a===angle}"`)).join('')}
        ${!preset?btn('generate','重新生成','cp-link'):''}</div>
      </details>
      ${preset?`<div class="cp-options" aria-label="候选标题">${draft.titles.map((value,n)=>
        `<button type="button" data-act="title-${n}" aria-pressed="${n===draft.index}"><b>0${n+1}</b><span>${e(value||'标题待补')}</span></button>`).join('')}</div>`:''}
      <div class="cp-risks" role="status"></div>
      <div class="cp-draft">
        ${keys.map(field).join('')}${preset?field('hook'):''}
        ${evidence()}
      </div>
      <div class="cp-row cp-foot">
        <div class="cp-fill"><b class="cp-status"></b>
          ${missing.length?'<div class="cp-warn">待确认 · '+missing.map(e).join('、')+'</div>':''}
          <div class="cp-dim">复制标题、正文、标签与置顶首评，空项略过。</div></div>
        ${btn('clip-all','一键复制全文','primary')}${btn('download','保存 TXT')}${btn('draft','保存草稿版本')}${btn('approve','确认文案并保存')}
      </div>`
    for (const el of all('textarea[data-copy]')) {
      const k=el.dataset.copy
      el.value=k==='title'?draft.titles[draft.index]:draft[k]
      el.disabled=!!blocked
      el.onscroll=()=>{el.previousElementSibling.scrollTop=el.scrollTop}
    }
    for(const b of all('.cp-angles button,[data-hook]')) b.disabled=!p.confirmed
    refresh()
  }
  function refresh() {
    const copy=selected(draft)
    hits=publicationRisks({...p,copy,copyHook:draft.useHook?draft.hook:''})
    const risks=find('.cp-risks')
    risks.classList.toggle('bad',!!hits.length)
    const summary=hits.length?'请核实 '+hits.length+' 处用词':!p.confirmed||invalid||!combined(copy)?'等待选稿':'当前规则未命中风险词'
    risks.innerHTML=`<b>发前体检 · ${summary}</b>
      ${hits.map((hit,n)=>`<button type="button" data-act="alert-${n}">${hit.label}　<mark>${e(hit.word)}</mark>　${e(hit.reason)} ↗</button>`).join('')}
      <div class="cp-dim">仅按本地规则筛查，不能保证平台放行或法律合规。${hits.length?'点提示可定位原句。':''}</div>`
    for(const el of all('textarea[data-copy]')) {
      const k=el.dataset.copy,txt=el.value,mirror=el.previousElementSibling
      const matches=hits.filter(x=>x.key===k)
      el.setAttribute('aria-invalid',String(!!matches.length))
      let cursor=0,html=''
      for (const hit of matches) {
        html+=e(txt.slice(cursor,hit.start))+'<mark>'+e(hit.word)+'</mark>'
        cursor=hit.end
      }
      mirror.innerHTML=html+e(txt.slice(cursor))+'\u200b'
      find('[data-hint="'+k+'"]').textContent=[...new Set(matches.map(x=>x.reason))].join('。')
      mirror.scrollTop=el.scrollTop
      find('[data-count="'+k+'"]').textContent=Array.from(txt).length+' 字'
    }
    if(preset) find('[data-act="title-'+draft.index+'"] span').textContent=copy.title||'标题待补'
    live(copy.title)
    const blocked=!p.confirmed||invalid||!combined(copy)
    const approved=p.copyApproved&&!hits.length&&!blocked
    find('.cp-status').textContent=approved?(missing.length?'稿件文字已复核 · 业务待确认':'稿件文字已复核'):'稿件待复核'
    for (const k of keys) find('[data-act=clip-'+k+']').disabled=blocked||!copy[k].trim()
    for (const k of ['clip-all','download']) find('[data-act='+k+']').disabled=blocked
    const approve=find('[data-act=approve]')
    approve.disabled=blocked||!!hits.length||!copy.title.trim()
    approve.textContent=approved?'取消复核':'确认文案并保存'
    find('[data-act=draft]').hidden=approved||!p.confirmed||invalid
  }
  async function generate(next) {
    const data=await api('copy',{p:{...p,angle:next,copyPreset:'',copySource:'local',copyHook:''}})
    if (!panel.isConnected) return
    if (!invalid) previous=snapshot()
    preset=null
    invalid=false
    angle=next
    source='local'
    draft=fromLocal(data)
    commit()
    renderWrite()
    toast('已按「'+angle+'」在本机写稿，请核对原文。')
  }
  function choose(item,reset=false) {
    if (!item||(!reset&&item===preset)) return
    if (!invalid) previous=snapshot()
    preset=item
    angle=item.label
    source='preset'
    invalid=false
    draft=fromPreset(item,reset?null:p.copyDrafts?.[item.id])
    commit()
    renderWrite()
  }

  function history() {
    const rows = (p.results || []).slice().reverse()
    const fields = {account:'账号',published:'发布日期',observed:'统计日期',...marketing,firstDraft:'首稿',...timing}
    return `<div class="cp-row cp-between"><b>已记录</b><small>${rows.length} 次</small></div>
      ${rows.map(row=>`<div class="cp-history">
        <b>v${e(row.rev)}　${e(row.title)}</b><div class="cp-dim">${e(row.angle)}　${e(row.stamp)}</div>
        ${Object.entries(fields).filter(([k])=>row[k] != null && row[k] !== '').map(([k,label])=>
          `<div class="cp-row cp-between"><span>${label}</span><b>${e(row[k])}</b></div>`).join('')}
      </div>`).join('') || '<p class="cp-dim">尚无记录。</p>'}
      <p class="cp-dim">只录入真实后台数据和人工计时。空值不计为零，不根据互动倒推曝光、点击或转化。更正时追加同版记录，保留历史。</p>`
  }
  let versions = [], linked
  async function linkVersion() {
    const seq = ++series
    const rev = Number(find('[name=rev]').value)
    linked = null
    const target = find('.cp-linked')
    const record = find('[data-act=record]')
    const manuscript = find('.cp-manuscript')
    manuscript.hidden = true
    manuscript.open = false
    record.disabled = true
    if (!versions.some(v=>v.rev===rev)) {
      target.textContent = '请先保存一个项目版本，再关联复盘数据。'
      return
    }
    target.textContent = '读取版本…'
    try {
      const data = await api('load',{id:p.id,rev})
      if (!panel.isConnected || seq !== series) return
      if (data.id !== p.id || data.rev !== rev || (data.brand?.id||'bcw')!==(p.brand?.id||'bcw')) throw new Error('所选版本与记录不一致，请重新选择。')
      const version = versions.find(v=>v.rev===rev)
      linked = {id:p.id,rev,stamp:version.stamp,angle:data.angle,title:data.copy?.title || ''}
      target.textContent = [linked.title || '标题为空', '封面 '+coverRatio(data), data.pages.length+' 页',
        data.copyApproved ? '文案已复核' : '文案待复核'].join('  ·  ')
      find('.cp-manuscript .cp-note').textContent = combined(normalize(data.copy))
      manuscript.hidden = !find('.cp-manuscript .cp-note').textContent
      record.disabled = false
    } catch (err) {
      if (seq===series) target.textContent = err.message || '读取失败，请重新选择版本。'
    }
  }
  async function loadVersions() {
    const rows = await api('list',{id:p.id})
    if (!panel.isConnected) return
    versions = rows.filter(v=>v.id===p.id)
    find('[name=rev]').innerHTML = versions.map(v =>
      `<option value="${e(v.rev)}" ${v.rev===p.rev?'selected':''}>v${e(v.rev)}　${e(v.label)}　${e(v.stamp)}</option>`
    ).join('') || '<option value="">尚无已保存版本</option>'
    await linkVersion()
  }
  function metrics(items) {
    return Object.entries(items).map(([k,title])=>
      `<label>${title}<input type="number" min="0" step="${k in timing && k!=='reworks'?'any':'1'}" name="${k}"></label>`).join('')
  }
  async function renderResults() {
    if (!result.firstElementChild) {
      result.innerHTML = `<div class="cp-grid">
        <form>
          <div class="cp-section">
            <div class="cp-row cp-between"><b>关联已保存的稿件版本</b>${btn('save','保存当前版本')}</div>
            <select name="rev" aria-label="关联已保存版本" class="cp-top"></select>
            <div class="cp-reason cp-linked">正在读取版本…</div>
            <details class="cp-manuscript" hidden><summary>查看所选版本的原稿</summary><div class="cp-note"></div></details>
          </div>
          <div class="cp-section">
            <div class="cp-row cp-between"><b>发布结果</b><small>仅记录实测值，未知项留空</small></div>
            <div class="cp-meta cp-top">
              <label>发布账号<select name="account"><option value=""></option><option>${e(p.brand.name)}</option></select></label>
              <label>发布日期<input type="date" name="published"></label>
              <label>统计日期<input type="date" name="observed"></label>
              ${metrics(marketing)}
            </div>
          </div>
          <details class="cp-section"><summary>补充首稿、返工和用时</summary>
            <div class="cp-meta cp-top">
              <label>首稿可用性<select name="firstDraft"><option value=""></option><option>可直接使用</option><option>需修改</option><option>需重做</option></select></label>
              ${metrics(timing)}
            </div>
          </details>
          <div class="cp-row cp-foot"><div class="cp-fill cp-dim">保存为新版本，所选原稿保持不变。</div>
            ${btn('record','记录并保存版本','primary','disabled')}
          </div>
        </form>
        <aside class="cp-side">${history()}</aside>
      </div>`
      find('form').addEventListener('submit',event=>event.preventDefault())
    }
    await loadVersions()
  }
  async function record() {
    const form = find('form')
    if (!linked || linked.rev !== Number(form.elements.rev.value)) return toast('请重新选择稿件版本。')
    if (!form.reportValidity()) return
    const values = Object.fromEntries(new FormData(form))
    if (values.observed && values.published && values.observed < values.published) return toast('统计日期不能早于发布日期。')
    const numeric = Object.keys({...marketing,...timing})
    for (const key of numeric) {
      if (values[key] === '') continue
      const n = Number(values[key])
      if (n < 0 || !Number.isFinite(n) || ((key in marketing || key==='reworks') && !Number.isSafeInteger(n)))
        return toast('请填写有效的非负数。')
      values[key] = n
    }
    if (!values.firstDraft && numeric.every(k=>values[k]==='')) return toast('请至少记录一项实际结果。')
    const entry = {...values, ...linked}
    edit(() => {p.results = [...(p.results || []),entry]})
    form.reset()
    find('.cp-results .cp-side').innerHTML = history()
    await save('复盘 · 关联 v'+entry.rev)
    await loadVersions()
    toast('记录已关联到 v'+entry.rev+'。')
  }
  async function output(k,asFile=false) {
    const initial=JSON.stringify(p.copy)
    const clean=normalize(await api('clean',{p}))
    if (!panel.isConnected) return
    if (initial!==JSON.stringify(p.copy)) return toast('文案刚有修改，请再次点击获取最新稿')
    const text=k==='all'?combined(clean):clean[k]
    if (!text.trim()) return toast('去除未确认内容后为空，请先完善文案')
    if (asFile) return download(text)
    try {
      await navigator.clipboard.writeText(text)
      toast('已复制'+(labels[k]||'全文')+(hits.length?' · 仍有风险词待核实':missing.length?' · 仍有业务信息待核实':''))
    } catch {
      if (!panel.isConnected) return
      const box=document.createElement('textarea')
      box.value=text
      box.readOnly=true
      box.setAttribute('aria-label','复制净稿')
      box.addEventListener('blur',()=>box.remove(),{once:true})
      write.append(box)
      box.focus()
      box.select()
      toast('请按 Ctrl+C 复制已选中的净稿')
    }
  }
  async function show(next) {
    tab=next
    find('.cp-layout').hidden=tab==='results'
    result.hidden=tab!=='results'
    find('.cp-layout').classList.toggle('full-preview',tab==='feed')
    for (const el of all('nav button')) el.setAttribute('aria-pressed',el.dataset.act===tab)
    if (tab==='results') return renderResults()
    find('.cp-draft').hidden=tab==='feed'
    refresh()
  }
  panel.addEventListener('input',event=>{
    const el=event.target,k=el.dataset.copy
    if (el.hasAttribute('data-hook')) draft.useHook=el.checked
    else if (k==='title') draft.titles[draft.index]=el.value
    else if (k&&Object.hasOwn(copyLabels,k)) draft[k]=el.value
    else return
    commit()
    refresh()
  })
  panel.addEventListener('change',event=>{
    if (event.target.name==='rev') linkVersion()
  })
  panel.addEventListener('click',async event=>{
    const button=event.target.closest('[data-act]')
    if (!button||busy||button.disabled) return
    const action=button.dataset.act
    if (action.startsWith('alert-')) {
      const hit=hits[+action.slice(6)]
      if (!hit) return
      if (tab==='feed') await show('write')
      const el=find('#cp-'+hit.key)
      if (!el) return
      el.focus()
      el.setSelectionRange(hit.start,hit.end)
      el.scrollIntoView({block:'center'})
      return
    }
    busy=true
    try{
      if (action.startsWith('clip-')) return await output(action.slice(5))
      if (action==='download') return await output('all',true)
      panel.inert=true
      if (['write','results','feed'].includes(action)) return await show(action)
      if (action==='generate') await generate(angle)
      if (action.startsWith('angle-')) await generate(angles[+action.slice(6)])
      if (action.startsWith('preset-')) choose(presets[+action.slice(7)])
      if (action==='reset') choose(preset,true)
      if (action.startsWith('title-')&&draft.index!==+action.slice(6)) {
        draft.index=+action.slice(6)
        commit()
        renderWrite()
      }
      if (action==='undo-copy'&&previous) {
        const old=previous
        previous=snapshot()
        preset=old.preset
        draft=old.draft
        angle=old.angle
        source=old.source
        commit()
        renderWrite()
      }
      if (action==='approve') {
        if (hits.length||invalid) return
        commit(!p.copyApproved)
        refresh()
        await save(p.copyApproved?'稿件文字复核':'撤销文案复核')
        toast(p.copyApproved?'已保存文字复核记录。':'已撤销文案复核。')
      }
      if (action==='save'||action==='draft') {
        await save(action==='draft'?'文案草稿':'保存稿件')
        if (tab==='results') await loadVersions()
        toast('项目已保存为 v'+p.rev+'。')
      }
      if (action==='record') await record()
      find('.cp-draft').hidden=tab==='feed'
    } catch(err){
      toast(err.message||String(err))
    } finally {
      busy=false
      panel.inert=false
    }
  })
  find('.cp-progress').hidden=true
  renderWrite()
  await show(start)
}
