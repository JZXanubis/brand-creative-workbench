import {brandPanel} from './ideas.js'

// 参考与历史表现使用独立的选择范围。摄影用图必须经过上层的素材确认。
const purposes = ['光影', '字体', '构图', '人物']
const isExcluded = value => ['排除', 'exclude', 'excluded'].includes(value)
const pageSize = 12
const css = `
.lib-browser{--lib-ink:#173f36;--lib-text:#52625d;--lib-soft:#f5f4ee;--lib-rule:#e1e2db;--lib-bronze:#886444;container-type:inline-size;min-width:0;color:var(--lib-ink);font:13px/1.55 "Microsoft YaHei UI",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.lib-browser *{box-sizing:border-box}
.lib-browser [hidden]{display:none!important}
.lib-browser :is(button,select,input){font:inherit;color:inherit;min-height:34px;min-width:0;line-height:1.35;padding:6px 10px;border:1px solid var(--lib-rule);border-radius:6px;background:#fff;max-width:100%}
.lib-browser button{cursor:pointer;white-space:normal;flex-shrink:0;width:auto}
.lib-browser button.primary{background:var(--lib-ink);color:white;border-color:var(--lib-ink)}
.lib-browser button:disabled{opacity:.5;cursor:default}
.lib-browser button:not(:disabled):hover,.lib-browser select:hover{border-color:#86998f;background:#eff3ee;color:var(--lib-ink)}
.lib-browser :focus-visible{outline:2px solid var(--lib-bronze);outline-offset:2px}
.lib-browser :is(summary,.lib-quiet){font-size:12px;color:var(--lib-text)}
.lib-browser summary{cursor:pointer}
.lib-browser .lib-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.lib-browser .lib-between{justify-content:space-between}
.lib-browser .lib-tabs{gap:20px;border-bottom:1px solid var(--lib-rule);margin-bottom:13px}
.lib-browser .lib-tabs button{font-size:14px;background:none;border:0;border-bottom:2px solid transparent;border-radius:0;color:var(--lib-text);padding:5px 0 12px}
.lib-browser .lib-tabs button[aria-pressed=true]{color:var(--lib-ink);border-color:var(--lib-ink);font-weight:700}
.lib-browser .lib-tabs span{font-size:12px;color:var(--lib-bronze);margin-left:4px}
.lib-browser .lib-tabs button:last-child{margin-left:auto;font-size:12px}
.lib-browser .lib-details{background:var(--lib-soft);padding:14px;margin:8px 0 14px;border-radius:8px}
.lib-browser .lib-counts{display:flex;gap:8px 20px;flex-wrap:wrap;color:var(--lib-text);font-size:12px;margin:0}
.lib-browser .lib-counts div{display:flex;gap:8px;align-items:baseline}
.lib-browser .lib-counts dd{margin:0;font-weight:600;color:var(--lib-ink)}
.lib-browser .lib-filters{display:grid;gap:8px;grid-template-columns:repeat(5,minmax(0,1fr));align-items:end;margin-bottom:12px}
.lib-browser .lib-filters label{display:block;font-size:12px;color:var(--lib-text);margin:0}
.lib-browser .lib-filters :is(select,input){display:block;width:100%;color:var(--lib-ink);margin:3px 0 0;font-size:13px}
.lib-browser .lib-twice{grid-column:span 2}
.lib-browser .lib-link{background:none;padding:3px 0;border:0;min-height:0;color:var(--lib-bronze)}
.lib-browser .lib-findings{background:#f1f5f0;padding:14px 16px;border-radius:8px;margin-bottom:12px}
.lib-browser .lib-findings .lib-counts{gap:6px 24px}
.lib-browser .lib-findings .lib-counts dd{font-size:15px}
.lib-browser .lib-findings details{margin-top:5px;color:var(--lib-text);font-size:12px}
.lib-browser .lib-findings details[open] summary{margin-bottom:8px}
.lib-browser .lib-hint{font-size:12px;color:var(--lib-bronze)}
.lib-browser .lib-chosen{color:var(--lib-ink);font-weight:bold}
.lib-browser .lib-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:18px 14px;margin:12px 0}
@container(min-width:1000px){.lib-browser .lib-grid:not(.lib-notes):has(.lib-card:nth-child(11)){grid-template-columns:repeat(6,minmax(0,1fr))}}
.lib-browser .lib-grid.lib-notes{grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.lib-browser .lib-card{min-width:0;display:flex;flex-direction:column;gap:7px}
.lib-browser .lib-notes .lib-card{gap:5px;border-top:1px solid var(--lib-rule);padding-top:12px}
.lib-browser .lib-title{font-size:14px;font-weight:600;line-height:1.5}
.lib-browser .lib-card .lib-label{flex-grow:1}
.lib-browser .lib-action{flex-wrap:nowrap;gap:5px}
.lib-browser .lib-action :is(select,button){font-size:12px;padding:5px 7px}
.lib-browser .lib-action select{width:auto;flex:1}
.lib-browser .lib-action select.lib-chosen{background:#e9f0ea}
.lib-browser .lib-shot{display:block;position:relative;border:0;padding:0;background:var(--lib-soft);border-radius:5px;overflow:hidden;width:100%;aspect-ratio:4/5}
.lib-browser .lib-shot img{width:100%;height:100%;object-fit:contain;display:block;transition:transform .2s}
.lib-browser .lib-shot:hover img{transform:scale(1.035)}
.lib-browser .lib-shot span{position:absolute;left:6px;bottom:6px;max-width:calc(100% - 12px);padding:2px 6px;background:#143c32ed;color:white;border-radius:4px;font-size:11px}
.lib-browser .lib-out img{opacity:.45}
.lib-browser .lib-out span{background:#564936e8}
.lib-browser .lib-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
.lib-browser .lib-strip .lib-shot:only-child{grid-column:1/-1;aspect-ratio:2.5}
.lib-browser .lib-strip .lib-shot:first-child:nth-last-child(2){grid-column:1/3;aspect-ratio:1.6}
.lib-browser .lib-pager{justify-content:center;padding:10px 0}
.lib-browser .lib-empty{grid-column:1/-1;text-align:center;padding:36px 12px;background:var(--lib-soft);font-size:13px;color:var(--lib-text)}
.lib-browser .lib-view{margin:auto;width:min(1080px,94vw);height:min(880px,92vh);max-width:96vw;max-height:96vh;background:#fffefa;border:0;border-radius:12px;padding:15px;color:var(--lib-ink)}
.lib-browser .lib-view[open]{display:grid;grid-template-rows:auto minmax(140px,1fr) auto;gap:12px}
.lib-browser .lib-view::backdrop{background:#0c251fd9}
.lib-browser .lib-large{background:#eaece5;display:grid;overflow:auto;border-radius:6px;min-height:0;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.lib-browser .lib-large img{align-self:center;justify-self:center;object-fit:contain;width:100%;height:100%;max-height:none;cursor:zoom-in}
.lib-browser .lib-zoom img{width:auto;height:auto;max-width:none;cursor:zoom-out;justify-self:safe center;align-self:safe center}
.lib-browser .lib-view .lib-action{min-width:168px}
.lib-browser .lib-view .lib-info{flex:1;min-width:min(260px,100%)}
@container(max-width:920px){
.lib-browser .lib-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
.lib-browser .lib-grid.lib-notes{grid-template-columns:repeat(2,minmax(0,1fr))}
.lib-browser .lib-filters{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@container(max-width:720px){
.lib-browser .lib-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.lib-browser .lib-tabs{gap:12px}
}
@container(max-width:540px){
.lib-browser .lib-grid,.lib-browser .lib-filters{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 8px}
.lib-browser .lib-grid.lib-notes{grid-template-columns:minmax(0,1fr)}
.lib-browser .lib-tabs{gap:2px 12px}
.lib-browser .lib-tabs button{font-size:13px;padding-bottom:6px}
.lib-browser .lib-action :is(select,button){padding:4px}
.lib-browser .lib-view{padding:10px}
.lib-browser .lib-view button{font-size:12px;padding:5px}
}
`

