// 本地摄影素材与参考库共用一条逐图审核路径。检查前只预览，确认后才入库。
const css = `
.as-panel,.as-check{--pine:#154b3d;--line:#dfe3dc;--paper:#f6f6f1;--quiet:#61716a;--bronze:#886444;color:#1c4036;font:13px/1.55 "Microsoft YaHei UI",sans-serif;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.as-panel{container-type:inline-size}
:is(.as-panel,.as-check) *{box-sizing:border-box;min-width:0}
:is(.as-panel,.as-check) [hidden]{display:none!important}
:is(.as-panel,.as-check) :is(button,select,input,textarea){font:inherit;line-height:1.5;border-radius:6px}
:is(.as-panel,.as-check) button{min-height:32px;height:auto;width:auto;white-space:normal;padding:6px 10px;font-size:12px;cursor:pointer}
:is(.as-panel,.as-check) button:disabled{opacity:.46;cursor:default}
:is(.as-panel,.as-check) button.primary{color:white;background:var(--pine);border-color:var(--pine)}
:is(.as-panel,.as-check) :focus-visible{outline:2px solid #8db0a0;outline-offset:2px}
.as-panel :is(select,input:not([type=file]),textarea){width:100%;height:auto;background:white;color:var(--pine);padding:7px 9px;border:1px solid var(--line);margin:4px 0}
.as-panel textarea{resize:vertical}
:is(.as-panel,.as-check) :is(.as-quiet,small){font-size:12px;color:var(--quiet)}
.as-panel .as-warn,.as-check .as-warn{font-size:12px;color:#955328}
:is(.as-panel,.as-check) .as-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
:is(.as-panel,.as-check) .as-between{justify-content:space-between}
:is(.as-panel,.as-check) .as-grow{flex:1 1 155px}
.as-panel .as-tabs{border-bottom:1px solid var(--line);gap:18px;margin-bottom:12px}
.as-panel .as-tabs button{padding:5px 0 8px;border:0;border-radius:0;background:none;color:var(--quiet);font-size:14px;border-bottom:2px solid transparent}
.as-panel .as-tabs button[aria-pressed=true]{border-color:var(--pine);color:var(--pine);font-weight:bold}
.as-panel .as-drop{padding:10px 13px;background:var(--paper);border:1px dashed #cecfc2;border-radius:8px}
.as-panel .as-over{background:#e7efe8;border-color:var(--pine)}
.as-panel .as-layout{display:grid;grid-template-columns:minmax(270px,38%) 1fr;gap:20px;margin-top:14px}
.as-panel .as-left,.as-panel .as-right{display:flex;flex-direction:column;gap:10px}
.as-panel .as-scroll{overflow:auto;overscroll-behavior:contain;max-height:clamp(300px,54vh,670px);padding:2px 7px 6px 1px}
.as-panel .as-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;align-content:start}
.as-panel .as-card{display:block;border-radius:7px;border:1px solid var(--line);background:white;color:var(--pine);padding:5px;text-align:left;width:100%;overflow:hidden}
.as-panel .as-card[aria-pressed=true]{border-color:var(--pine);box-shadow:inset 0 0 0 1px var(--pine);background:#eef4ee}
.as-panel .as-card b{display:block;margin:5px 0 1px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
:is(.as-panel,.as-check) .as-photo{background:repeating-conic-gradient(#e9eae2 0% 25%,#f7f7f3 0% 50%) 0 0/20px 20px;display:grid;place-items:center;overflow:hidden;border:0;border-radius:4px;padding:0}
.as-panel .as-card .as-photo{aspect-ratio:4/3;display:flex;align-items:center;justify-content:center}
.as-panel .as-photo img{width:100%;height:100%;object-fit:contain;display:block}
.as-panel .as-focus{display:grid;grid-template-columns:30% 1fr;gap:14px;align-items:center}
.as-panel .as-focus .as-photo{width:100%;height:150px;cursor:zoom-in;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.as-panel .as-controls button,.as-panel .as-cell button{padding:3px 5px;min-height:25px;font-size:12px}
.as-panel .as-controls{gap:4px;margin-top:6px}
.as-panel .as-assign{background:#edf3ed;padding:9px 12px;border-radius:7px;display:flex;flex-direction:column;gap:5px}
.as-panel .as-assign select{flex:1 1 150px;width:auto}
.as-panel .as-empty{padding:26px 15px;text-align:center;background:var(--paper);border-radius:8px;color:var(--quiet);grid-column:1/-1}
.as-panel .as-page{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:8px;align-items:center;border-bottom:1px solid var(--line);padding:8px 4px}
.as-panel .as-page.as-head{padding:2px 4px;color:var(--quiet);font-size:12px}
.as-panel .as-page.as-active{background:var(--paper)}
.as-panel .as-page .as-pg{padding:3px;text-align:left;background:none;color:var(--pine);border:0}
.as-panel .as-page .as-pg:hover{text-decoration:underline}
.as-panel .as-cell{display:flex;flex-wrap:wrap;gap:3px;align-items:center}
.as-panel .as-cell button:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;background:none;border:0;color:var(--pine);max-width:100%}
.as-panel .as-brief{background:#f7f8f4;border:0;min-height:360px;flex:1;line-height:1.85;font-size:14px;padding:12px 16px}
.as-panel .as-inputs label{display:block;font-size:12px;color:var(--quiet);margin-bottom:6px}
.as-panel .as-inputs :is(input,select,textarea){font-size:13px}
.as-check{border:0;color:var(--pine);border-radius:12px;padding:18px;width:min(990px,94vw);height:min(92vh,840px);max-width:96vw;max-height:96vh;background:white;margin:auto}
.as-check[open]{display:grid;grid-template-rows:auto minmax(150px,1fr) auto;gap:14px}
.as-check::backdrop{background:#0b211cd4}
.as-check .as-photo{overflow:auto;min-height:0;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.as-check .as-photo img{display:block;object-fit:contain;width:100%;height:100%;max-height:none;cursor:zoom-in}
.as-check .as-zoom img{width:auto;height:auto;max-width:none;cursor:zoom-out;justify-self:safe center;align-self:safe center}
.as-check .as-ticks{display:flex;gap:5px 17px;flex-wrap:wrap}
.as-check label{display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:var(--pine);font-size:13px}
.as-check input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:var(--pine)}
@container(max-width:760px){.as-panel .as-layout{grid-template-columns:1fr}.as-panel .as-scroll{max-height:none;overflow:visible}.as-panel .as-grid{max-height:250px;overflow:auto}.as-panel .as-focus .as-photo{height:114px}.as-panel .as-brief{min-height:280px}}
@container(max-width:420px){.as-panel .as-focus{grid-template-columns:1fr}.as-panel .as-page{grid-template-columns:1fr 1fr}.as-panel .as-page>:first-child{grid-column:1/-1}}
`

