/* Local calendar, reporting and meal ranking. No model or network required. */
(function(root){
'use strict'
const {totals,groups,emptyDay,item,find,proteinGoal,assess}=root.MealKit
const metrics=['energy','protein','carbs','fat','fiber','sodium']
function shift(key,delta){
  const d=new Date(key+'T12:00:00')
  d.setDate(d.getDate()+delta)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function week(p,end){
  const days=Array.from({length:7},(_,i)=>{
    const key=shift(end,i-6),d=p.days[key]||emptyDay(),list=d.meals.flat()
    return {key,logged:list.length>0,count:d.meals.filter(m=>m.length).length,
      training:d.training,goal:proteinGoal(p,d),...totals(list)}
  })
  const used=days.filter(d=>d.logged),n=used.length
  const average={},samples={}
  for(const k of metrics){
    const pool=used.filter(d=>!(k==='fiber'&&d.missing.has(4)||k==='sodium'&&d.missing.has(5)))
    average[k]=pool.length?pool.reduce((s,d)=>s+d[k],0)/pool.length:null
    samples[k]=pool.length
  }
  const diversity=groups.map(name=>({name,days:used.filter(d=>d.present.includes(name)).length}))
  const targeted=used.filter(d=>d.goal>0)
  const proteinMean=days=>days.length?days.reduce((s,d)=>s+d.protein,0)/days.length:null
  return {days,n,average,samples,diversity,meals:used.reduce((s,d)=>s+d.count,0),
    activeProtein:proteinMean(used.filter(d=>d.training)),restProtein:proteinMean(used.filter(d=>!d.training)),
    training:used.filter(d=>d.training).length,targets:targeted.length,
    reached:targeted.filter(d=>d.protein>=d.goal).length}
}
// All numbers are FDC ids and optional serving weights. Each entry expands to ordinary editable rows.
const recipes=[
  ['oat','香蕉牛奶燕麦', [0,3], [173904,172217,173944]],
  ['toast','鸡蛋吐司配番茄',[0],[[172688,70],173424,170457,175215]],
  ['berry','蓝莓酸奶燕麦',[0,3],[170886,[173904,30],171711]],
  ['corn','玉米鸡蛋配豆奶',[0],[169999,173424,175215,168409]],
  ['yam','红薯毛豆配苹果',[0,1,2],[168484,169283,171688]],
  ['shrimp','虾仁糙米饭',[1,2],[169704,[175180,120],169967,169097]],
  ['chicken','鸡胸米饭配时蔬',[1,2],[169757,171477,168409,170457]],
  ['soba','金枪鱼黄瓜拌面',[1,2],[169732,171986,168409,[171413,5]]],
  ['fish','三文鱼藜麦碗',[1,2],[168917,175168,169967,[171706,50]]],
  ['rice','里脊肉饭配橙子',[1,2],[169757,168250,169980,169097]],
  ['beans','毛豆糙米蔬菜碗',[1,2],[169704,[169283,130],170457,168409,[171413,5]]],
  ['beef','牛肉番茄意面',[1,2],[168928,172161,170457,[171413,5]]],
  ['potato','土豆鸡蛋沙拉',[1,2],[170440,[173424,100],168409,171688,[171413,5]]],
  ['noodles','鸡丝米粉配苹果',[1,2],[168914,171477,168409,171688]],
  ['fruit','草莓原味酸奶',[3],[167762,170886]],
  ['nuts','苹果与核桃仁',[3],[171688,170187]],
  ['egg','鸡蛋配橙子',[3],[173424,169097]],
  ['milk','香蕉配豆奶',[3],[173944,175215]],
  ['grape','葡萄与蓝莓',[3],[174683,171711]]
]
function nextSlot(d){
  const i=d.meals.slice(0,3).findIndex(m=>!m.length)
  return i<0?3:i
}
function recommend(p,key,slot){
  const d=p.days[key]||emptyDay(),current=d.meals.flat(),v=totals(current)
  const gap=Math.max(0,proteinGoal(p,d)-v.protein)
  return recipes.filter(([, ,slots])=>slots.includes(slot)).map(([id,title,,ingredients])=>{
    const list=ingredients.map(x=>Array.isArray(x)?item(...x):item(x))
    const a=assess(list,p)
    // A medication-only alert remains visible in the journal and in the trial screen.
    if(a.cautions.length||a.risks.some(r=>r.type==='food'))return null
    const t=totals(list),extra=t.present.filter(g=>v.absent.includes(g))
    const repeated=list.filter(f=>current.some(x=>x.id===f.id)).length
    const score=extra.length*10+Math.min(t.protein,gap)*.22-repeated*2
    const note=!current.length?'按餐次和个人偏好搭配，可自由调整份量。':
      extra.length?'这份搭配包含今天还没记到的'+extra.join('、')+'。':
      gap>0?'搭配参考了你自设的蛋白质目标。':'换几样食材，试试不同搭配。'
    return {id,title,list,t,extra,score,note}
  }).filter(Boolean).sort((a,b)=>b.score-a.score)
}
// Six previous days in the example journal only. Missing days are intentional.
function seedExample(p,key){
  const plan=[['oat','chicken','beans','nuts'],['corn','fish','noodles'],null,
    ['berry','beef','potato','milk'],['toast','shrimp','chicken'],['corn','rice','beans','fruit']]
  plan.forEach((ids,i)=>{
    if(!ids)return
    const d=emptyDay()
    d.training=i===1||i===4
    ids.forEach((id,j)=>{d.meals[j]=recipes.find(r=>r[0]===id)[3].map(x=>Array.isArray(x)?item(...x):item(x))})
    p.days[shift(key,i-6)]=d
  })
  return p
}
root.MealInsights={week,shift,recommend,seedExample,nextSlot}
})(globalThis)
