const test=require('node:test')
const assert=require('node:assert/strict')
global.window=global
require('../web/data.js')
require('../web/engine.js')
require('../meal/foods.js')
require('../meal/core.js')
const {empty,emptyDay,item,assess,totals,groups,preview,put,sample,proteinGoal}=MealKit
const sum=arr=>arr.reduce((x,y)=>x+y,0)
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
test('52 种食物的来源、份量、标签及营养字段可解析',()=>{
  assert.equal(new Set(FOODS.map(f=>f.id)).size,52)
  for(const f of FOODS){
    assert.match(f.id,/^\d+$/)
    assert.ok(f.name&&f.description&&f.unit)
    assert.equal(f.values.length,6)
    assert.ok(f.values.every((v,i)=>v===null?i===4:Number.isFinite(v)&&v>=0))
    if(f.flag) assert.ok(MED_DATA.foods.some(x=>x.id===f.flag))
    const t=totals([item(f.id)])
    assert.equal(t.plate.length,1)
    assert.equal(t.plate[0].pct,100)
    assert.equal(sum(t.pct),t.carbs+t.protein+t.fat?100:0)
  }
})
test('按克折算，在汇总后计算三大营养素占比',()=>{
  const t=totals([item(171477,50),item(171477,75)])
  near(t.energy,165*1.25)
  near(t.protein,31.02*1.25)
  near(t.sodium,74*1.25)
  assert.deepEqual(t.pct,[0,79,21])
  assert.deepEqual(t.present,['肉蛋鱼'])
})
test('空记录和水都不会凭空产生热量或增加品类',()=>{
  for(const list of [[],[item(173647)]]){
    const v=totals(list)
    assert.equal(v.energy,0)
    assert.deepEqual(v.pct,[0,0,0])
    assert.deepEqual(v.absent,groups)
  }
})
test('食物克数占比与供能占比分离，饮品和其他项计入总重量',()=>{
  const v=totals([item(171477,50),item(171477,50),item(169757,150),item(173647,50)])
  assert.deepEqual(v.plate.map(x=>[x.name,x.g,x.pct]),[['主食',150,50],['肉蛋鱼',100,33],['饮品',50,17]])
  assert.equal(sum(v.pct),100)
})
test('纤维缺失标记保留，空值不视为已知零',()=>{
  assert.deepEqual(FOODS.filter(f=>f.values[4]===null).map(f=>f.id).sort(),['167774','175180'])
  const t=totals([item(167774),item(171688)])
  assert.ok(t.missing.has(4)&&t.fiber>0)
})
test('单种食物改量、清空与输入边界',()=>{
  const r=[]
  put(r,'171477',1);put(r,'171477',5000)
  assert.deepEqual(r,[item(171477,5000)])
  for(const g of [-1,1.5,NaN,5001,'50'])assert.throws(()=>put(r,'171477',g))
  assert.throws(()=>put(r,'unknown',5))
  assert.throws(()=>totals([item(171477,0)]))
  put(r,'171477',0)
  assert.deepEqual(r,[])
})
test('示例两餐的独立基准及全天预估，编辑避免重复相加',()=>{
  const d=sample('today').days.today
  const v=totals(d.meals.flat())
  near(v.energy,975.35);near(v.protein,54.5285)
  assert.deepEqual(v.pct,[43,22,35])
  assert.deepEqual(v.absent,['水果'])
  const p=preview(d,{list:[item(171688)],edit:false})
  assert.deepEqual(p.absent,[])
  const q=preview(d,{list:d.meals[1],edit:true,slot:1})
  near(q.energy,v.energy)
  assert.deepEqual(d,sample('today').days.today)
})
test('忌口与药食双提醒，去重后仍可定位食物',()=>{
  const p=sample('today')
  p.excluded.push('173806')
  const a=assess([item(173806),item(167774),item(173806)],p,['grapefruit'])
  assert.equal(a.count,2)
  assert.deepEqual(a.cautions[0].reasons,['花生','单独忌口'])
  assert.equal(a.risks[0].id,'sim-grape')
  assert.equal(a.risks[0].foods[0].id,'167774')
  assert.equal(assess([item(173806),item(167774)],empty()).count,0)
})
test('少量食物和附加选择都能触发，附加选择本身不重复计数',()=>{
  const p={...empty(),avoid:['酒精'],meds:['metronidazole']}
  const a=assess([],p,['alcohol'])
  assert.equal(a.extraCautions.length,1)
  assert.equal(a.risks[0].id,'metro-alc')
  assert.equal(assess([item(168746,1)],p,['alcohol']).count,2)
  assert.equal(assess([item(168463),item(169967)],{...empty(),meds:['warfarin']}).risks[0].id,'war-greens')
})
test('未设置常用药、临时试查、成分重复与重复录入',()=>{
  const p={...empty(),meds:['ganmaoling']}
  assert.ok(assess([],p,[],'tylenol').risks.some(r=>r.type==='duplicate'))
  assert.equal(assess([],p,[],'ganmaoling').trialKnown,true)
  assert.deepEqual(p.meds,['ganmaoling'])
  assert.equal(assess([],{...empty(),meds:['simvastatin']},[],'clarithromycin').count,1)
  assert.equal(assess([item(167774)],empty()).count,0)
})
test('训练日按日期区分，目标选填且不会改写个人资料',()=>{
  const d=emptyDay(),p=empty()
  assert.equal(proteinGoal(p,d),0)
  p.goal=70;d.training=true
  assert.equal(proteinGoal(p,d),70)
  p.trainGoal=95
  assert.equal(proteinGoal(p,d),95)
  assert.equal(proteinGoal(p,emptyDay()),70)
  assert.equal(proteinGoal(empty(),d),0)
})