const choices = ['已获授权并脱敏','无残字、水印和旧标','清晰度满足用途','人物或产品完整，或为空景']
const serial = i => String(i + 1).padStart(2, '0')
const pageName = (q,i) => serial(i) + ' · ' + (q.name || q.role)
const whole = q => q?.mode === 'photo'
const byGroup = (p,q) => p.pages.filter(x => x.group === q.group && whole(x) === whole(q))
const group = (p,q) => p.groups['g' + q.group]
const used = (p,id) => p.pages.flatMap((q,i) =>
  [q.photo === id && serial(i) + (whole(q) ? ' 整张图' : ' 整张图（已保留）'),
    q.fg === id && serial(i) + (whole(q) ? ' 人物或产品（已保留）' : ' 人物或产品'),
    group(p,q)?.bg === id && serial(i) + (whole(q) ? ' 背景（已保留）' : ' 背景')].filter(Boolean))
const requiresAlpha = (p,q) => !whole(q) && (q.role === '系列分页' || p.pages.some(x=>x !== q && x.group === q.group))
const roleName = q => q.kind === 3 ? '原照' : q.role === '系列分页' ? '系列主体' : '人物或产品'
const button = (action,label,off = false,cls = '') =>
  `<button type="button" data-as="${action}" class="${cls}" ${off ? 'disabled' : ''}>${label}</button>`
