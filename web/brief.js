// 核对只改副本，页面 uid、裁切和布局等随原对象保留。
const pending = /^(待定|待补充?|待(业务)?确认|未确认|未定|未知|暂无|[—\-?？]+)$/
const css = `
.br-panel{--pine:#154b3d;--line:#e2e4dc;--mist:#f7f8f4;color:#203e35;font:13px/1.55 "Microsoft YaHei",sans-serif;min-width:0;container-type:inline-size}
.br-panel *{box-sizing:border-box;min-width:0}
.br-panel .br-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.br-panel .br-fill{flex:1 1 95px}
.br-panel .br-between{justify-content:space-between}
.br-panel button{font-size:12px;min-height:30px;height:auto;padding:5px 10px;line-height:1.45;white-space:normal}
.br-panel button.primary{background:var(--pine);border-color:var(--pine);color:white}
.br-panel button:enabled:hover{border-color:#7a9c89;background:#edf3ee;color:var(--pine)}
.br-panel button:disabled{opacity:.42;cursor:default}
.br-panel button.br-text{border:0;background:none;color:var(--pine);padding:4px;min-height:24px;text-decoration:underline;text-underline-offset:3px}
.br-panel button.br-danger{color:#94432b}
.br-panel :is(input:not([type=checkbox]),textarea,select){height:auto;min-height:34px;background:white;border:1px solid #d7dcd4;padding:7px 9px;color:#1c392f;font:inherit;line-height:1.5;border-radius:5px;display:block;width:100%;margin:0}
.br-panel :is(input,textarea,select,button):focus-visible{outline:2px solid #8db0a0;outline-offset:1px}
.br-panel input[type=checkbox]{width:14px;height:14px;flex:none;margin:0;accent-color:var(--pine)}
.br-panel textarea{resize:vertical;white-space:pre-wrap}
.br-panel small,.br-panel .br-muted{color:#68766d;font-size:12px}
.br-panel .br-note{color:#82571f;font-size:12px}
.br-panel .br-shell{display:grid;grid-template-columns:minmax(245px,32%) minmax(0,1fr);gap:18px;margin-top:12px}
.br-panel .br-side,.br-panel .br-edit{display:flex;flex-direction:column;gap:8px;height:clamp(315px,55vh,610px)}
.br-panel .br-side textarea{flex:1;resize:none;background:#f9f8f3;font-size:13px;line-height:1.8;border:0;padding:13px}
.br-panel .br-tabs{display:flex;align-items:center;gap:15px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.br-panel .br-tabs button{border:0;background:none;color:#64746a;border-radius:0;font-size:13px;padding:5px 0 8px;border-bottom:2px solid transparent}
.br-panel .br-tabs button[aria-pressed=true]{color:var(--pine);border-bottom-color:var(--pine);font-weight:bold}
.br-panel .br-scroll{overflow:auto;padding:2px 8px 6px 2px;scrollbar-gutter:stable;overscroll-behavior:contain}
.br-panel .br-block{padding:12px 0;border-top:1px solid var(--line)}
.br-panel .br-block:first-child{border:0;padding-top:2px}
.br-panel .br-grid{display:grid;grid-template-columns:minmax(120px,1.6fr) 1fr 1fr;gap:8px}
.br-panel .br-duo{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.br-panel .br-caption{display:block;color:#556a5e;margin:0 0 4px;font-size:12px}
.br-panel .br-label{flex:0 1 118px}
.br-panel .br-row .br-check{display:inline-flex;align-items:center;gap:5px;overflow-wrap:anywhere;cursor:pointer;font-size:12px}
.br-panel .br-source,.br-panel .br-proof,.br-panel .br-old,.br-panel .br-new{white-space:pre-wrap;overflow-wrap:anywhere}
.br-panel .br-source{font-size:12px;color:#766b59;border-left:2px solid #ccb48d;margin:8px 0;padding-left:9px}
.br-panel .br-proof{background:var(--mist);padding:8px 10px;border-radius:4px;color:#17392e;margin:6px 0}
.br-panel .br-meta{font-size:11px;letter-spacing:.03em;color:#7b6b54;font-weight:bold;margin-right:8px}
.br-panel .br-pages button[aria-pressed=true]{color:white;background:var(--pine);border-color:var(--pine)}
.br-panel .br-gap{margin-top:10px}
.br-panel .br-warn{background:#fcf5e8;padding:9px 12px;color:#795025;border-radius:5px;overflow-wrap:anywhere;font-size:12px}
.br-panel .br-old,.br-panel .br-new{padding:7px 9px;border-radius:4px;max-height:145px;overflow:auto;line-height:1.6}
.br-panel .br-old{background:#f9f3eb;color:#815a39}
.br-panel .br-new{background:#ecf4ef}
.br-panel .br-foot{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}
.br-panel .br-foot .br-fill{flex-basis:230px}
.br-panel .br-foot button.primary{padding:8px 17px}
.br-panel .br-blank{padding:32px 14px;text-align:center;color:#69786e}
@container (max-width:760px){
  .br-panel .br-shell{grid-template-columns:1fr;gap:13px}
  .br-panel .br-side,.br-panel .br-edit{height:auto}
  .br-panel .br-side textarea{flex:auto;height:145px;resize:vertical}
  .br-panel .br-scroll{overflow:visible;padding-right:0}
  .br-panel .br-foot{position:sticky;bottom:0;z-index:2;background:white;padding-bottom:7px}
}
@container (max-width:460px){
  .br-panel .br-grid,.br-panel .br-duo{grid-template-columns:1fr}
  .br-panel .br-tabs{gap:9px}
  .br-panel .br-label{flex-basis:100%}
}
`