export function libraryPanel(root, ctx) {
  const {p,db,api,edit,toast,esc,confirmAsset} = ctx
  if (p.brand?.id !== 'bcw' || !db?.notes?.length) return brandPanel(root,ctx)
  const e = value => esc(String(value ?? ''))
  const notes = db.notes || []
  const photos = new Map()
  const source = n => n.account + ' · #' + n.seq + ' · ' + n.kind
  for (const n of notes) {
    n.images.forEach((id, i) => {
      const title = n.title || '未填写标题'
      photos.set(id, {
        id, name: source(n) + ' · ' + title + ' · 图 ' + (i + 1), title, note:n,
        source: source(n) + ' · ' + n.date + ' · 图 ' + (i + 1) + '/' + n.images.length
      })
    })
  }

  const stats = obj => '<dl class="lib-counts">' + Object.entries(obj).map(([k,v]) =>
    `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('') + '</dl>'
  const options = values => values.map(v => `<option value="${e(v)}">${e(v)}</option>`).join('')
  const distinct = key => [...new Set(notes.map(n => n[key]))]
  const select = (key,label,items) => `<label>${label}<select name="${key}">
      <option value="">全部${label}</option>${options(items)}</select></label>`
  const btn = (action, text, cls = '') =>
    `<button type="button" class="${cls}" data-lib-act="${action}">${text}</button>`
  const field = (key,label,type) =>
    `<label>${label}<input name="${key}" type="${type}" ${type === 'number' ? 'min="0" step="1" placeholder="不限"' : ''}></label>`
  root.innerHTML = `<section class="lib-browser">
    <style>${css}</style>
    <nav class="lib-row lib-tabs" aria-label="参考来源"></nav>
    <div hidden class="lib-details">${stats(db.stats || {})}
      <p class="lib-quiet">图文和视频封面分开统计。远程链接不计入本地库存，缺图请在本地补齐并重启。仅显示本地图库提供的主题信息。</p>
    </div>
    <form class="lib-filters" hidden>
      <label class="lib-twice">关键词或笔记序号<input type="search" name="q" autocomplete="off" placeholder="搜索标题、主题、#序号"></label>
      ${select('account','账号',distinct('account'))}
      ${select('kind','类型',distinct('kind'))}
      ${select('topic','主题',distinct('topic'))}
      ${field('start','发布自','date')}${field('end','发布至','date')}
      ${field('min','最低互动','number')}${field('max','最高互动','number')}
    </form>
    <div class="lib-tools lib-row lib-between" hidden>
      <div class="lib-row"><select aria-label="笔记排序" class="lib-order">${options(['最新发布','最早发布','互动从高到低','收藏数从高到低','笔记序号'])}</select>
      ${btn('reset','清空筛选')}${btn('back','返回上次筛选')}</div>
      <span class="lib-quiet lib-result"></span>
    </div>
    <div class="lib-analysis" aria-live="polite"></div>
    <div class="lib-caption lib-row lib-between"></div>
    <div class="lib-grid"></div>
    <div class="lib-pager lib-row"></div>
    <dialog class="lib-view" aria-label="参考原图"></dialog>
  </section>`
  const panel = root.querySelector('.lib-browser')
  const $ = s => panel.querySelector(s)
  const filters = $('.lib-filters'), order = $('.lib-order'), grid = $('.lib-grid')
  const viewer = $('.lib-view'), report = $('.lib-analysis')
  const refs = id => p.refs?.[id] || ''
  const referenced = excluded => Object.keys(p.refs || {}).filter(id => refs(id) && isExcluded(refs(id)) === excluded)
  let tab = 'archive', page = 0, matched = [], gallery = [], album = [], position = 0
  let previous, timer, sequence = 0, zoomed = false

  function navigation() {
    const tabs = [
      ['archive','历史笔记',notes.length],
      ['saved','已收藏',referenced(false).length], ['out','已排除',referenced(true).length]
    ]
    $('.lib-tabs').innerHTML = tabs.map(([k,label,count]) =>
      `<button type="button" data-lib-tab="${k}" aria-pressed="${k === tab}">${label}<span>${count}</span></button>`
    ).join('') + btn('brand','品牌参考库 · '+(p.brand?.refs?.length||0)) + btn('ideas','外部灵感板')
      + btn('inventory', $('.lib-details').hidden ? '查看数据口径 ＋' : '收起数据口径 −')
  }
  function action(id) {
    const value = refs(id), out = isExcluded(value)
    return `<div class="lib-row lib-action" data-lib-id="${e(id)}">
      <select aria-label="收藏用途" data-lib-use="${e(id)}" class="${value && !out ? 'lib-chosen' : ''}">
        <option value="">${out ? '已排除' : value ? '取消收藏' : '收藏用途'}</option>
        ${purposes.map(v => `<option ${v === value ? 'selected' : ''}>${v}</option>`).join('')}
      </select>${btn('exclude',out ? '恢复' : '排除')}</div>`
  }
  function shot(id, badge = '') {
    const item = photos.get(id), value = refs(id)
    if (!item) return '<div class="lib-empty">源图缺失</div>'
    const tag = [value, badge].filter(Boolean).join(' · ')
    return `<button type="button" class="lib-shot ${isExcluded(value) ? 'lib-out' : ''}" data-lib-show="${e(id)}"
        title="${e(item.name)}" aria-label="查看原图 · ${e(item.name)}">
      <img src="/thumb/${e(encodeURIComponent(id))}" alt="${e(item.title)}" loading="lazy">
      ${tag ? '<span>' + e(tag) + '</span>' : ''}
    </button>`
  }
  function photoCard(id) {
    const item = photos.get(id)
    return `<div class="lib-card">${shot(id)}
      <div class="lib-label"><div class="lib-title">${e(item?.title || id)}</div>
        <div class="lib-quiet">${e(item?.source || '请恢复原始素材')}</div></div>
      ${item ? action(id) : `<div data-lib-id="${e(id)}">${btn('remove','移除失效记录')}</div>`}
    </div>`
  }
  function noteCard(n) {
    const count = n.images.length
    const missing = [n.missing && '缺图 ' + n.missing, n.unmapped && '未映射 ' + n.unmapped].filter(Boolean)
    return `<div class="lib-card" data-lib-key="${e(n.key)}">
      <div class="lib-row lib-between lib-quiet"><span>${e(source(n))}</span><span>${e(n.date)}</span></div>
      <div class="lib-title lib-label">${e(n.title || '未填写标题')}</div>
      <div class="lib-strip">${n.images.slice(0,3).map((id,i) =>
        shot(id, i === 2 && count > 3 ? '+' + (count-3) : '')).join('') || '<div class="lib-empty">暂无本地图</div>'}</div>
      <div class="lib-row lib-between"><span class="lib-quiet">${e(n.topic)} · ${count} 张本地图</span>
        ${btn('compare','同类比较','lib-link')}</div>
      ${missing.length ? '<div class="lib-hint">' + e(missing.join(' · ')) + '，远程 ' + e(n.remote) + ' 条</div>' : ''}
      <div class="lib-quiet"><b class="lib-chosen">互动 ${e(n.total)}</b>　赞 ${e(n.likes)}　藏 ${e(n.saves)}　评 ${e(n.comments)}　转 ${e(n.shares)}</div>
    </div>`
  }

  function draw() {
    const history = tab === 'archive'
    navigation()
    filters.hidden = $('.lib-tools').hidden = report.hidden = !history
    $('[data-lib-act="back"]').hidden = !previous
    const list = history ? matched : referenced(tab === 'out')
    gallery = history ? [] : list.filter(id => photos.has(id))
    const count = matched.reduce((sum,n) => sum + n.images.length, 0)
    $('.lib-result').textContent = matched.length + ' 篇笔记 · ' + count + ' 张本地图'
    $('.lib-caption').innerHTML = history
      ? '<span class="lib-quiet">点击图片查看整篇相册、收藏或排除。同类比较按同账号、同主题、同类型、同季度筛选。</span>'
      : `<span class="lib-quiet">${tab === 'out' ? '排除的图片不进入提示词。恢复后可重新收藏。' :
        '选择用途即可收藏。点击查看原图，核验后可单独转入摄影素材。'}</span>` +
        (tab === 'saved' ? `<select class="lib-purpose" aria-label="按收藏用途筛选"><option value="">全部用途</option>${options(purposes)}</select>` : '')
    grid.classList.toggle('lib-notes',history)
    drawPage(list)
  }
  function drawPage(list) {
    const pages = Math.ceil(list.length / pageSize)
    page = Math.max(0, Math.min(pages - 1, page))
    const current = list.slice(page * pageSize,(page + 1) * pageSize)
    grid.innerHTML = current.map(tab === 'archive' ? noteCard : photoCard).join('') ||
      `<div class="lib-empty">${e(tab === 'archive' ? db.stats?.素材库 || '没有匹配的笔记，请调整筛选。' :
        tab === 'out' ? '当前没有排除的参考。' : '还没有对应收藏。可在历史原图中选择用途。')}</div>`
    $('.lib-pager').innerHTML = pages > 1 ?
      `${page ? btn('prev','上一页') : ''}<span>${page+1} / ${pages}</span>${page+1 < pages ? btn('next','下一页') : ''}` : ''
  }
  function filterNotes() {
    const fields = Object.fromEntries(new FormData(filters))
    const {account,topic,kind,start,end,min,max} = fields
    const words = fields.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const invalid = (start && end && start > end) || (min && max && +min > +max) || !filters.checkValidity()
    matched = invalid ? [] : notes.filter(n => {
      if (account && account !== n.account || topic && topic !== n.topic || kind && kind !== n.kind) return false
      if (start && start > n.date || end && end < n.date || min && n.total < +min || max && n.total > +max) return false
      const text = [n.title,n.topic,n.account,n.kind].join(' ').toLowerCase()
      return words.every(w => /^#\d+$/.test(w) ? +w.slice(1) === n.seq : String(n.seq) === w || text.includes(w))
    })
    const sorters = [(a,b) => b.date.localeCompare(a.date), (a,b) => a.date.localeCompare(b.date),
      (a,b) => b.total-a.total, (a,b) => b.saves-a.saves, (a,b) => a.seq-b.seq]
    matched.sort(sorters[order.selectedIndex])
    page = 0
    draw()
    clearTimeout(timer)
    const token = ++sequence
    if (!matched.length) {
      report.textContent = invalid ? '请检查日期范围和互动上下限，互动数应为非负整数。' : ''
      return
    }
    report.textContent = '正在汇总当前筛选结果…'
    timer = setTimeout(async () => {
      try {
        const result = await api('analysis',{keys:matched.map(n => n.key)})
        if (sequence !== token || tab !== 'archive') return
        if (result.笔记 !== matched.length) throw new Error('样本已变化')
        const keys = ['笔记','总互动','每篇互动中位数','赞 / 藏 / 页面评 / 转','发布时间','每篇互动范围']
        const metrics = Object.fromEntries(keys.filter(k => result[k] != null).map(k => [k,result[k]]))
        report.innerHTML = `<div class="lib-findings">${stats(metrics)}
          <div class="lib-hint">${e(result.样本提示)} ${e(result.统计口径)}</div></div>`
      } catch {
        if (sequence === token) report.innerHTML = '汇总失败，请检查本地服务或重新打开参考库。 ' + btn('retry','重试')
      }
    }, 160)
  }
  function compare(note) {
    if (!note || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(note.date)) return toast('缺少可用于比较的发布日期。')
    previous = Object.fromEntries(new FormData(filters))
    filters.reset()
    const [year,month] = note.date.split('-').map(Number)
    const start = Math.floor((month - 1) / 3) * 3
    const date = (m,d) => new Date(Date.UTC(year,m,d)).toISOString().slice(0,10)
    const same = { account:note.account, kind:note.kind, topic:note.topic, start:date(start,1), end:date(start+3,0) }
    for (const [key,value] of Object.entries(same)) filters.elements.namedItem(key).value = value
    filterNotes()
    filters.scrollIntoView({block:'nearest'})
  }

  function view() {
    zoomed = false
    const id = album[position], item = photos.get(id), note = item.note
    viewer.innerHTML = `
      <div class="lib-row lib-between">
        <div class="lib-row">
          ${album.length > 1 ? btn('prior','上一张') + '<span>' + (position+1) + ' / ' + album.length + '</span>' + btn('following','下一张') : ''}
          ${btn('zoom','原尺寸')}
        </div>
        ${btn('close','关闭原图')}
      </div>
      <div class="lib-large"><img src="/img/${e(encodeURIComponent(id))}" alt="${e(item.title)}"></div>
      <div class="lib-row lib-between">
        <div class="lib-info"><div class="lib-title">${e(item.title)}</div>
          <div class="lib-quiet">${e(item.source)}</div>
          ${note ? '<div class="lib-quiet">' + e(note.topic) + ' · 互动 ' + e(note.total) + '</div>' : ''}
        </div>
        ${action(id)}
        <button data-lib-act="import" type="button" class="primary" disabled>转入摄影素材</button>
      </div>`
    const image = viewer.querySelector('img')
    image.onload = () => {
      const button = viewer.querySelector('[data-lib-act="import"]')
      if (!button || !viewer.contains(image)) return
      button.disabled = isExcluded(refs(id))
      viewer.querySelector('.lib-info').insertAdjacentHTML('beforeend',
        `<div class="lib-quiet">${image.naturalWidth} × ${image.naturalHeight} px</div>`)
    }
    if (!viewer.open) viewer.showModal()
    else viewer.querySelector('[data-lib-act="close"]').focus({preventScroll:true})
  }
  function mark(id, value) {
    if (!id || refs(id) === value) return
    const purpose = $('.lib-purpose')?.value
    edit(() => {
      p.refs ||= {}
      if (value) p.refs[id] = value
      else delete p.refs[id]
    })
    draw()
    if (purpose) {
      $('.lib-purpose').value = purpose
      gallery = referenced(false).filter(k => refs(k) === purpose && photos.has(k))
      drawPage(gallery)
    }
    if (viewer.open) {
      const row = viewer.querySelector('.lib-action')
      row.outerHTML = action(id)
      viewer.querySelector('[data-lib-act="import"]').disabled = isExcluded(value) || !viewer.querySelector('img')?.naturalWidth
    }
    toast(!value ? '已移除标记' : isExcluded(value) ? '已排除这张参考' : '已收藏为' + value + '参考')
  }
  function move(delta) {
    position = (position + delta + album.length) % album.length
    view()
  }
  function zoom() {
    if (!viewer.querySelector('img')?.naturalWidth) return
    zoomed = !zoomed
    viewer.querySelector('.lib-large').classList.toggle('lib-zoom',zoomed)
    viewer.querySelector('[data-lib-act="zoom"]').textContent = zoomed ? '适应窗口' : '原尺寸'
  }
  panel.addEventListener('error',event => {
    if (event.target.tagName !== 'IMG') return
    if (viewer.contains(event.target)) {
      viewer.querySelector('.lib-large').innerHTML = '<div class="lib-empty">原图暂不可用，请恢复素材后重启工作台。</div>'
    } else {
      event.target.replaceWith(document.createTextNode('缺少缩略图'))
    }
  },true)
  viewer.addEventListener('keydown',event => {
    if (event.target.tagName !== 'SELECT' && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.preventDefault()
      move(event.key === 'ArrowLeft' ? -1 : 1)
    }
  })
  filters.addEventListener('submit',event => {event.preventDefault(); filterNotes()})
  filters.addEventListener('input',filterNotes)
  order.addEventListener('change',filterNotes)
  panel.addEventListener('change', event => {
    const el = event.target
    if (el.dataset.libUse) mark(el.dataset.libUse, el.value)
    if (el.classList.contains('lib-purpose')) {
      gallery = referenced(false).filter(id => (!el.value || refs(id) === el.value) && photos.has(id))
      page = 0
      drawPage(gallery)
    }
  })
  panel.addEventListener('click',async event => {
    if (event.target.closest('.lib-large')) return zoom()
    const button = event.target.closest('button')
    if (!button || button.disabled) return
    const {libTab,libShow,libAct} = button.dataset
    if (libTab) {
      tab = libTab
      page = 0
      return tab === 'archive' ? filterNotes() : draw()
    }
    if (libShow) {
      album = photos.get(libShow).note && tab === 'archive' ?
        photos.get(libShow).note.images : [...gallery]
      position = album.indexOf(libShow)
      if (position !== -1) view()
      return
    }
    const id = button.closest('[data-lib-id]')?.dataset.libId
    switch (libAct) {
      case 'brand': return brandPanel(root,ctx)
      case 'ideas': return ctx.ideas()
      case 'inventory':
        $('.lib-details').hidden = !$('.lib-details').hidden
        navigation()
        break
      case 'exclude': mark(id,isExcluded(refs(id)) ? '' : '排除'); break
      case 'remove': mark(id,''); break
      case 'next': case 'prev':
        page += libAct === 'next' ? 1 : -1
        drawPage(tab === 'archive' ? matched : gallery)
        grid.scrollIntoView({block:'start'})
        break
      case 'compare': compare(notes.find(n => n.key === button.closest('[data-lib-key]').dataset.libKey)); break
      case 'retry': filterNotes(); break
      case 'reset': case 'back':
        filters.reset()
        if (libAct === 'back' && previous) {
          for (const [key,value] of Object.entries(previous)) filters.elements.namedItem(key).value = value
        }
        previous = null
        filterNotes()
        break
      case 'prior': move(-1); break
      case 'following': move(1); break
      case 'close': viewer.close(); break
      case 'zoom': zoom(); break
      case 'import': {
        const photo = photos.get(album[position])
        if (isExcluded(refs(photo.id))) return
        viewer.close()
        try {await confirmAsset(photo.id,photo.name)}
        catch {toast('转入失败，请核对素材和本地服务')}
      }
    }
  })
  filterNotes()
}
