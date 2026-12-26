const test=require('node:test'), assert=require('node:assert/strict')
global.window=global
for(const f of ['web/data','web/engine','meal/foods','meal/core','meal/insights','meal/assistant'])require('../'+f)
const {item,empty,emptyDay,sample,assess}=MealKit
const {week,shift,nextSlot,recommend,seedExample}=MealInsights
const {prepare,decode,prompt,photoCandidates}=MealAssistant
const end='2026-01-03'
test('滚动七天跨月与闰年，区间两侧记录不纳入，只有水也算记过',()=>{
  const p=empty()
  assert.equal(shift('2024-03-01',-1),'2024-02-29')
  assert.equal(shift(end,-6),'2025-12-28')
  assert.equal(week(p,end).average.energy,null)
  assert.equal(prepare('week',p,end),null)
  for(const n of [-7,-6,-3,1]){
    const d=p.days[shift(end,n)]=emptyDay()
    d.meals[1]=[item(n===-3?173647:171477,100)]
  }
  const w=week(p,end)
  assert.equal(w.n,2)
  assert.equal(w.average.energy,82.5)
  assert.equal(w.diversity.find(x=>x.name==='肉蛋鱼').days,1)
})
test('纤维缺项按整天排除，训练日的自定目标各自计算',()=>{
  const p=empty()
  p.goal=30;p.trainGoal=90
  const a=p.days[end]=emptyDay(),b=p.days[shift(end,-1)]=emptyDay()
  a.meals[0]=[item(171477)]
  b.meals[1]=[item(175180),item(171688)]
  b.training=true
  const w=week(p,end)
  assert.equal(w.samples.fiber,1)
  assert.equal(w.average.fiber,0)
  assert.equal(w.samples.energy,2)
  assert.equal(w.reached,1)
  assert.equal(w.targets,2)
  assert.equal(w.training,1)
  assert.equal(w.restProtein,31.02)
  delete p.days[end]
  assert.equal(week(p,end).average.fiber,null)
})
test('演示周报隔离，不修改今天和空白日记，示例在原 975 千卡基础上展示',()=>{
  const p=sample(end),d=JSON.stringify(p.days[end])
  seedExample(p,end)
  assert.equal(week(p,end).n,6)
  assert.equal(week(empty(),end).n,0)
  assert.equal(JSON.stringify(p.days[end]),d)
  assert.equal(nextSlot(p.days[end]),2)
})
test('推荐结果按忌口、单个排除和饮食规则过滤，允许无可选餐品',()=>{
  const p=empty()
  p.meds=['warfarin']
  p.avoid=['乳制品','蛋','鱼']
  p.excluded=['171477']
  for(let slot=0;slot<4;slot++){
    const list=recommend(p,end,slot)
    assert.ok(list.length)
    for(const r of list){
      assert.equal(assess(r.list,p).count,0)
      assert.equal(r.list.some(x=>MealKit.find(x.id).flag==='greens'),false)
    }
  }
  p.excluded=FOODS.map(x=>x.id)
  assert.deepEqual(recommend(p,end,2),[])
  assert.equal(prepare('next',p,end,2),null)
})
test('已有药药提醒不屏蔽所有候选，试搭仍有提醒',()=>{
  const p=sample(end)
  p.meds.push('clarithromycin')
  const rows=recommend(p,end,1)[0].list
  assert.ok(assess(rows,p).risks.length)
})
test('模型只收到必要摘要，不包含原始历史、忌口、药名与日期',()=>{
  const p=seedExample(sample(end),end)
  for(const task of ['next','week']){
    const msg=prompt(prepare(task,p,end,2),'多些蔬菜')
    assert.match(msg,/多些蔬菜/)
    assert.doesNotMatch(msg,/simvastatin|辛伐他汀|花生|excluded|avoid|2026-01-|days":\s*\{/)
  }
})
test('拒绝越界候选、治疗内容和 HTML，保留合法 JSON 回复',()=>{
  const p=sample(end),q=prepare('next',p,end,2),id=q.facts.candidates[0].id
  assert.deepEqual(decode(q,JSON.stringify({id,reason:'有蔬菜。',energy:1})),{id,reason:'有蔬菜。'})
  assert.throws(()=>decode(q,{id:'not-allowed',reason:'abc'}))
  for (const s of ['<img src="x">','请停药','', 'a'.repeat(200)])assert.throws(()=>decode(q,{id,reason:s}))
  const w=prepare('week',p,end)
  assert.throws(()=>decode(w,'not-json'))
  assert.deepEqual(decode(w,'```json\n{"summary":"少记了几天","action":"记一次早餐"}\n```'),{summary:'少记了几天',action:'记一次早餐'})
})
test('视觉适配入口只返回未确认的候选，不保存照片或写入日记',async()=>{
  await assert.rejects(photoCandidates(null,{}))
  const test={recognizePhoto:async()=>({candidates:[{name:'米饭',grams:150,confirmed:true},{name:'<b>'}]})}
  assert.deepEqual(await photoCandidates(test,{}),[{name:'米饭',grams:150,confirmed:false}])
})
