import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, LoaderCircle, Send, Sparkles, X } from 'lucide-react'
import { request } from './client'
import { useDialog } from './ui'
import './ai.css'

const kinds = {general:'普通任务',homework:'课程作业',exam:'考试复习',project:'项目任务'}
const priorities = {low:'低',medium:'普通',high:'高',urgent:'紧急'}
const localDate = value => value ? new Date(value).toLocaleString('sv-SE').replace(' ','T').slice(0,16) : ''

export function AIConfigPanel({onChange}) {
  const [config,setConfig]=useState(null),[base,setBase]=useState(''),[model,setModel]=useState(''),[key,setKey]=useState(''),[clearKey,setClearKey]=useState(false)
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
  useEffect(()=>{request('ai/config').then(v=>{setConfig(v);setBase(v.base_url);setModel(v.model)}).catch(e=>setError(e.message))},[])
  async function persist(extra={}) {
    const patch={base_url:base.trim(),model:model.trim(),...(key.trim()?{api_key:key.trim()}:{}),...(clearKey?{clear_key:true,enabled:false}:{}),...extra}
    const values=await request('ai/config',{method:'PATCH',body:JSON.stringify(patch)})
    setConfig(values);setKey('');setClearKey(false);onChange?.(values)
    return values
  }
  async function toggle() {
    setBusy(true);setError('');setMessage('')
    try {
      if(config?.enabled){const values=await request('ai/config',{method:'PATCH',body:'{"enabled":false}'});setConfig(values);onChange?.(values)}
      else await persist({enabled:true})
      setMessage(config?.enabled?'AI 助手已关闭':'AI 助手已开启')
    }
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  async function save(test=false) {
    setBusy(true);setError('');setMessage('')
    try { await persist(); if(test){const result=await request('ai/test',{method:'POST',body:'{}'});setMessage(result.message)}else setMessage('AI 配置已保存') }
    catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <section className="panel settings-group ai-config"><div className="panel-head"><h3><Sparkles size={17}/> AI 助手</h3><button type="button" className={`switch ${config?.enabled?'on':''}`} role="switch" aria-label="开启 AI 助手" aria-checked={Boolean(config?.enabled)} title={config?.enabled?'关闭 AI 助手':'开启 AI 助手'} disabled={busy||!config||clearKey} onClick={toggle}><span/></button></div>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <details className="settings-disclosure ai-config-disclosure"><summary>API 配置 <ChevronRight size={16}/></summary>
    {!config&&!error?<p className="ai-loading">正在读取 AI 配置…</p>:<form className="ai-config-form" onSubmit={e=>{e.preventDefault();save()}}>
      <label>API 地址<input type="url" autoComplete="off" required value={base} onChange={e=>setBase(e.target.value)} placeholder="https://api.openai.com/v1" disabled={busy}/></label>
      <label title="填写服务商提供的准确模型 ID，需支持 Chat Completions 文本对话。">模型名称<input required maxLength={200} autoComplete="off" value={model} onChange={e=>setModel(e.target.value)} placeholder="填写服务商提供的模型 ID" disabled={busy}/></label>
      <label title="密钥只保存在当前电脑，保存后不再回传界面。">API 密钥<input type="password" autoComplete="new-password" value={key} onChange={e=>setKey(e.target.value)} placeholder={config?.has_key?'密钥已保存，留空保留':'粘贴 API Key；本地服务可留空'} disabled={busy||clearKey}/></label>
      {config?.has_key&&<label className="ai-inline-check"><input type="checkbox" checked={clearKey} onChange={e=>setClearKey(e.target.checked)} disabled={busy}/>删除已保存密钥并关闭 AI 助手</label>}
      <details className="ai-config-help"><summary>如何配置 <ChevronDown size={14}/></summary><ol><li>在服务商控制台创建 API Key，并查看模型 ID。</li><li>填写兼容 Chat Completions 的 API 基础地址和模型。</li><li>点击“测试连接”，成功后开启本区域的 AI 助手开关。</li></ol><p>测试连接只发送一条测试消息。密钥由 Windows 账户加密；更换 API 地址时请重新填写密钥。</p></details>
      <div className="ai-config-actions"><span role="status">{message}</span><button type="button" className="secondary-btn" disabled={busy||!base.trim()||!model.trim()} onClick={()=>save(true)}>{busy?<LoaderCircle className="ai-spin" size={15}/>:null}测试连接</button><button className="primary-btn" disabled={busy}>保存配置</button></div>
    </form>}
    </details>
  </section>
}

export function AIAssistantModal({config,mode='create',target,onClose,onSaved,onSettings}) {
  useDialog(true,onClose)
  const [prompt,setPrompt]=useState(mode==='split'?'将这项事项拆解为具体、可执行的小步骤。':''),[courses,setCourses]=useState([]),[subtasks,setSubtasks]=useState([])
  const [includeCourses,setIncludeCourses]=useState(false),[contextReady,setContextReady]=useState(false),[draft,setDraft]=useState(null),[items,setItems]=useState([])
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null)
  const alive=useRef(true)
  useEffect(()=>{alive.current=true;Promise.all([request('courses'),mode==='split'?request(`tasks/${target.id}/subtasks`):Promise.resolve([])]).then(([cs,ss])=>{if(alive.current){setCourses(cs);setSubtasks(ss);setContextReady(true)}}).catch(e=>{if(alive.current)setError(e.message)});return()=>{alive.current=false}},[])
  async function generate() {
    setBusy(true);setError('')
    try { const value=await request('ai/preview',{method:'POST',body:JSON.stringify({mode,prompt,task_id:target?.id,include_courses:includeCourses})});if(alive.current){setDraft(value);setItems(value.items.map(item=>({...item,selected:true})))}}
    catch(e){if(alive.current)setError(e.message)}finally{if(alive.current)setBusy(false)}
  }
  async function apply() {
    setBusy(true);setError('')
    try { const value=await request('ai/apply',{method:'POST',body:JSON.stringify({draft_id:draft.draft_id,items:items.filter(i=>i.selected).map(({selected,...item})=>item)})});if(alive.current){setResult(value);onSaved?.(value)}}
    catch(e){if(alive.current)setError(e.message)}finally{if(alive.current)setBusy(false)}
  }
  const update=(index,patch)=>setItems(current=>current.map((item,i)=>i===index?{...item,...patch}:item))
  let destination=config.base_url
  try {destination=new URL(config.base_url).host}catch{}
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><div className="modal ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-title"><div className="modal-header"><h2 id="ai-title"><Sparkles size={20}/>{mode==='split'?'AI 拆解':'AI 助手'}</h2><button className="icon-btn" aria-label="关闭" onClick={onClose}><X size={21}/></button></div><div className="ai-body">
    {error&&<p className="form-error" role="alert">{error}</p>}
    {result?<div className="ai-success"><Sparkles size={32}/><h3>已保存 {result.count} {mode==='split'?'个子任务':'个事项'}</h3><p>{mode==='split'?'可在原事项中查看新步骤。':result.has_homework?'课程作业已放入“我的课程”，其他事项在“我的任务”。':'可在“我的任务”中查看。'}</p><button className="primary-btn" onClick={onClose}>完成</button></div>:
    !config.enabled?<div className="ai-success"><h3>AI 助手尚未开启</h3><p>在设置中填写 API 配置并开启 AI 助手。</p><button className="primary-btn" onClick={onSettings}>前往设置</button></div>:
    !config.base_url||!config.model?<div className="ai-success"><h3>先配置 AI 服务</h3><button className="primary-btn" onClick={onSettings}>前往设置</button></div>:
    !draft?<>
      {target&&<div className="ai-target"><strong>{target.title}</strong>{target.due_at&&<time>{new Date(target.due_at).toLocaleString('zh-CN')}</time>}</div>}
      <label className="ai-prompt-label">{mode==='split'?'拆解要求':'想安排什么？'}<textarea autoFocus maxLength={3000} rows={4} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={busy} placeholder="例如：下周三晚上十点交物理作业，明天下午四点整理项目资料"/></label>
      {mode==='create'&&courses.length>0&&<label className="ai-inline-check"><input type="checkbox" checked={includeCourses} onChange={e=>setIncludeCourses(e.target.checked)} disabled={busy}/>发送课程名称，帮助匹配课程作业</label>}
      <details className="ai-send-preview" open><summary>发送内容与目的地 <ChevronDown size={14}/></summary><p>{destination} · {config.model}</p><p>发送上方输入的文字和当前日期时间。</p>{mode==='create'&&includeCourses&&<p>课程：{courses.map(c=>c.name).join('、')}</p>}{mode==='split'&&<><p>所选事项：{target.title}{target.description&&`；${target.description}`}{target.due_at&&`；截止 ${new Date(target.due_at).toLocaleString('zh-CN')}`}</p>{subtasks.length>0&&<p>已有步骤：{subtasks.map(s=>s.title).join('、')}</p>}</>}</details>
      <div className="ai-actions"><button className="secondary-btn" disabled={busy} onClick={onClose}>取消</button><button className="primary-btn" disabled={busy||!prompt.trim()||!contextReady} onClick={generate}>{busy?<LoaderCircle className="ai-spin" size={16}/>:<Send size={16}/>} {busy?'正在生成…':'发送并生成草稿'}</button></div>
    </>:<>
      <div className="ai-draft-heading"><h3>确认草稿</h3><span>可修改或取消勾选</span></div>
      <div className="ai-draft-list">{items.map((item,index)=><div className={`ai-draft-item ${item.selected?'':'unselected'}`} key={index}><label className="ai-item-title"><input type="checkbox" aria-label={`保存第 ${index+1} 项`} checked={item.selected} disabled={busy} onChange={e=>update(index,{selected:e.target.checked})}/><input aria-label={`第 ${index+1} 项标题`} maxLength={120} value={item.title} disabled={busy} onChange={e=>update(index,{title:e.target.value})}/></label>{mode==='create'&&<><div className="ai-draft-fields"><label>类型<select value={item.kind} disabled={busy} onChange={e=>update(index,{kind:e.target.value,course_id:null})}>{Object.entries(kinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>优先级<select value={item.priority} disabled={busy} onChange={e=>update(index,{priority:e.target.value})}>{Object.entries(priorities).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>截止时间<input type="datetime-local" value={localDate(item.due_at)} disabled={busy} onChange={e=>update(index,{due_at:e.target.value?new Date(e.target.value).toISOString():null})}/></label></div>{item.kind==='homework'&&<label className="ai-course-select">关联课程<select disabled={busy} value={item.course_id||''} onChange={e=>update(index,{course_id:e.target.value||null})}><option value="">未关联课程</option>{courses.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}{item.description&&<label className="ai-course-select">说明<textarea maxLength={1000} disabled={busy} value={item.description} onChange={e=>update(index,{description:e.target.value})}/></label>}</>}</div>)}</div>
      <div className="ai-actions"><button className="secondary-btn" disabled={busy} onClick={()=>{setDraft(null);setError('')}}>返回修改需求</button><button className="primary-btn" disabled={busy||!items.some(i=>i.selected)||items.some(i=>i.selected&&!i.title.trim())} onClick={apply}>{busy?'正在保存…':`确认保存 ${items.filter(i=>i.selected).length} 项`}</button></div>
    </>}
  </div></div></div>
}
