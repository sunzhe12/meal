/* Browser and Node. Nutrient totals use edible weights; never infer grams from a photo. */
(function(root){
  'use strict'
  const engine=root.createEngine(root.MED_DATA)
  const byFood=new Map(root.FOODS.map(x=>[x.id,x]))
  const groups=['主食','蔬菜','水果','肉蛋鱼','奶豆']
  const slots=['早餐','午餐','晚餐','加餐']
  const find=id=>byFood.get(id)
  const emptyDay=()=>({meals:slots.map(()=>[]),training:false})
  const empty=()=>({days:{},avoid:[],excluded:[],meds:[],goal:0,trainGoal:0})
  const item=(id,g)=>({id:String(id),g:g??find(String(id)).portion})
  function sample(today) {
    const profile=empty(),day=emptyDay()
    day.meals[0]=[item(173904,45),item(172217),item(173424)]
    day.meals[1]=[item(169757,180),item(175168,120),item(169967),item(170457,80),item(171413,5)]
    profile.days[today]=day
    profile.avoid=['花生']
    profile.meds=['simvastatin']
    profile.goal=75
    profile.trainGoal=90
    return profile
  }
  function percentages(weights){
    const denom=weights.reduce((a,b)=>a+b,0)
    const raw=weights.map(k=>denom?k*100/denom:0)
    const pct=raw.map(Math.floor)
    if(denom){
      const order=raw.map((_,i)=>i).sort((a,b)=>(raw[b]-pct[b])-(raw[a]-pct[a]))
      order.slice(0,100-pct.reduce((a,b)=>a+b,0)).forEach(i=>pct[i]++)
    }
    return pct
  }
  function totals(rows){
    const sums=[0,0,0,0,0,0],missing=new Set(),byGroup=new Map()
    let grams=0
    for(const row of rows){
      const f=find(row.id)
      if(!f||!(Number.isInteger(row.g)&&row.g>=1&&row.g<=5000)) throw Error('食物或重量无法识别')
      grams+=row.g
      byGroup.set(f.group,(byGroup.get(f.group)||0)+row.g)
      f.values.forEach((v,j)=>{if(v==null)missing.add(j);else sums[j]+=v*row.g/100})
    }
    const [energy,carbs,protein,fat,fiber,sodium]=sums
    const pct=percentages([carbs*4,protein*4,fat*9])
    const keys=[...groups,'其他','饮品'].filter(g=>byGroup.has(g))
    const shares=percentages(keys.map(k=>byGroup.get(k)))
    const plate=keys.map((name,i)=>({name,g:byGroup.get(name),pct:shares[i]}))
    return {energy,carbs,protein,fat,fiber,sodium,grams,pct,missing,plate,
      present:groups.filter(g=>byGroup.has(g)),absent:groups.filter(g=>!byGroup.has(g))}
  }
  function preview(day,draft){
    const kept=day.meals.filter((_,i)=>!draft.edit||i!==draft.slot)
    return totals([...kept.flat(),...draft.list])
  }
  function assess(rows,profile,extra=[],trial=''){
    const foods=[...new Set(rows.map(r=>r.id))].map(find)
    const cautions=[]
    for(const f of foods){
      const reasons=f.tags.filter(tag=>profile.avoid.includes(tag))
      if(profile.excluded.includes(f.id))reasons.push('单独忌口')
      if(reasons.length)cautions.push({food:f, reasons})
    }
    const flags=[...new Set([...foods.map(f=>f.flag).filter(Boolean),...extra])]
    // A measured serving and its matching unmeasured check should warn only once.
    const extraCautions=root.MED_DATA.foods.filter(f=>extra.includes(f.id)&&(
      profile.avoid.includes(f.name)||profile.excluded.some(id=>find(id)?.name===f.name)
    )&&!cautions.some(c=>c.food.flag===f.id))
    const meds=[...profile.meds]
    if(trial&&!meds.includes(trial)) meds.push(trial)
    const checked=engine.check(meds.map(id=>({id,key:id})),flags)
    const risks=checked.alerts.map(a=>({...a,foods:foods.filter(f=>a.type==='food'&&f.flag===a.b)}))
    return {cautions,extraCautions,risks,flags,unknown:checked.unknown.length,
      count:risks.length+cautions.length+extraCautions.length, trialKnown:!!trial&&profile.meds.includes(trial)}
  }
  // Round only when displaying a value. New drafts and saved records never share rows.
  function put(rows,id,g){
    if(!find(id)||!Number.isInteger(g)||g<0||g>5000) throw Error('请填写 1 至 5000 的整数克数')
    const index=rows.findIndex(x=>x.id===id)
    if(g===0){if(index!==-1)rows.splice(index,1);return}
    if(index===-1)rows.push({id,g})
    else rows[index]={id,g}
  }
  function proteinGoal(profile,day){return day.training&&profile.trainGoal?profile.trainGoal:profile.goal}
  root.MealKit={engine,groups,slots,find,emptyDay,empty,sample,totals,preview,assess,put,proteinGoal,item}
})(globalThis)
