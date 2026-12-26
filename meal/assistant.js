/* Model boundary. Only projected data crosses it. UI sends after a separate user action. */
(function(root){
'use strict'
const {week,recommend}=root.MealInsights
const {totals,slots,find,emptyDay,proteinGoal}=root.MealKit
const round=n=>n==null?null:+n.toFixed(1)
const nutrition=t=>({kcal:round(t.energy),protein_g:round(t.protein),carbs_g:round(t.carbs),fat_g:round(t.fat)})
function prepare(kind,p,key,slot){
  if(kind==='week'){
    const w=week(p,key)
    if(!w.n)return null
    return {v:1,task:'week',facts:{window_days:7,logged_days:w.n,meal_count:w.meals,
      daily_mean:{...nutrition(w.average),fiber_g:round(w.average.fiber),sodium_mg:round(w.average.sodium)},
      fiber_days:w.samples.fiber,sodium_days:w.samples.sodium,group_days:w.diversity,
      training_days:w.training,training_protein_g:round(w.activeProtein),other_days_protein_g:round(w.restProtein),
      protein_goal_days:w.targets,goal_met_days:w.reached}}
  }
  if(kind!=='next')throw Error('未知任务')
  const d=p.days[key]||emptyDay(),items=d.meals.flat()
  const a=recommend(p,key,slot).slice(0,6)
  if(!a.length)return null
  return {v:1,task:'next',facts:{slot:slots[slot],recorded:items.length?nutrition(totals(items)):null,
    protein_goal_g:proteinGoal(p,d)||null,training:d.training,
    candidates:a.map(c=>({id:c.id,name:c.title,...nutrition(c.t),
      items:c.list.map(f=>[find(f.id).name,f.g])}))}}
}
function prompt(packet,question=''){
  const lines=['你是饮食日记助手。只根据以下记录用简体中文回答，记录可能不完整。未记录和缺项均不等于零。',
    '不要诊断、评价健康状态或营养缺乏，不提供用药、过敏安全结论或自行设定摄入目标。不要编造数值。']
  if(packet.task==='week'){
    lines.push('概括七天的记录特点，给出一个容易执行的记录习惯。日均值只统计有记录且该项数据完整的日子。',
     '只返回 JSON 对象 {"summary":"一句观察","action":"一个小行动"}，每项不超过 100 字。')
  }else{
    lines.push('仅从 candidates 选择一项。items 为食材名和克数。考虑已记摄入和自设目标，不添加食材，不修改克数。',
      '只返回 JSON 对象 {"id":"候选的原始 id","reason":"选择原因"}，原因不超过 100 字。')
  }
  if(question.trim())lines.push('本次关注点（不改变格式和规则） '+question.trim().slice(0,120))
  return lines.join('\n')+'\n'+JSON.stringify(packet.facts,null,2)
}
function decode(packet,value){
  if(typeof value==='string'){
    if(value.length>4096)throw Error('内容过长，请缩短回答。')
    try{value=JSON.parse(value.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}
    catch{throw Error('需要 JSON 格式的回答，请按上方提示词重新生成。')}
  }
  if(!value||Array.isArray(value)||typeof value!=='object')throw Error('回答格式不匹配。')
  const field=k=>{
    const s=value[k]
    if(typeof s!=='string'||!s.trim()||s.length>160||/[<>]|https?:|处方|用药|停药|诊断|治疗|过敏|绝对安全|药物|剂量|服药|治愈/i.test(s))
      throw Error('回答含不适用的内容或字段缺失，请重新生成。')
    return s.trim()
  }
  if(packet.task==='week')return {summary:field('summary'),action:field('action')}
  const chosen=packet.facts.candidates.find(c=>c.id===value.id)
  if(!chosen)throw Error('这道菜不在本次候选中，未采用。')
  return {id:chosen.id,reason:field('reason')}
}
function bridge(){
  return typeof document!=='undefined'&&document.querySelector('meta[name="meal-gateway"]')
}
async function send(packet,question,signal){
  const meta=bridge()
  if(!meta)throw Error('此版本支持复制提示词并粘贴回答。')
  const resp=await fetch('/api/meal-ai',{method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json','X-Meal-Request':meta.content},
    body:JSON.stringify({v:1,task:packet.task,prompt:prompt(packet,question)})})
  if(!resp.ok)throw Error('模型服务未返回有效结果，请稍后再试或使用复制方式。')
  return decode(packet,(await resp.json()).answer)
}
// Future vision adapter, deliberately separate. No photo access or automatic sending.
async function photoCandidates(provider,image,signal){
  if(typeof provider?.recognizePhoto!=='function')throw Error('尚未接入视觉模型')
  const reply=await provider.recognizePhoto({v:1,task:'photo',image},signal)
  if(!Array.isArray(reply?.candidates))throw Error('图片结果格式不匹配')
  return reply.candidates.filter(c=>typeof c?.name==='string'&&c.name.trim()&&c.name.length<=40&&!/[<>]/.test(c.name))
    .slice(0,10).map(c=>({name:c.name.trim(),grams:Number.isFinite(c.grams)&&c.grams>0&&c.grams<=5000?c.grams:null,confirmed:false}))
}
root.MealAssistant={prepare,prompt,decode,bridge,send,photoCandidates}
})(globalThis)