const path = (id,thumb=false) => (thumb ? '/thumb/' : '/img/') + encodeURIComponent(id)

export function review(src,name,index=0,total=1,preview=false) {
  const dialog = document.createElement('dialog')
  dialog.className = 'as-check'
  dialog.setAttribute('aria-label',preview ? '查看原图' : '逐张检查摄影素材')
  dialog.innerHTML = `<style>${css}</style>
    <div class="as-row as-between">
      <b class="as-grow"></b><span class="as-quiet"></span>
      ${button('zoom','原尺寸')}${button('cancel',preview ? '关闭' : total > 1 ? '结束批次' : '取消')}
    </div>
    <div class="as-photo"><img alt="摄影素材预览"></div>
    ${preview ? '' : `<div>
      <div class="as-ticks">${choices.map(c => '<label><input type="checkbox">' + c + '</label>').join('')}</div>
      <div class="as-row as-between" style="margin-top:12px">
        <div class="as-quiet as-grow">请逐项人工核对。放大检查发丝、手指、衣缘或产品轮廓。</div>
        ${total > 1 ? button('skip','跳过此张') : ''}${button('ok','确认导入',true,'primary')}
      </div></div>`}
  `
  dialog.querySelector('b').textContent = (total > 1 ? (index+1) + ' / ' + total + ' · ' : '') + name
  const img = dialog.querySelector('img')
  const info = dialog.querySelector('span')
  const ok = dialog.querySelector('[data-as="ok"]')
  const check = () => {
    if (ok) ok.disabled = !img.naturalWidth || !!dialog.querySelector('input:not(:checked)')
  }
  img.onload = () => {
    info.textContent = img.naturalWidth + ' × ' + img.naturalHeight + ' px'
    check()
  }
  img.onerror = () => {
    info.textContent = '无法读取，请核对图片格式或重新定位'
    info.className = 'as-warn'
  }
  dialog.addEventListener('change',check)
  dialog.addEventListener('click',event => {
    const action = event.target.closest('button')?.dataset.as
    if (event.target === img || action === 'zoom') {
      const zoom = img.parentElement.classList.toggle('as-zoom')
      dialog.querySelector('[data-as="zoom"]').textContent = zoom ? '适应窗口' : '原尺寸'
    } else if (action) dialog.close(action)
  })
  return new Promise(resolve => {
    dialog.addEventListener('close',() => {
      dialog.remove()
      resolve(dialog.returnValue || 'cancel')
    },{once:true})
    document.body.append(dialog)
    dialog.showModal()
    img.src = src
  })
}

// 手工适配器。清单只在回环服务上组装；后续摄影来源可共用 review 和 accept。
export const localPhotography = {
  async plan({api,p}) {
    if (!p.confirmed || !p.pages.length) throw new Error('请先核对并确认需求与页面')
    return {status:'等待本地导入',text:await api('prompts',{p})}
  },
  async accept({p,edit,api},{id,file,name,source},restoreId) {
    const meta = id ? await api('pick',{id}) : await api('import',file)
    if (restoreId && meta.id !== restoreId) throw new Error('文件内容与原图不一致。请重新选取原件，或另行导入后更换页面用图')
    const existing = p.assets.find(a => a.id === meta.id)
    if (existing?.checked) return {id:meta.id,status:restoreId ? '已重新定位原图' : '已在库中，未重复添加'}
    edit(() => {
      const item = {...meta,name,source,checked:true}
      if (existing) Object.assign(existing,item)
      else p.assets.push(item)
    })
    return {id:meta.id,status:'已导入'}
  }
}

export async function confirmAsset(ctx,id,name) {
  if (['排除','exclude','excluded'].includes(ctx.p.refs?.[id])) return ctx.toast('请先恢复已排除的参考')
  if (await review(path(id),name) !== 'ok') return
  const result = await localPhotography.accept(ctx,{id,name,source:'参考库 · ' + name + ' · ' + id})
  ctx.toast(result.status + '，可在摄影素材面板分配用途')
  return result
}