function snapshot(p) {
  const d = structuredClone(p)
  d.raw ??= ''
  d.name ??= ''
  d.expected ??= 0
  d.ratio ||= '4:3'
  d.pages ??= []
  d.fields ??= []
  d.gaps ??= {}
  return d
}

const printed = f => (f.show && f.label ? f.label + '：' : '') + f.value
const number = i => String(i + 1).padStart(2, '0')
const pageName = (q, i) => number(i) + ' ' + (q.name || q.role)
const pageText = q => [q.title, q.body].filter(Boolean).join('\n')
const scope = (d, i) => d.pages.flatMap((q, j) => q.fields.includes(i) ? [number(j)] : []).join('、')

function issues(d) {
  const errors = [], notices = new Set()
  if (!d.pages.length) errors.push('请先识别需求或添加页面。')
  if (d.expected && d.expected !== d.pages.length)
    notices.add(`数量不符，需求 ${d.expected} 页，当前为 ${d.pages.length} 页。`)
  const fields = new Map()
  d.fields.forEach((f, i) => {
    if (!scope(d, i)) notices.add('未分配字段将不上图。')
    else if (!f.value.trim() || pending.test(f.value.trim()))
      errors.push('字段 ' + number(i) + ' 尚无确认值，请填写或取消分配。')
    else if (f.show && !f.label.trim()) errors.push('字段 ' + number(i) + ' 请补充名称或取消印标签。')
    if (!f.label.trim()) notices.add('存在无标签字段，请确认只需显示字段值。')
    if (fields.has(f.label) && fields.get(f.label) !== f.value)
      notices.add('「' + f.label + '」有多个值，请核对各自的页面范围。')
    fields.set(f.label, f.value)
  })
  d.pages.forEach((q, i) => {
    if (!q.role.trim() || !q.group.trim()) errors.push('第 ' + number(i) + ' 页请补充角色和系列名。')
    if (q.group.trim() !== q.group || q.role.trim() !== q.role)
      errors.push('第 ' + number(i) + ' 页请去掉系列名和角色两端的空格。')
    if (!(pageText(q).trim() || q.fields.length)) notices.add('第 ' + number(i) + ' 页没有上图文字。')
    if (q.role === '系列分页' && (!q.title.trim() || !q.body.trim()))
      notices.add('第 ' + number(i) + ' 页缺少标题或说明。')
  })
  return {errors, notices: [...notices]}
}

