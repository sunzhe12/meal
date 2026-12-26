(() => {
'use strict'
const {engine,groups,slots,find,emptyDay,empty,sample,totals,preview,assess,put,proteinGoal,item}=MealKit
const $=s=>document.querySelector(s), panel=$('#panel')
const icon=(i,size=20)=>`<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[i]}</svg>`
const button=(a,t,c='',key='',opts='')=>`<button class="${c}" data-action="${a}" data-key="${key}" ${opts}>${t}</button>`
const pressed=on=>`aria-pressed="${!!on}"`
const label=text=>`aria-label="${text}" title="${text}"`
const whole=v=>Math.round(v).toLocaleString('zh-CN'),dec=v=>Number(v.toFixed(1))
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const asDate=s=>new Date(s+'T12:00:00')
const dateTitle=s=>`${asDate(s).getMonth()+1}月${asDate(s).getDate()}日 周${'日一二三四五六'[asDate(s).getDay()]}`
const storeKey='xiaoman-journal-v1'
const groupIcon={'主食':'Wheat','肉蛋鱼':'Egg','蔬菜':'Carrot','水果':'Apple','奶豆':'Milk','其他':'ShoppingBasket','饮品':'CupSoda'}
const slotIcon=['Sunrise','Sun','Moon','Coffee']
const tags=[...new Set(FOODS.flatMap(f=>f.tags))]
let dayKey=dateKey(),page='home',draft=null,dialogType='',timer,filter='全部',readOnly=false
let state={mode:'example',example:sample(dayKey),mine:empty()}
const isDemo=()=>state.mode==='example'
const profile=()=>state[state.mode]
const day=()=>profile().days[dayKey]||emptyDay()
const rows=()=>day().meals.flat()
const medName=id=>engine.byId[id]?.name||'未收录药品'
const medDesc=id=>[engine.byId[id]?.brand,medName(id)].filter(Boolean).join(' · ')
const jumpSlot=()=>{const h=new Date().getHours();return h<10?0:h<15?1:h<21?2:3}
const dateLabel=()=>dayKey===dateKey()?'今天':dateTitle(dayKey)
function load(){
  try {
    const raw=localStorage.getItem(storeKey)
    if(!raw)return
    const saved=JSON.parse(raw)
    if(!['mine','example'].includes(saved.mode))throw Error()
    for(const p of [saved.mine,saved.example]){
      if(![p.meds,p.excluded,p.avoid].every(Array.isArray)||!p.meds.every(id=>engine.byId[id])||
         !p.avoid.every(t=>tags.includes(t))||!p.excluded.every(id=>find(id)))throw Error()
      for(const [key,d] of Object.entries(p.days)){
        if(!/^\d{4}-\d\d-\d\d$/.test(key)||dateKey(asDate(key))!==key||typeof d.training!=='boolean')throw Error()
        if(d.meals.length!==4||!d.meals.every(Array.isArray))throw Error()
        totals(d.meals.flat())
      }
      for(const k of ['goal','trainGoal'])if(!Number.isFinite(p[k]))throw Error()
    }
    state=saved
  }catch{readOnly=true;$('#errors').textContent='无法读取原数据，当前为临时体验。为保护旧记录，本次修改不会写入。'}
}
function save(){
  if(readOnly)return false
  try{localStorage.setItem(storeKey,JSON.stringify(state));$('#errors').textContent='';return true}
  catch{$('#errors').textContent='本机写入失败。改动暂留在当前页面，关闭后可能丢失。';return false}
}
function toast(s){
  const t=$('#toast')
  t.textContent=s;t.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('show'),2600)
}
function close(){panel.close();panel.innerHTML='';dialogType=''}
function modal(title,html,type='info'){
  dialogType=type
  panel.innerHTML=`<div class="modalHead"><h2 id="heading">${title}</h2>${button('close',icon('X'),'close','',label('关闭'))}</div><div class="inside">${html}</div>`
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
function confirmAction(title,text,ok,cb){
  modal(title,`<p>${text}</p><div class="btns">${button('close','取消','soft')}<button class="primary" id="yes">${ok}</button></div>`)
  $('#yes').onclick=cb
}
function nav(){
  $('nav').innerHTML=[['home','Soup','今日餐盘'],['try','ScanSearch','吃前查'],['settings','UserRound','我的']].map(([a,i,t])=>
    button(a,icon(i,22)+t,'','',page===a?'aria-current="page"':'')).join('')
  $('#info').innerHTML=icon('Info',21)
  $('#mode').innerHTML=icon(isDemo()?'FlaskConical':'UserRound',17)+(isDemo()?'示例日记':'个人日记')+icon('ChevronDown',15)
}
function go(where='home'){
  $('#toast').classList.remove('show')
  close();page=where;draft=null
  if(where==='try')draft={list:[],extra:[],trial:'',slot:jumpSlot(),edit:false}
  render();window.scrollTo(0,0)
}
function commit(msg){
  const ok=save();close();render();toast(ok?msg:'仅临时显示，未保存到本机')
}
function render(){
  nav()
  $('#app').innerHTML=page==='home'?home():page==='settings'?settings():editor()
}
function iconTile(i,style){return `<span class="tile ${style}">${icon(i,25)}</span>`}
function heading(t,right=''){return `<div class="heading"><h2>${t}</h2>${right}</div>`}
function nutrients(v,full=false){
  return `<div class="macros">${['碳水','蛋白质','脂肪'].map((t,i)=>`<div><small><i class="dot c${i}"></i>${t}</small><b>${dec([v.carbs,v.protein,v.fat][i])}<em> g</em></b></div>`).join('')}</div>
    <div class="bar" aria-hidden="true">${v.pct.map((n,i)=>`<span class="c${i}" style="width:${n}%"></span>`).join('')}</div>
    <div class="proportions">三大营养素供能比　${v.pct.some(Boolean)?v.pct.map(n=>n+'%').join(' / '):'暂无数据'}</div>
    ${full?`<div class="fine">纤维 ${v.missing.has(4)?'数据不全':dec(v.fiber)+' g'}　·　钠 ${v.missing.has(5)?'数据不全':whole(v.sodium)+' mg'}</div>`:''}`
}
function plate(v){
  if(!v.grams)return ''
  return `<div class="plate"><h3>食物重量占比 <em>共 ${v.grams} g</em></h3>
  ${v.plate.map(f=>`<div class="weight g${groups.indexOf(f.name)}"><span>${f.name}</span>
    <span class="rail"><i style="width:${f.pct}%"></i></span>
    <span>${f.g} g</span><b>${f.pct||'＜1'}%</b></div>`).join('')}
  <small>按可食重量计算，含已记录的饮品和调料。</small></div>`
}
function projection(){
  const v=preview(day(),draft),goal=proteinGoal(profile(),day())
  const changed=v.absent.length?'还没记到'+v.absent.join('、'):'五类食物都有记录'
  return `<div class="tip forecast">${icon('Sprout')}<div><b>${draft.edit?'保存':'加入'}后，${dateLabel()}预计</b>
    <div>${whole(v.energy)} 千卡 · 蛋白质 ${dec(v.protein)} g</div>
    ${goal?`<div>${v.protein>=goal?'达到自设目标':'距自设目标约 '+dec(goal-v.protein)+' g'}</div>`:''}
    <div>${changed}。</div></div></div>`
}
function habit(){
  const v=totals(rows()),d=day(),target=proteinGoal(profile(),d)
  const fill=target?Math.min(100,v.protein/target*100):0
  return `<section class="card sport">
  ${heading(`${icon('Dumbbell',23)} 蛋白质进度`,button('training','训练日 <i></i>','switch','',pressed(d.training)))}
  <div class="spread"><span><strong>${dec(v.protein)}</strong> g ${target?' / '+target+' g':''}</span>
  ${button('goals',target?'调整目标':'设定目标','link')}</div>
  ${target?`<div class="track"><div style="width:${fill}%"></div></div><p>${v.protein>=target?'已达到自设目标':'距自设目标约 '+dec(target-v.protein)+' g'} · ${d.training&&profile().trainGoal?'训练日目标':'日常目标'}</p>`:'<p>按需设定日常和训练日目标，也可以只记录。</p>'}
  </section>`
}
function variety(v){
  return `<section class="card variety">
    ${heading('餐盘搭配',button('balance',`已记录 ${v.present.length} / 5 类 ${icon('ChevronRight',16)}`,'link'))}
    <div class="foodgroups">${groups.map((g,i)=>button('group',`<span>${icon(groupIcon[g],26)}${v.present.includes(g)?icon('Check',14):''}</span>${g}`,'group g'+i+(v.present.includes(g)?' has':''),g,label(g+(v.present.includes(g)?'，已记录':'，未记录')))).join('')}</div>
    <div class="tip">${icon('Sprout')}<span>${!v.present.length?'记下吃过的食物，看看搭配。':v.absent.length?'还没记到'+v.absent.join('、')+'。点上方图标查看可选食物。':'五类食物都有记录。份量与做法也会影响营养。'}</span></div>
    <small>只统计种类，不能据此判断营养是否充足。</small>
  </section>`
}
function smallAlerts(){
  const a=assess(rows(),profile()),p=profile()
  return `<section class="card alerts">
    ${heading('忌口与用药',button('settings','管理'+icon('ChevronRight',16),'link'))}
    ${a.count?`<div class="badges">${warnings(a)}</div>`:
      `<p>${p.avoid.length+p.excluded.length+p.meds.length?`按当前设置，${dateLabel()}记录暂未命中已收录提醒。`:'可选填不吃的食物和常用药，记餐时一起核对。'}</p>`}
    <small>${p.avoid.length+p.excluded.length} 项忌口 · ${p.meds.length} 种常用药 · 未提示不代表安全</small>
  </section>`
}
function home(){
  const d=day(),v=totals(rows()),today=dayKey===dateKey(),cnt=d.meals.filter(r=>r.length).length
  return `<div class="date">
    ${button('prev',icon('ChevronLeft',20),'circle','',label('前一天'))}
    ${button('calendar',`${today?'<strong>今天</strong>':''}<span>${dateTitle(dayKey)}</span>${icon('ChevronDown',16)}`,'pickdate')}
    ${button('next',icon('ChevronRight',20),'circle','',label('后一天')+(today?' disabled':''))}
    ${today?'':button('today','回今天','link')}
    <span class="local">${icon('CloudOff',16)} 本机离线</span>
  </div>
  <div class="columns"><div>
    <section class="hero">
      <div class="dots"></div><img src="bowl.png" alt="" class="bowl">
      <div class="energy"><div class="energyHead">${today?'今日':'当天'}摄入 <span>· 已记 ${cnt} 餐</span></div>
      <div class="kcal">${whole(v.energy)} <em>千卡</em></div></div>
      <div class="heroBottom">${nutrients(v)}</div>
    </section>
    <div class="btns homeButtons">${button('record',icon('Plus',23)+'记一餐','primary')}${button('try',icon('ScanSearch',22)+'吃前查一查','soft')}</div>
    <section class="card meals">${heading('饮食记录',button('nutrition','查看营养'+icon('ChevronRight',16),'link'))}
    ${d.meals.map((m,i)=>button('edit',`${iconTile(slotIcon[i],'s'+i)}<span class="grow"><b>${slots[i]}</b><small>${m.length?m.map(r=>find(r.id).name).join('、'):'还没记录'}</small></span>${m.length?`<b>${whole(totals(m).energy)} <em>千卡</em></b>${icon('ChevronRight',17)}`:icon('CirclePlus',22)}`,'row',i)).join('')}
    </section></div>
    <aside>${variety(v)}${smallAlerts()}${habit()}</aside>
  </div>
  <div class="foot">${button('info',icon('BookOpen',16)+'估算方式与数据来源','link')}${button('mode',isDemo()?'切换我的日记':'日记设置','link')}</div>`
}
function warnings(a){
  return a.cautions.map(c=>`<div class="warning avoid"><b>${icon('Ban',18)} ${c.food.name} · 个人忌口</b><p>匹配到${c.reasons.join('、')}。请检查实际配料和包装。</p></div>`).join('')+
    a.extraCautions.map(c=>`<div class="warning avoid"><b>${icon('Ban',18)} ${c.name} · 个人忌口</b><p>附加核对项与忌口相符，请留意实际配料。</p></div>`).join('')+
    a.risks.map(r=>{
      const name=medName(r.left.id)+' ＋ '+(r.food?(r.foods.length?r.foods.map(x=>x.name).join('、'):r.food.name):medName(r.right.id))
      const source=MED_DATA.sources[r.source]
      return `<details class="warning ${r.level}"><summary><b>${icon('TriangleAlert',18)} ${r.level==='high'?'高危':'注意'} · ${name}</b><span>${r.advice}</span>${icon('ChevronDown',16)}</summary><p>${r.why}</p><small>${source.title}<br>${source.url}</small></details>`
    }).join('')
}
function settings(){
  const p=profile()
  return `<div class="pageHead"><h1>我的偏好</h1><p>${isDemo()?'正在体验示例，不会影响你的个人日记。':'按需填写，数据只存在当前设备。'} ${button('mode',isDemo()?'切换个人日记':'切换日记','link')}</p></div>
    <div class="columns"><div><section class="card">
      ${heading('我会避开这些食物')}
      <p>选择忌口标签，点一下即可取消。</p>
      <div class="chips">${tags.map(t=>button('avoid',t,'chip',t,pressed(p.avoid.includes(t)))).join('')}</div>
      <small>按已收录食材匹配，不识别全部配方或交叉接触。过敏请核对原包装。</small>
      <div class="subheading">单独不吃的食物</div>
      <div class="chips">${p.excluded.map(id=>button('exclude',find(id).name+icon('X',16),'chip',id,pressed(true))).join('')}${button('excludePick',icon('Plus',17)+'选择食物','chip')}</div>
    </section>
    <section class="card">
    ${heading('我的常用药',button('addMed',icon('Plus',17)+'添加','link'))}
    <p>只需选择手里的具体药品，无需处方。</p>
    ${p.meds.map(id=>`<div class="row">${icon('Pill')}<span class="grow"><b>${medName(id)}</b><small>${engine.byId[id].brand} · ${engine.byId[id].ingredients.join('、')}</small></span>${button('removeMed','移除','link',id)}</div>`).join('')}
    ${warnings(assess([],p))}
    <small>仅收录 ${MED_DATA.drugs.length} 种制剂。未选和未收录的药品不参与核对，移除后可能仍有用药限制。</small></section></div>
    <aside>${habit()}
    <section class="card options">${heading('本机设置')}
    ${button('mode',icon('UserRound')+'切换日记'+icon('ChevronRight',18),'row')}
    ${button('info',icon('BookOpen')+'数据与说明'+icon('ChevronRight',18),'row')}
    ${button('wipe',icon(isDemo()?'RotateCcw':'Trash2')+(isDemo()?'恢复示例数据':'清空个人数据'),'row danger')}
    </section></aside></div>`
}

function editor(){
  const a=assess(draft.list,profile(),draft.extra,draft.trial)
  const trial=!draft.edit, emptyList=!draft.list.length, v=totals(draft.list)
  const p=profile(),selected=draft.extra.length||draft.trial||!emptyList
  return `<div class="pageHead">
  <h1>${trial?'吃前查一查':dateLabel()+' · '+slots[draft.slot]}</h1>
  <p>${trial?'先搭配，再决定。试查不会写进日记。':'按实际吃的份量记录，保存前可随时修改。'}</p></div>
  <div class="columns edit">
   <div><section class="card">
    ${heading(trial?'想吃什么？':'这餐吃了什么？',button('food',icon('Plus',18)+'加食物','link'))}
    ${emptyList?`<div class="emptyBox">${icon('Salad',35)}<span>从食物库选，或试试下方快捷搭配</span></div>`:''}
    ${draft.list.map(r=>{
      const f=find(r.id)
      return `<div class="row portion">
        ${button('portion',`${iconTile(groupIcon[f.group],'g'+groups.indexOf(f.group))}<span class="grow"><b>${f.name}</b><small>${whole(r.g*f.values[0]/100)} 千卡 · ${r.g} g</small></span>${icon('Pencil',16)}`,'foodName',r.id)}
        ${button('removeFood',icon('X',19),'circle',r.id,label('移除'+f.name))}</div>`
    }).join('')}
    ${button('food',icon('Plus')+'选择食物与份量','soft wide')}
    ${emptyList?`<div class="chips">${button('combo','鸡胸肉饭','chip','rice')}${button('combo','牛奶燕麦','chip','oats')}${button('combo','花生＋西柚汁','chip','test')}</div>`:''}
   </section>
   ${trial?`<section class="card">
     ${heading('顺便核对',button('trialMed','试查新药'+icon('Plus',17),'link'))}
     <p>可单独选择饮食或新药。只核对搭配，不计入营养。</p>
     <div class="chips">${MED_DATA.foods.map(f=>button('flag',f.name,'chip',f.id,pressed(draft.extra.includes(f.id)))).join('')}</div>
     ${draft.trial?`<div class="chips">${button('untrial',medName(draft.trial)+icon('X',16),'chip','',pressed(true))}</div>`:''}
     <small>常用药 · ${p.meds.map(medName).join('、')||'未设置'}　${p.avoid.length+p.excluded.length} 项个人忌口</small>
   </section>`:''}
   </div>
   <aside>
    <section id="notice" class="card">
      ${heading('搭配提醒',a.count?`<strong class="danger">${a.count} 项</strong>`:'')}
      ${a.trialKnown?'<p>新药已在常用药中，请核对是否重复记录。</p>':''}
      ${warnings(a)||`<p>${!selected?'选择食物后，在这里查看提醒。':!p.meds.length&&!draft.trial&&!p.avoid.length&&!p.excluded.length?'尚未设置个人忌口和常用药。':'当前选择未命中已收录的提醒。'}</p>`}
      ${a.cautions.length?button('skip','移除忌口食物','soft wide'):''}
      <small>仅核对收录的食材和药品。未命中不代表安全，请勿自行停药或改量。</small>
      ${button('prefs','查看或修改忌口与常用药'+icon('ChevronRight',15),'link')}
    </section>
    ${emptyList?'':`<section class="card portionSum">
      ${heading('本餐估算',`<b>${whole(v.energy)} 千卡</b>`)}${nutrients(v,true)}
      ${plate(v)}${projection()}
    </section>`}
    <div class="finish">${trial?(emptyList?'':button('chooseSlot','记到'+dateLabel()+icon('ArrowRight'),'primary wide')):
     button('finish',emptyList?'清空这餐':'保存'+slots[draft.slot],'primary wide','',emptyList&&!day().meals[draft.slot].length?'disabled':'')}
    ${button('home',trial?'结束试查':'取消编辑','soft wide')}</div>
   </aside>
  </div>`
}
function slotPicker(fromCheck=false,startGroup=''){
  modal('选一餐 · '+dateLabel(),`<p>${fromCheck?'只加入你选的食物。试查的新药和附加饮食标签不会被保存。':'选择餐次后可继续编辑已有食物。'}</p>`+slots.map((s,i)=>{
    const m=day().meals[i],text=m.length?`已有 ${m.length} 种食物${fromCheck?'，本次将追加':''}`:'还没记录'
    return button(fromCheck?'append':'edit',iconTile(slotIcon[i],'s'+i)+`<span class="grow"><b>${s}</b><small>${text}</small></span>`+icon('ChevronRight'),'row',i)
  }).join(''),'slots')
  panel.dataset.group=startGroup
}
function editSlot(slot,openGroup=''){
  const m=day().meals[slot]
  draft={slot,list:m.map(x=>({...x})),trial:'',extra:[],edit:true}
  close();page='edit';render();window.scrollTo(0,0)
  if(!m.length||openGroup)pickFood(openGroup||'全部')
}
function saveMeal(i,append){
  const list=append?day().meals[i].map(x=>({...x})):[]
  try{
    for(const x of draft.list)put(list,x.id,x.g+(list.find(y=>y.id===x.id)?.g||0))
  }catch{modal('份量超出记录范围','<p>合并后同一种食物超过 5000 克，请先调整份量。</p>');return}
  const a=assess(list,profile())
  const apply=()=>{
    const obj=day()
    obj.meals[i]=list;profile().days[dayKey]=obj
    const ok=save();go();toast(ok?slots[i]+(list.length?'已记录':'已清空'):'未能写入本机')
  }
  if(!list.length)confirmAction('清空这餐？','只删除所选餐次的食物。','确认清空',apply)
  else if(a.count)confirmAction('记录前再看一眼',`有 ${a.count} 项提醒。仅记录已经吃过的食物，不表示可以放心食用。${warnings(a)}`,'已吃过，仅记录',apply)
  else apply()
}
let pickingExclude=false
function pickFood(start='全部',exclude=false){
  filter=start;pickingExclude=exclude
  modal(exclude?'选择忌口食物':'选择食物',`<label class="find">${icon('Search')}<input type="search" id="query" placeholder="搜索 ${FOODS.length} 种常见食物" aria-label="搜索食物"></label>
    <div class="chips" id="filter"></div><section id="matches"></section>`,'pick')
  $('#query').oninput=()=>{if($('#query').value.trim())filter='全部';matches()}
  matches()
}
function matches(){
  const q=$('#query').value.trim().toLowerCase()
  let last=''
  if(!q&&filter==='全部'&&!pickingExclude&&draft.edit&&!draft.list.length){
    const prev=Object.keys(profile().days).filter(k=>k<dayKey&&profile().days[k].meals[draft.slot].length).sort().pop()
    if(prev){
      const foods=profile().days[prev].meals[draft.slot].map(r=>find(r.id).name)
      last=button('repeat',icon('RotateCcw',19)+`<span class="grow"><b>沿用上次的${slots[draft.slot]}</b><small>${dateTitle(prev)} · ${foods.join('、')}</small></span>`+icon('ChevronRight',17),'row repeat',prev)
    }
  }
  $('#filter').innerHTML=['全部',...groups,'其他','饮品'].map(g=>button('filter',g,'chip',g,pressed(g===filter))).join('')
  const all=FOODS.filter(f=>(filter==='全部'||f.group===filter)&&[f.name,f.alias,...f.tags].some(t=>t.toLowerCase().includes(q)))
  $('#matches').innerHTML=last+all.map(f=>{
    const marked=pickingExclude?profile().excluded.includes(f.id):draft.list.some(x=>x.id===f.id)
    const a=assess([item(f.id)],profile(),[],pickingExclude?'':draft.trial)
    const tags=[a.cautions.length?'忌口':'',a.risks.some(r=>r.foods.length)?'药食提醒':''].filter(Boolean)
    return button(pickingExclude?'exclude':'portion',`${iconTile(groupIcon[f.group],'g'+groups.indexOf(f.group))}<span class="grow"><b>${f.name}</b> <em class="danger">${tags.join(' · ')}</em><small>${f.unit}约 ${f.portion} g · ${whole(f.values[0]*f.portion/100)} 千卡</small></span>${icon(marked?'Check':'Plus')}`,'row',f.id)
  }).join('')||'<p>库中未找到。请换成主要食材分别记录。未找到的成分无法检查。</p>'
}
function portion(id){
  const f=find(id),prior=draft.list.find(x=>x.id===id)
  modal(f.name,`<p>按可食部分记录，份量为估算。${f.unit}约 ${f.portion} g。</p>
    <div class="numbers">${button('less',icon('Minus'),'circle','',label('减小份量'))}
    <label><input id="grams" type="number" inputmode="numeric" min="1" max="5000" value="${prior?.g||f.portion}" aria-label="重量克数"> 克</label>
    ${button('more',icon('Plus'),'circle','',label('增加份量'))}</div>
    <div class="chips center">${[.5,1,1.5,2].map(x=>button('amount',x+' 份','chip',Math.max(1,Math.round(f.portion*x)))).join('')}</div>
    <div id="estimate"></div>
    <details class="mini"><summary>查看每 100 克数据与来源</summary>
    <p>${f.values[0]} 千卡，碳水 ${f.values[1]} g，蛋白质 ${f.values[2]} g，脂肪 ${f.values[3]} g。</p><small>USDA SR Legacy · FDC ${f.id} · ${f.description}</small></details>
    <button class="primary wide" id="confirmFood">${prior?'更新份量':'加入本餐'}</button>${button('food','返回食物库','link wide')}`,'amount')
  const input=$('#grams')
  const update=()=>{
    const g=Number(input.value)
    const ok=Number.isInteger(g)&&g>0&&g<=5000
    $('#confirmFood').disabled=!ok
    if(!ok){$('#estimate').innerHTML='<p>请填写 1 到 5000 之间的整数克数。</p>';return}
    const v=totals([item(id,g)])
    $('#estimate').innerHTML=`<p>约 ${whole(v.energy)} 千卡 · 蛋白质 ${dec(v.protein)} g</p>`+warnings(assess([item(id,g)],profile(),[],draft.trial)).trim()
  }
  input.oninput=update
  panel.querySelectorAll('[data-action="less"],[data-action="more"],[data-action="amount"]').forEach(b=>b.onclick=()=>{
    input.value=b.dataset.key||Math.max(1,Math.min(5000,Number(input.value)+(b.dataset.action==='less'?-1:1)*Math.max(1,Math.round(f.portion/4))))
    update()
  })
  $('#confirmFood').onclick=()=>{put(draft.list,id,Number(input.value));close();render();notifyDraft()}
  update()
}
function notifyDraft(){
  const a=assess(draft.list,profile(),draft.extra,draft.trial)
  if(a.count)showNotice()
  else toast(`本餐 ${draft.list.length} 种食物 · 约 ${whole(totals(draft.list).energy)} 千卡`)
}
function showNotice(){
  if(window.innerWidth<801)$('#notice').scrollIntoView({block:'start'})
}
function pickMedicine(trial){
  modal(trial?'临时核对一种药':'添加常用药',`<p>请核对药盒的完整通用名与剂型。${trial?'仅本次试查有效。':'只保存在本机。'}</p>
  <label class="find">${icon('Search')}<input type="search" id="query" placeholder="商品名、通用名或成分" aria-label="搜索药品"></label><div id="matches"></div>`,'meds')
  const refresh=()=>$('#matches').innerHTML=engine.search($('#query').value).map(d=>
    button(trial?'setTrial':'confirmMed',`<span class="grow"><b>${d.name}</b><small>${[d.brand,d.category].filter(Boolean).join(' · ')}</small></span>${icon(profile().meds.includes(d.id)?'Check':'Plus')}`,'row',d.id)
  ).join('')||'<p>未收录此药，无法判断。请勿随意用相似名称替代。</p>'
  $('#query').oninput=refresh;refresh()
}
function mode(){
  modal('切换日记',`<p>示例只用于体验，个人日记从空白开始。两份记录互相独立。</p>`+[['mine','UserRound','个人日记'],['example','FlaskConical','示例日记']].map(([key,i,t])=>
    button('switch',icon(i)+`<b class="grow">${t}</b>${icon(state.mode===key?'Check':'ChevronRight')}`,'row',key)).join(''))
}
function goals(){
  const p=profile()
  modal('自设蛋白质目标',`<p>单位为克 / 天。只跟踪你自己设的目标，留空不设置。训练日未填写时沿用日常值。</p>
    <div class="fields">${[['goal','日常目标'],['trainGoal','训练日目标']].map(([k,t])=>`<label>${t}<input id="${k}" type="number" inputmode="numeric" min="1" max="999" placeholder="选填" value="${p[k]||''}"></label>`).join('')}</div>
    <small>不自动推算需求。有特殊饮食要求时，请按专业建议选择目标。</small><p id="invalid"></p><button id="saveGoals" class="primary wide">保存目标</button>`)
  $('#saveGoals').onclick=()=>{
    const a=['goal','trainGoal'].map(k=>$('#'+k))
    if(a.some(el=>!el.validity.valid)){ $('#invalid').textContent='请填正整数或留空。';return}
    p.goal=Number(a[0].value);p.trainGoal=Number(a[1].value)
    commit('目标已更新')
  }
}
function info(){
  modal('关于小满食记',`<p>本机离线运行，不上传日记。记录未单独加密。清除浏览器或应用数据会删除日记，分享设备前请注意隐私。</p>
  <h3>食物与份量</h3><p>${FOODS.length} 种食物参考 USDA FoodData Central · SR Legacy 2018。按 100 克可食部分折算，杯、碗等只作估量。请留意生熟、实际包装、烹调用油和调味。展开食物份量页可查编号。</p>
  <h3>怎么看配比</h3><p>总能量用食物库值。三项比例按碳水、蛋白质和脂肪分别每克 4、4、9 千卡估算，不含酒精供能。类别只看有无记录，不能代表全面均衡。</p>
  <h3>忌口和用药</h3><p>仅按所选忌口与已知食材匹配，不能判断全部过敏原、交叉接触或混合配方。请读实物标签。仅核对 ${MED_DATA.drugs.length} 项制剂和 ${MED_DATA.foods.length} 类饮食，参考 FDA、DailyMed、NHS。提醒详情可展开查看来源。</p>
  <p>药库 ${MED_DATA.version}，尚未经过临床审校。日记提醒使用当前偏好，不代表当时用药。未提示不代表安全，不自行停药或改量。</p>`)
}

function toggle(arr,key){const ix=arr.indexOf(key);if(ix<0)arr.push(key);else arr.splice(ix,1)}
function doAction(act,k){
  const p=profile()
  switch(act){
    case 'home':case 'settings':case 'try':
      if(page===act)break
      if(draft&&(draft.list.length||draft.edit||draft.extra.length||draft.trial)){
        confirmAction('退出当前编辑？','未保存的餐盘将被丢弃。','确认退出',()=>go(act))
      }else go(act)
      break
    case 'prefs':modal('这次核对用了哪些偏好？',`<p>个人忌口 · ${[...p.avoid,...p.excluded.map(id=>find(id).name)].join('、')||'未设置'}</p>
      <p>常用药 · ${p.meds.map(medName).join('、')||'未设置'}</p><p>修改偏好会结束当前编辑，不写入这餐。</p>${button('settings','结束编辑，去设置','primary wide')}${button('close','继续编辑','link wide')}`);break
    case 'info':info();break
    case 'mode':mode();break
    case 'switch':{
      if(state.mode===k){close();break}
      const change=()=>{state.mode=k;dayKey=dateKey();save();go()}
      if(draft&&(draft.edit||draft.list.length||draft.extra.length||draft.trial)){
        confirmAction('切换日记？','切换后将丢弃未保存的餐盘。','确认切换',change)
      }else change()
      break
    }
    case 'close':close();break
    case 'wipe':confirmAction(isDemo()?'重置示例？':'清空个人日记？',isDemo()?'恢复今天的示例饮食与偏好。':'将删除所有个人餐次、忌口、目标和用药，无法恢复。','确认',()=>{
      dayKey=dateKey();state[state.mode]=isDemo()?sample(dayKey):empty();commit('日记已更新')
    });break
    case 'today':dayKey=dateKey();render();break
    case 'prev':case 'next':{
      const d=asDate(dayKey);d.setDate(d.getDate()+(act==='prev'?-1:1));if(dateKey(d)<=dateKey())dayKey=dateKey(d);render();break
    }
    case 'calendar':{
      const days=Object.keys(p.days).sort().reverse().filter(d=>p.days[d].meals.flat().length)
      modal('查看日记',`<label>选择日期<input type="date" id="date" max="${dateKey()}" value="${dayKey}"></label>${button('jump','查看当天','primary wide')}
      <h3>最近记录</h3>${days.slice(0,14).map(d=>button('jump',`<b class="grow">${d}</b> ${whole(totals(p.days[d].meals.flat()).energy)} 千卡${icon('ChevronRight')}`,'row',d)).join('')||'<p>暂无记录。</p>'}`);break
    }
    case 'jump':{
      const next=k||$('#date').value
      if(next&&next<=dateKey()){dayKey=next;close();render()}
      else $('#date').reportValidity()
      break
    }
    case 'training':{
      const d=day();d.training=!d.training;p.days[dayKey]=d;commit(d.training?'已标记训练日':'已改为日常');break
    }
    case 'nutrition':{
      const v=totals(rows())
      modal(dateLabel()+'的营养估算',`<h3>${whole(v.energy)} 千卡</h3>${nutrients(v,true)}${plate(v)}${variety(v)}
        <p>总能量来自食物库。三项供能比不含酒精供能。份量和做法都会影响结果。</p>`);break
    }
    case 'balance':modal('怎么看餐盘搭配？','<p>按常见饮食分为谷薯主食、蔬菜、水果、肉蛋鱼、奶豆五类，仅检查是否有记录。饮料、调料及坚果等仍计入营养估算。</p><p>吃到五类不等于营养达标，没记到也不等于身体缺乏。请结合份量、日常饮食和个人限制看待。</p>');break
    case 'group':slotPicker(false,k);break
    case 'record':slotPicker();break
    case 'edit':editSlot(+k,dialogType==='slots'?panel.dataset.group:'');break
    case 'food':pickFood();break
    case 'repeat':{
      draft.list=p.days[k].meals[draft.slot].map(x=>({...x}))
      close();render();notifyDraft();break
    }
    case 'portion':portion(k);break
    case 'filter':filter=k;$('#query').value='';matches();break
    case 'removeFood':put(draft.list,k,0);render();break
    case 'combo':{
      const items={rice:[169757,171477,169967],oats:[172217,173904],test:[173806,167774]}
      draft.list=items[k].map(id=>item(id));render();notifyDraft();break
    }
    case 'skip':{
      const ids=assess(draft.list,p).cautions.map(c=>c.food.id)
      draft.list=draft.list.filter(r=>!ids.includes(r.id))
      render();toast('已从本次搭配移除');break
    }
    case 'chooseSlot':slotPicker(true);break
    case 'append':saveMeal(+k,true);break
    case 'finish':saveMeal(draft.slot,false);break
    case 'flag':toggle(draft.extra,k);render();if(draft.extra.includes(k))showNotice();break
    case 'trialMed':case 'addMed':pickMedicine(act==='trialMed');break
    case 'setTrial':draft.trial=k;close();render();showNotice();break
    case 'untrial':draft.trial='';render();break
    case 'confirmMed':{
      if(p.meds.includes(k)){close();toast('该制剂已在列表里');break}
      const a=assess(rows(),p,[],k)
      confirmAction(medDesc(k),`请与药盒上的通用名及剂型核对。所列成分有${engine.byId[k].ingredients.join('、')}。${warnings(a)}`,'确认记录',()=>{p.meds.push(k);commit('已添加常用药')});break
    }
    case 'removeMed':{
      const r=MED_DATA.rules.find(x=>['metro-alc','cefo-alc'].includes(x.id)&&engine.byId[k].ingredients.includes(x.a))
      confirmAction('从列表移除？',medName(k)+' 将不再参与核对。这只修改记录，不代表可以停药。部分影响在末次用药后仍持续。'+(r?r.advice:''),'仅移除记录',()=>{toggle(p.meds,k);commit('已移除记录')});break
    }
    case 'avoid':toggle(p.avoid,k);save();render();break
    case 'excludePick':pickFood('全部',true);break
    case 'exclude':toggle(p.excluded,k);commit('已更新忌口');break
    case 'goals':goals();break
  }
}
document.addEventListener('click',event=>{
  const b=event.target.closest('[data-action]')
  if(b&&!b.disabled)doAction(b.dataset.action,b.dataset.key)
})
panel.addEventListener('cancel',e=>{e.preventDefault();close()})
window.handleNativeBack=()=>{
  if(panel.open){close();return true}
  if(page!=='home'){doAction('home','');return true}
  return false
}
load();render()
})()