export function conflict(p,q,role,item) {
  if (!q) return '请先添加页面'
  const g = group(p,q)
  if (!g) return '请先核对这一组系列图'
  if (whole(q) !== (role === 'photo')) return '请先切换用图方式'
  if (role === 'bg' ? g.locks?.bg : q.locks?.[role]) return '图层已锁定，请先在画布解锁'
  if (!item) return ''
  if (!item.checked) return '素材待检查，请重新定位并核验'
  const peers = byGroup(p,q)
  if (role === 'photo') {
    if (peers.some(x=>x!==q && x.photo===item.id)) return '这组系列图已有相同照片，请为本页另选照片'
  } else if (role === 'bg') {
    if (peers.some(x => x.fg === item.id)) return '同一张图不能同时用作背景和主体'
  } else {
    if (requiresAlpha(p,q) && !item.alpha) return '请导入去过背景的人物或产品图，或切到整张照片直接用'
    if (item.id === g.bg) return '请选择与背景分离的主体'
    if (peers.some(x => x !== q && x.fg === item.id)) return '同组不能重复动作，请先解除原分配或换图'
  }
  return ''
}

export function setPhotoMode(ctx,q,mode) {
  if (!q || whole(q)===(mode==='photo')) return false
  if (q.locks.photo || q.locks.fg || group(ctx.p,q)?.locks.bg) {
    ctx.toast('照片、人物或背景已锁定，请先在专业微调中解锁')
    return false
  }
  ctx.edit(()=>{q.printMode='';q.mode=mode})
  ctx.toast('已切换第 '+serial(ctx.p.pages.indexOf(q))+' 页用图方式，原图和裁切设置已保留')
  return true
}

async function askBefore(message) {
  const d=document.createElement('dialog')
  d.style.cssText='width:min(440px,92vw);height:auto;padding:22px'
  d.innerHTML='<p></p><div style="display:flex;justify-content:flex-end;gap:8px">'+button('cancel','取消')+button('ok','确认',false,'primary')+'</div>'
  d.querySelector('p').textContent=message
  document.body.append(d)
  return new Promise(resolve=>{
    d.addEventListener('close',()=>{d.remove();resolve(d.returnValue==='ok')},{once:true})
    d.onclick=e=>{if(e.target.dataset.as)d.close(e.target.dataset.as)}
    d.showModal()
  })
}