// 引用追踪原行，页面排序后仍能逐项核对。跟踪信息不写入项目。
function compare(base, draft, original) {
  const out = []
  function change(label, before, after) {
    if (before !== after) out.push([label, before, after])
  }
  change('项目名称', base.name, draft.name)
  change('画幅', base.ratio, draft.ratio)
  change('需求数量', base.expected || '', draft.expected || '')
  change('需求原文', base.raw, draft.raw)
  for (const kind of ['fields', 'pages']) {
    const rows = draft[kind], old = base[kind]
    const isPage = kind === 'pages'
    const describe = row => isPage ? [row.name, pageText(row), row.instruction].filter(Boolean).join('\n') : printed(row)
    const survivors = new Set(rows.map(row => original.get(row)))
    old.forEach((row, i) => {
      if (!survivors.has(i)) out.push(['移除' + (isPage ? '页面 ' : '字段 ') + number(i), describe(row), ''])
    })
    rows.forEach((row, i) => {
      const j = original.get(row)
      const before = old[j]
      const name = isPage ? pageName(row, i) : '字段 ' + number(i)
      if (!before) return out.push(['新增 · ' + name, '', describe(row)])
      change(name + ' · 顺序', number(j), number(i))
      if (isPage) {
        for (const [key, title] of Object.entries({name:'页名',role:'角色',group:'系列名',title:'标题',body:'正文',instruction:'配图指令',pose:'姿态'}))
          change(name + ' · ' + title, before[key] || '', row[key] || '')
      } else {
        change(name + ' · 名称', before.label, row.label)
        change(name + ' · 上图文字', printed(before), printed(row))
        change(name + ' · 适用页面', scope(base, j), scope(draft, i))
      }
    })
  }
  return out
}