export function assetsPanel(root,ctx) {
  const {p,db,edit,toast,esc} = ctx
  const e = s => esc(String(s ?? ''))
  const assets = () => p.assets
  const missing = new Set()
  const meta = id => assets().find(a => a.id === id)
  const target = () => p.pages[index]
  let index = p.pages[ctx.i] ? ctx.i : 0
  let active = (whole(target()) ? target().photo : target()?.fg || (target() && group(p,target())?.bg)) || assets()[0]?.id || ''
  let busy = false, restoreId = '', token = 0, timer, text = ''
  root.innerHTML = `<section class="as-panel">
    <style>${css}</style>
    <div class="as-tabs as-row">
      ${button('library','本地摄影素材')}${button('plan','纯净摄影清单')}
      <span class="as-quiet">本地安全运行中 · 可配合网页生图</span>
    </div>
    <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden multiple>
    <div class="as-body"></div>
  </section>`
  const panel = root.querySelector('.as-panel')
  const $ = s => panel.querySelector(s)
  const input = $('input[type=file]')
  const body = $('.as-body')
  const setTab = name => {
    token++
    clearTimeout(timer)
    panel.querySelectorAll('.as-tabs button').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.as === name)))
  }
  const list = () => {
    const ids = new Set(p.pages.flatMap(q => [q.photo,q.fg,group(p,q)?.bg]).filter(Boolean))
    const orphan = [...ids].filter(id => !meta(id)).map(id => ({id,name:'引用缺失 · ' + id.slice(0,9)}))
    return [...assets(), ...orphan]
  }
  function drawLibrary() {
    setTab('library')
    body.innerHTML = `<div class="as-drop as-row as-between">
        <div class="as-grow"><b>导入已授权的本地摄影</b>
          <div class="as-quiet">拖放或批量选择 JPG、PNG、WebP。单张不超过 60 MB、4800 万像素，逐张预览核对。</div></div>
        ${button('upload','选择图片',false,'primary')}
      </div>
      <div role="status" class="as-log as-quiet"></div>
      <div class="as-layout">
        <div class="as-left"><div class="as-row as-between"><b class="as-count"></b><small>点击选图，再指定用途</small></div>
          <div class="as-grid as-scroll"></div>
        </div>
        <div class="as-right"></div>
      </div>`
    drawAssets()
  }
  function drawAssets() {
    const items = list()
    if (!items.some(a => a.id === active)) active = items[0]?.id || ''
    $('.as-count').textContent = '项目素材 · ' + assets().length
    $('.as-grid').innerHTML = items.map(a =>
      `<button type="button" class="as-card" data-select="${e(a.id)}" aria-pressed="${active === a.id}" title="${e(a.name)}">
        <span class="as-photo">${missing.has(a.id) ? '原图缺失' :
          `<img alt="${e(a.name)}" src="${e(path(a.id,true))}" data-asset="${e(a.id)}">`}</span>
        <b>${e(a.name)}</b>
        ${missing.has(a.id) || !a.checked ? '<span class="as-warn">请重新定位</span>' :
          '<small>' + e(a.alpha ? '透明' : '整图') + ' · ' + e(a.w) + ' × ' + e(a.h) + '</small>'}
      </button>`
    ).join('') || '<div class="as-empty">还没有摄影素材。请导入原图，或从参考库逐张核验后转入。</div>'
    drawRight()
  }
  function cell(q,role) {
    const obj = role === 'bg' ? group(p,q) : q
    const id = obj?.[role]
    const locked = obj?.locks?.[role]
    const item = meta(id)
    const need = role !== 'fg' || requiresAlpha(p,q) || q.kind === 3
    const problem = !id ? need ? '待补' + (role === 'photo' ? '照片' : role === 'bg' ? '背景' : roleName(q)) : '' :
      missing.has(id) || !item ? '缺图，请重新定位' : !item.checked ? '待检查' :
      role === 'fg' && requiresAlpha(p,q) && !item.alpha ? '请先去背景' :
      role === 'fg' && byGroup(p,q).some(x => x !== q && x.fg === id) ? '同组重复动作' : ''
    return `<div class="as-cell" data-role="${role}">
      ${id ? `<button type="button" title="${e(item?.name)}" data-select="${e(id)}">${e(item?.name || '定位原图')}</button>` : ''}
      ${problem ? '<span class="as-warn">' + e(problem) + '</span>' : !id ? '<small>可选</small>' : ''}
      ${locked ? '<small>已锁</small>' : id ? button('clear','解除') : ''}
    </div>`
  }
  function drawRight() {
    const item = meta(active), q = target()
    const position = assets().indexOf(item)
    const bindings = active ? used(p,active) : []
    const absent = !item || missing.has(active) || !item.checked
    const selected = item || list().find(a => a.id === active)
    const label = (role,title) => {
      const obj = role === 'bg' ? group(p,q) : q
      const locked = obj?.locks?.[role]
      const same = active && obj?.[role] === active
      return button(role,(locked ? '已锁 · ' : same ? '已用作' : obj?.[role] ? '更换' : '设为') + title, absent || locked || same)
    }
    $('.as-right').innerHTML = `${selected ? `<div class="as-focus">
      <button type="button" data-as="preview" class="as-photo" title="查看原尺寸" ${missing.has(active) ? 'disabled' : ''}>
        ${missing.has(active) ? '请重新定位' : `<img alt="点击看原图" data-asset="${e(active)}" src="${e(path(active))}">`}
      </button>
      <div><b>${e(selected.name)}</b><div class="as-quiet">${e(item?.source)}</div>
        <div class="${absent ? 'as-warn' : 'as-quiet'}">${absent ? '请选取同一原文件重新定位。不同内容请另行导入。' :
          e((item.alpha ? '含透明区域' : '不透明整图') + ' · 已人工核验')}</div>
        <div class="as-quiet">${e(bindings.join('、') || '尚未分配')}</div>
        <div class="as-controls as-row">${button('up','上移',position <= 0)}${button('down','下移',position < 0 || position === assets().length-1)}
          ${button('restore','重新定位')}${button('remove','移出项目',!!bindings.length || !item)}</div>
      </div>
    </div>` : ''}
    ${q ? `<div class="as-assign">
      <div class="as-row">${button('mode-photo','整张照片直接用',false,whole(q)?'primary':'')}${button('mode-layers','共用背景换人物或产品',false,whole(q)?'':'primary')}</div>
      <div class="as-row"><select aria-label="指定页面" class="as-target">
        ${p.pages.map((x,i) => `<option value="${i}" ${i===index ? 'selected' : ''}>${e(pageName(x,i))}</option>`).join('')}
        </select>${whole(q)?label('photo','整张照片'):label('bg','背景')+label('fg',roleName(q))}</div>
      <div class="as-quiet">${whole(q) ? '整张照片只用于第 '+serial(index)+' 页。' :
        '背景用于第 '+byGroup(p,q).map(x=>serial(p.pages.indexOf(x))).join('、')+' 页，人物或产品只用于第 '+serial(index)+' 页。'}三种尺寸分别调整取景，切换方式保留原图。</div>
      ${requiresAlpha(p,q)?'<div class="as-warn">背景请用空景，人物或产品请用已经去过背景的图片。</div>':''}
    </div>
    <div class="as-pages">
      <div class="as-page as-head"><span>用图检查 · 点页切换</span><span>用图方式</span><span>已选图片</span></div>
      ${p.pages.map((x,i)=>`<div class="as-page ${index === i ? 'as-active' : ''}" data-page="${i}">
        <button type="button" class="as-pg" data-as="target">${e(pageName(x,i))}</button>
        ${whole(x)?'<small>整张照片</small>'+cell(x,'photo'):'<div><small>背景</small>'+cell(x,'bg')+'</div><div><small>人物或产品</small>'+cell(x,'fg')+'</div>'}</div>`).join('')}
    </div>` : '<div class="as-empty">请在需求核对中添加页面，再分配摄影素材。</div>'}`
  }

  async function assign(q,role,clear=false) {
    const item = clear ? null : meta(active)
    if (!clear && (!item || missing.has(active))) return toast('请先选取可用素材')
    const error = conflict(p,q,role,item)
    if (error) return toast(error)
    const bg = role === 'bg', obj = bg ? group(p,q) : q
    const peers = byGroup(p,q)
    const scope = bg ? peers.map(x=>serial(p.pages.indexOf(x))).join('、') : serial(p.pages.indexOf(q))
    const note = !clear && bg && (peers.length > 1 || q.role === '系列分页') ? '请确认公共底图为无人空景。' :
      !clear && !bg && q.kind === 3 ? '请确认是需求指定的原照。' : ''
    const msg = (clear ? '解除' : obj[role] ? '更换' : '分配') + '第 ' + scope + ' 页的' + (role === 'photo' ? '照片' : bg ? '背景' : roleName(q))
    if ((note || clear || obj[role]) && !await askBefore(note + '确认' + msg + '？')) return
    edit(() => {q.printMode='';obj[role] = item?.id || ''})
    drawRight()
    toast('已' + msg)
  }

  async function upload(files,restore) {
    if (!files.length || busy) return
    const log = $('.as-log')
    busy = true
    const notes = []
    try {
      for (const [i,file] of files.entries()) {
        if (!panel.isConnected) break
        log.textContent = '检查 ' + (i+1) + ' / ' + files.length + ' · ' + file.name
        try {
          if (!/\.(jpe?g|webp|png)$/i.test(file.name)) throw new Error('请使用 JPG、PNG 或 WebP')
          if (file.size > 60 * 1024 * 1024) throw new Error('单张上限为 60 MB')
          const src = URL.createObjectURL(file)
          let result
          try {result = await review(src,file.name,i,files.length)}
          finally {URL.revokeObjectURL(src)}
          if (result === 'cancel') { notes.push('已停止本批导入'); break }
          if (result !== 'ok') {notes.push(file.name + ' · 已跳过'); continue}
          log.textContent = '正在本机导入 ' + file.name
          const imported = await localPhotography.accept(ctx,{file,name:file.name,source:'本地文件 · ' + file.name},restore)
          active = imported.id
          missing.delete(active)
          notes.push(file.name + ' · ' + imported.status)
          drawAssets()
        } catch (error) {
          notes.push(file.name + ' · ' + error.message)
          toast(error.message)
        }
      }
    } finally {
      busy = false
      log.textContent = notes.join('　')
      $('.as-card[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
    }
  }

  function drawPlan() {
    setTab('plan')
    const directions = [...new Set([p.direction,...Object.keys(db.presets || {})].filter(Boolean))]
    body.innerHTML = `<div class="as-drop as-row as-between">
      <div class="as-grow">无字配图 · 可选外部工具
        <div class="as-quiet">仅在本机生成纯文本，不上传素材。可直接导入已有照片，指定人物只用本人原照。</div>
      </div>${button('library','返回导入摄影')}
    </div>
    <div class="as-layout">
      <div class="as-left as-inputs as-scroll">
        <label>摄影方向 · 不覆盖已调好的画布光影
          <select class="as-direction">${directions.map(v=>`<option>${e(v)}</option>`).join('')}</select>
        </label>
        <label>场景<textarea rows="2" class="as-scene" placeholder="留空时按需求组织场景">${e(p.scene)}</textarea></label>
        <b>逐页动作或产品摆放</b>
        ${p.pages.map((q,i) => /本人|真人|形象照|指定人物/.test(q.instruction) || q.kind === 3 ?
          `<div class="as-quiet">${e(pageName(q,i))} · 仅导入本人照片</div>` :
          `<label>${e(pageName(q,i))}<textarea rows="2" data-pose="${i}" placeholder="留空时根据页面内容组织姿态">${e(q.pose)}</textarea></label>`
        ).join('')}
      </div>
      <div class="as-right">
        <div class="as-row as-between">
          <b>${e(p.ratio)} · ${p.pages.length} 页</b>
          <div class="as-row">${button('save','保存 TXT',true)}${button('copy','复制全部',true,'primary')}</div>
        </div>
        <textarea class="as-brief" readonly aria-label="无字摄影提示词"></textarea>
        <div role="status" class="as-status as-quiet"></div>
      </div>
    </div>`
    refreshPlan()
  }
  function draft() {
    const pages = p.pages.map(q=>({...q}))
    panel.querySelectorAll('[data-pose]').forEach(el=>{pages[+el.dataset.pose].pose = el.value.trim()})
    return {...p,pages,scene:$('.as-scene').value.trim(),direction:$('.as-direction').value}
  }
  function persistPlan() {
    const d = draft()
    if (d.direction === p.direction && d.scene === (p.scene || '') &&
        d.pages.every((q,i)=> (q.pose || '') === (p.pages[i].pose || ''))) return
    edit(() => {
      p.direction = d.direction
      p.scene = d.scene
      d.pages.forEach((q,i)=>{if (q.pose !== undefined) p.pages[i].pose = q.pose})
    })
  }
  function refreshPlan() {
    clearTimeout(timer)
    const version = ++token
    const output = $('.as-brief'), status = $('.as-status')
    const buttons = panel.querySelectorAll('[data-as="copy"],[data-as="save"]')
    buttons.forEach(b=>{b.disabled = true})
    text = ''
    output.value = ''
    status.textContent = '正在根据本次需求组装清单…'
    timer = setTimeout(async () => {
      try {
        const plan = await localPhotography.plan({...ctx,p:draft()})
        if (version !== token) return
        output.value = text = plan.text
        buttons.forEach(b=>{b.disabled = !text})
        status.textContent = plan.status + ' · 清单按页面用图方式、尺寸和参考用途生成。整张图逐页拍摄，共用背景时每组只需一张空景。'
      } catch (error) {
        if (version === token) status.textContent = error.message
      }
    },140)
  }
  function saveText() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}))
    link.download = '无字摄影清单_' + p.ratio.replace(':','x') + '.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),3000)
  }
  input.addEventListener('change',()=>{
    const files = Array.from(input.files)
    input.value = ''
    upload(files,restoreId)
  })
  panel.addEventListener('dragover',event=>{
    event.preventDefault()
    $('.as-drop')?.classList.add('as-over')
  })
  panel.addEventListener('dragleave',()=>$('.as-drop')?.classList.remove('as-over'))
  panel.addEventListener('drop',event=>{
    event.preventDefault()
    $('.as-drop')?.classList.remove('as-over')
    if (!busy && event.dataTransfer.files.length) {
      if ($('.as-inputs')) {persistPlan(); drawLibrary()}
      upload(Array.from(event.dataTransfer.files),'')
    }
  })
  panel.addEventListener('error',event=>{
    const id = event.target.dataset?.asset
    if (id && !missing.has(id) && panel.contains(event.target)) {
      missing.add(id)
      drawAssets()
    }
  },true)
  panel.addEventListener('input',event=>{
    if (event.target.closest('.as-inputs')) refreshPlan()
  })
  panel.addEventListener('change',event=>{
    const el = event.target
    if (el.closest('.as-inputs')) persistPlan()
    if (el.matches('.as-target')) {index = Number(el.value); drawRight()}
  })
  panel.addEventListener('click',async event=>{
    const b = event.target.closest('button')
    if (!b || b.disabled) return
    if (busy) return toast('请等待本次导入完成')
    const {as,select} = b.dataset
    if (select) {
      active = select
      panel.querySelectorAll('.as-card').forEach(card=>card.setAttribute('aria-pressed',String(card.dataset.select === active)))
      drawRight()
      return
    }
    const i = Number(b.closest('[data-page]')?.dataset.page)
    switch (as) {
      case 'library': if ($('.as-inputs')) persistPlan(); drawLibrary(); break
      case 'plan': drawPlan(); break
      case 'upload': case 'restore':
        restoreId = as === 'restore' ? active : ''
        input.multiple = !restoreId
        input.click()
        break
      case 'preview': await review(path(active),meta(active)?.name || '查看原图',0,1,true); break
      case 'target': index = i; drawRight(); break
      case 'mode-photo': case 'mode-layers':
        if (setPhotoMode(ctx,target(),as.slice(5))) drawRight()
        break
      case 'photo': case 'bg': case 'fg': await assign(target(),as); break
      case 'clear': await assign(p.pages[i],b.closest('[data-role]').dataset.role,true); break
      case 'up': case 'down': {
        const from = assets().indexOf(meta(active))
        const to = from + (as === 'up' ? -1 : 1)
        if (from < 0 || !assets()[to]) return
        edit(()=>{const [item] = assets().splice(from,1); assets().splice(to,0,item)})
        drawAssets()
        $('.as-card[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
        break
      }
      case 'remove':
        if (used(p,active).length) return toast('请先解除页面分配')
        if (meta(active) && await askBefore('从当前项目移出此素材？原件与历史版本保留。')) {
          edit(()=>{p.assets = assets().filter(a=>a.id !== active)})
          drawAssets()
        }
        break
      case 'copy':
        if (!text) return
        try {await navigator.clipboard.writeText(text); toast('摄影清单已复制')}
        catch {const el = $('.as-brief'); el.focus(); el.select(); toast('已选中全文，请按 Ctrl+C 复制')}
        break
      case 'save': if (text) saveText(); break
    }
  })
  drawLibrary()
}