export function briefPanel(root, {p, api, toast, esc, acceptBrief}) {
  const roles = ['封面主图','系列分页','人物或产品介绍','自由单页']
  const e = s => esc(String(s ?? '')).replaceAll('"','&quot;').replaceAll("'","&#39;")
  const btn = (a, text, i = '', cls = '', attrs = '') =>
    `<button type="button" data-a="${a}" data-i="${i}" class="${cls}" ${attrs}>${e(text)}</button>`
  const pick = (a, text, i, on) => btn(a, text, i, '', `aria-pressed="${on}"`)
  const input = (key, value, label, attrs = '') =>
    `<input aria-label="${e(label)}" data-k="${key}" value="${e(value)}" ${attrs}>`
  const area = (key, value, label, n) =>
    `<textarea aria-label="${label}" rows="${n}" data-k="${key}">${e(value)}</textarea>`
  const label = (title, widget) => `<label><span class="br-caption">${title}</span>${widget}</label>`
  const check = (key, value, text, title = text) =>
    `<label class="br-check" title="${e(title)}"><input type="checkbox" data-k="${key}" ${value ? 'checked' : ''}>${e(text)}</label>`
  const src = s => `<div class="br-source">${s ? '原文　' + e(s) : '手工添加'}</div>`
  const original = new WeakMap()
  const base = snapshot(p)
  let d, tab = 0, page = 0, busy = false, replacing = false
  root.innerHTML = `<section class="br-panel">
    <style>${css}</style>
    <div class="br-row">
      ${btn('open','导入 DOCX')}${btn('paste','粘贴文字')}
      <input type="file" accept=".docx" hidden style="display:none">
      <span class="br-fill"></span><small>${p.confirmed ? '已确认稿 · 正在编辑副本' : '本地识别 · 原件保持不变'}</small>
    </div>
    <div class="br-shell">
      <aside class="br-side">
        <div class="br-row br-between"><strong>需求原文</strong>${btn('parse','重新识别','','br-text')}</div>
        <textarea class="br-raw" aria-label="需求原文" placeholder="粘贴需求，点击「重新识别」。也可以导入 Word。" spellcheck="false"></textarea>
        <div class="br-row"><small>选中原文后</small>${btn('extract-page','选文建页')}${btn('extract-field','选文建字段')}</div>
      </aside>
      <div class="br-edit">
        <nav class="br-tabs"></nav>
        <div class="br-scroll"></div>
      </div>
    </div>
    <div class="br-row br-foot">
      <div class="br-fill" role="status"></div>${btn('reset','还原本次修改')}${btn('accept','确认需求','','primary')}
    </div>
  </section>`
  const panel = root.querySelector('.br-panel')
  const find = s => panel.querySelector(s)
  const raw = find('.br-raw'), tabs = find('.br-tabs'), main = find('.br-scroll')
  const accept = find('[data-a=accept]'), status = find('[role=status]')
  const changedRaw = () => raw.value !== d.raw.replace(/\r\n?/g, '\n')
  const changes = () => compare(base, d, original)
  function setDraft(project, replace = false) {
    d = snapshot({...project,brand:p.brand})
    for (const rows of [d.fields, d.pages]) rows.forEach((row, i) => original.set(row, i))
    replacing = replace
    page = tab = 0
    raw.value = d.raw
    raw.scrollTop = 0
    render()
  }
  function controls(type, i, n) {
    return `<div class="br-row">
      ${btn(type+'-up','上移',i,'',i === 0 ? 'disabled' : '')}
      ${btn(type+'-down','下移',i,'',i === n-1 ? 'disabled' : '')}
      ${btn(type+'-del','移除',i,'br-danger')}
    </div>`
  }
  function fieldsPanel() {
    const fields = d.fields.map((f,i) => `<section class="br-block" data-field="${i}">
      <div class="br-row">
        <b>${number(i)}</b>
        <div class="br-label">${input('f.'+i+'.label',f.label,'字段名称','placeholder="字段名称"')}</div>
        <div class="br-fill">${area('f.'+i+'.value',f.value,'字段值',1)}</div>
        ${check('f.'+i+'.show', f.show, '印标签')}
      </div>
      ${src(f.source)}
      <div class="br-row">${d.pages.map((q,j) =>
        check('bind.'+j+'.'+i,q.fields.includes(i),pageName(q,j))).join('') || '<small>请先添加页面</small>'}</div>
      <div class="br-proof"><span class="br-meta">上图</span><span data-proof="${i}">${e(scope(d,i) ? printed(f) : '未分配')}</span></div>
      <div class="br-row br-between">
        <div>${btn('all','全选',i,'br-text')} ${btn('none','取消分配',i,'br-text')}</div>
        ${controls('f',i,d.fields.length)}
      </div></section>`).join('')
    return `<section class="br-block">
      <div class="br-grid">
        ${label('项目名称',input('d.name',d.name,'项目名称'))}
        ${label('需求页数',input('d.expected',d.expected || '', '需求页数','type="number" min="1" placeholder="未指定"'))}
        ${label('画幅',`<select data-k="d.ratio"><option value="4:3">横版 4:3</option><option value="3:4" ${d.ratio === '3:4' ? 'selected' : ''}>小红书竖版 3:4</option><option value="1:1" ${d.ratio==='1:1'?'selected':''}>朋友圈方图 1:1</option><option value="2:3" ${d.ratio==='2:3'?'selected':''}>长竖画报 2:3</option><option value="9:16" ${d.ratio==='9:16'?'selected':''}>长竖攻略 9:16</option></select>`)}
      </div>
      <div class="br-row br-between br-gap"><small>勾选字段适用的页面，标签与原值按下方预览上图。</small>${btn('add-field','＋ 字段')}</div>
      </section>${fields || '<div class="br-blank">导入原单自动识别，或手动添加字段。</div>'}`
  }
  function pagePanel() {
    const q = d.pages[page]
    const row = `<div class="br-row br-pages">
      ${d.pages.map((item,i) => pick('page',pageName(item,i),i,i===page)).join('')}
      ${btn('add-page','＋ 页面')}</div>
      <div class="br-row br-gap"><small>按用途添加</small>${roles.map((r,i)=>btn('by-role',r,i)).join('')}</div>`
    if (!q) return row + '<div class="br-blank">添加页面后可分配字段、填写正文及配图要求。</div>'
    const k = 'q.'+page+'.'
    return row + `<div class="br-row br-between br-gap">
      <b>第 ${number(page)} 页</b>${controls('q',page,d.pages.length)}
      </div>${src(q.source)}
      <div class="br-grid">
        ${label('页名 · 仅内部',input(k+'name',q.name,'页名'))}
        ${label('角色',input(k+'role',q.role,'角色','list="br-roles"'))}
        ${label('系列名',input(k+'group',q.group,'系列名','list="br-groups"'))}
      </div>
      <datalist id="br-roles">${roles.map(r=>`<option>${r}</option>`).join('')}</datalist>
      <datalist id="br-groups">${[...new Set(d.pages.map(x=>x.group))].map(g=>`<option>${e(g)}</option>`).join('')}</datalist>
      <small class="br-group"></small>
      <div class="br-gap">${label('标题 / 姓名 · 直接上图',input(k+'title',q.title,'标题'))}</div>
      <div class="br-gap">${label('正文 · 保留换行',area(k+'body',q.body,'正文',3))}</div>
      <div class="br-gap br-duo">
        ${label('配图指令 · 不上图',area(k+'instruction',q.instruction,'配图指令',3))}
        ${label('摄影姿态 · 可选',area(k+'pose',q.pose,'摄影姿态',3))}
      </div>
      <div class="br-gap"><span class="br-caption">本页字段</span>
        ${d.fields.map((f,i) => `<div class="br-row">${check('bind.'+page+'.'+i,q.fields.includes(i),printed(f) || number(i))}</div>`).join('') || '<small>尚无字段</small>'}
      </div>`
  }
  function gapsPanel() {
    return warnings() || '<small>暂无识别冲突，请逐页核对原文。</small>'
  }
  function warnings() {
    const {errors, notices} = issues(d)
    const live = [...errors,...notices]
    return (live.length ? `<div class="br-warn">${live.map(e).join('<br>')}</div>` : '') +
      (d.warnings?.length ? `<details open class="br-gap"><summary>首次识别提示 · 请对照原文复核</summary>
        <div class="br-source">${d.warnings.map(e).join('\n')}</div></details>` : '')
  }
  function reviewPanel() {
    const diff = changes()
    return `${warnings()}
      ${replacing ? '<p class="br-note">重新识别将替换当前分张，原有页面的素材及排版需重新核对。</p>' : ''}
      ${diff.length ? `<div class="br-duo br-gap"><b>修改前</b><b>本次确认</b></div>
        ${diff.map(([name,old,current])=>`<div class="br-block">
          <span class="br-caption">${e(name)}</span>
          <div class="br-duo"><div class="br-old">${e(old || '—')}</div><div class="br-new">${e(current || '—')}</div></div>
        </div>`).join('')}` : '<p class="br-muted">与打开时一致。</p>'}
      <strong>逐页上图文字</strong>${d.pages.map((q,i) => `<div class="br-gap">
        ${btn('page',pageName(q,i),i,'br-text')} <small>${e(q.group)} 组</small>
        <div class="br-proof">${e([...q.fields.map(j=>printed(d.fields[j])),q.title,q.body].filter(Boolean).join('\n'))}</div>
      </div>`).join('')}`
  }

  function refresh() {
    const diff = changes(), {errors, notices} = issues(d)
    const labels = ['字段 ' + d.fields.length, '页面 ' + d.pages.length, '识别提示', '核对修改 ' + diff.length]
    tabs.innerHTML = labels.map((v,i) => pick('tab',v,i,i===tab)).join('')
    const changed = changedRaw()
    const preview = tab !== 3 && (diff.length || replacing || notices.length || d.warnings?.length)
    const count = `${d.pages.length} / ${d.expected || '—'} 页`
    const msg = changed ? '原文已编辑，请重新识别。' : errors[0] || notices[0] ||
      (d.warnings?.length ? '请查看首次识别提示。' :
        (diff.length || replacing ? '确认后联动文案，请复核受影响的页面。' : '确认后锁定本版文字。'))
    status.innerHTML = `<b>${count}</b>　<span class="${changed || errors.length || notices.length ? 'br-note' : 'br-muted'}">${e(msg)}</span>`
    accept.textContent = preview ? '核对修改并确认' : '确认需求并应用'
    accept.disabled = changed || errors.length > 0
    const group = find('.br-group')
    if (group) {
      const related = d.pages.flatMap((q,i)=>q.group === d.pages[page].group ? [number(i)] : [])
      group.textContent = `第 ${related.join('、')} 页属于这一组系列图。整张照片各自保留构图，换人物或产品时沿用同一背景。`
    }
    main.querySelectorAll('[data-proof]').forEach(span => {
      const i = +span.dataset.proof
      span.textContent = scope(d,i) ? printed(d.fields[i]) : '未分配'
    })
    return preview
  }
  function render(keep = false) {
    const y = keep ? main.scrollTop : 0
    main.innerHTML = [fieldsPanel,pagePanel,gapsPanel,reviewPanel][tab]()
    main.scrollTop = y
    refresh()
  }
  function assign(q, i, on) {
    if (!on) q.fields = q.fields.filter(x => x !== i)
    else if (!q.fields.includes(i)) q.fields = [...q.fields,i].sort((a,b) => a-b)
  }
  function reorder(type, action, index) {
    const rows = type === 'f' ? d.fields : d.pages
    const next = action === 'up' ? index-1 : index+1
    if (action === 'del') rows.splice(index,1)
    else [rows[index], rows[next]] = [rows[next], rows[index]]
    if (type === 'q') page = action === 'del' ? Math.max(0, Math.min(index, rows.length-1)) : next
    else {
      // 删除或移动字段时同时重映射每一页的编号，避免误换文字。
      for (const q of d.pages) {
        q.fields = q.fields.flatMap(i => {
          if (action === 'del') return i === index ? [] : [i > index ? i-1 : i]
          return [i === index ? next : i === next ? index : i]
        }).sort((a,b)=>a-b)
      }
    }
  }
  panel.addEventListener('input', ({target:t}) => {
    if (t === raw) return refresh()
    if (!t.dataset.k) return
    const [kind,i,key] = t.dataset.k.split('.')
    const val = t.type === 'checkbox' ? t.checked : t.value
    if (kind === 'd') d[i] = i === 'expected' ? Math.max(0,Math.trunc(+val)) : val
    if (kind === 'q') {
      d.pages[i][key] = val
      if (key === 'name') main.querySelectorAll('[data-a=page]')[i].textContent = pageName(d.pages[i],+i)
    }
    if (kind === 'f') {
      d.fields[i][key] = val
    }
    if (kind === 'bind') assign(d.pages[i],+key,val)
    refresh()
  })
  async function run(action) {
    if (busy) return
    busy = true
    panel.inert = true
    try { await action() }
    catch (err) { toast(err.message || String(err)) }
    finally { busy = false; panel.inert = false }
  }
  async function load(name, payload) {
    if (name === 'parse' && !raw.value.trim()) return toast('请先粘贴需求文字。')
    await run(async () => {
      let next = await api(name,name==='parse'?{...payload,brand:p.brand}:payload)
      if (name==='docx') next = await api('parse',{text:next.raw,brand:p.brand})
      if (!panel.isConnected) return
      setDraft(next,true)
      toast(`已识别 ${d.pages.length} 页，请核对原文与字段。`)
    })
  }
  const file = find('input[type=file]')
  file.addEventListener('change', () => {
    const selected = file.files[0]
    file.value = ''
    if (selected) load('docx',selected)
  })
  function add(kind, selection, role = '自由单页') {
    if (kind === 'field') {
      const pair = selection.match(/^([^：:\n]{1,20})[：:]\s*([\s\S]+)$/)
      d.fields.push({label:pair?.[1] || '',value:pair?.[2] || selection,show:!!pair,source:selection})
      tab = 0
      render()
      main.scrollTop = main.scrollHeight
      find(`[data-k="f.${d.fields.length-1}.label"]`).focus()
    } else {
      let n = 1
      while (d.pages.some(q=>q.name===role+' '+n)) ++n
      const [title,...lines] = selection.split('\n')
      const name = role+' '+n
      d.pages.push({name,role,group:role==='系列分页'?role:name,title,body:lines.join('\n'),
                    source:selection,instruction:'',fields:[]})
      page = d.pages.length-1
      tab = 1
      render()
      find(`[data-k="q.${page}.name"]`).focus()
    }
  }
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-a]')
    if (!button || busy) return
    const a = button.dataset.a, i = +button.dataset.i
    if (a === 'accept') {
      if (refresh()) {
        tab = 3
        render()
        return
      }
      if (accept.disabled) return
      return run(() => acceptBrief({...structuredClone(d),confirmed:true}))
    }
    if (a === 'reset') return setDraft(p)
    if (a === 'open') return file.click()
    if (a === 'paste') {
      raw.focus()
      raw.select()
      toast('按 Ctrl + V 粘贴文字，再点击「重新识别」。')
      return
    }
    if (a === 'parse') return load('parse',{text:raw.value})
    if (a === 'tab') {tab = i; render(); return}
    if (a === 'page') {tab = 1; page = i; render(); return}
    if (a === 'all' || a === 'none') {
      d.pages.forEach(q => assign(q,i,a==='all'))
      render(true)
      return
    }
    const [type,action] = a.split('-')
    if (type === 'extract' || type === 'add' || type==='by') {
      const selected = type === 'extract' ? raw.value.slice(raw.selectionStart,raw.selectionEnd).trim() : ''
      if (type === 'extract' && !selected) return toast('请先在原文中选中一段文字。')
      if (changedRaw()) return toast('请先重新识别已编辑的原文。')
      add(action,selected,type==='by'?roles[i]:undefined)
      return
    }
    reorder(type,action,i)
    render(true)
  })
  setDraft(p)
}
