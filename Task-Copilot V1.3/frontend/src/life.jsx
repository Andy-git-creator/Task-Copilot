import React, { useEffect, useState } from 'react'
import { BookOpen, Coffee, Dumbbell, Edit3, Plus, Trash2, X } from 'lucide-react'
import { request } from './features'
import './life.css'
import { useDialog } from './ui'

const config = {
  diary: { title:'日记手札', subtitle:'留一页给自己，记录今天的心情与故事。', icon:BookOpen, placeholder:'今天想记住什么？' },
  exercise: { title:'运动记录', subtitle:'记录每一次活动，慢慢积累更好的状态。', icon:Dumbbell, placeholder:'例如：慢跑、瑜伽、力量训练' },
  coffee: { title:'咖啡时光', subtitle:'记下一杯咖啡，也记下片刻的生活。', icon:Coffee, placeholder:'例如：拿铁 · 街角咖啡馆' },
}
const today = () => { const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }

export function LifePage({kind}) {
  const c=config[kind], Icon=c.icon
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[dialog,setDialog]=useState(null),[saving,setSaving]=useState(false)
  useDialog(Boolean(dialog),()=>setDialog(null))
  async function load(){setRows(await request(`life/${kind}`))}
  useEffect(()=>{
    let live=true
    setLoading(true)
    request(`life/${kind}`).then(data=>{if(live)setRows(data)}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setLoading(false)})
    return ()=>{live=false}
  },[kind])
  async function save(values){setSaving(true);try{await request(dialog.id?`life/${kind}/${dialog.id}`:`life/${kind}`,{method:dialog.id?'PATCH':'POST',body:JSON.stringify(values)});await load();setDialog(null);setError('')}catch(e){setError(e.message)}finally{setSaving(false)}}
  async function remove(row){if(!window.confirm(`删除「${row.title}」？`))return;try{await request(`life/${kind}/${row.id}`,{method:'DELETE'});await load();setError('')}catch(e){setError(e.message)}}
  const month=today().slice(0,7), recent=rows.filter(r=>r.date.startsWith(month))
  return <div className="life-page"><div className="page-heading"><div className="page-title"><h1 title={kind==='diary'?'创建或编辑日记。':kind==='exercise'?'记录运动项目、分钟数和随手记。':'记录咖啡名称、评分和品尝感受。'}>{c.title}</h1></div>{!loading&&<div className="life-actions"><button className="primary-btn" onClick={()=>{setError('');setDialog({})}}><Plus size={17}/>{kind==='diary'?'写日记':kind==='exercise'?'记录运动':'记录咖啡'}</button></div>}</div>
    {error&&<div className="feature-error">{error}</div>}
    {loading?<div className="panel life-empty">正在读取记录…</div>:<>
      <div className={`life-summary ${kind==='diary'?'diary-summary':''}`}><section className="panel"><span>全部记录</span><strong>{rows.length}<small>{kind==='diary'?'篇':kind==='coffee'?'杯':'次'}</small></strong></section><section className="panel"><span>本月记录</span><strong>{recent.length}<small>{kind==='diary'?'篇':kind==='coffee'?'杯':'次'}</small></strong></section>{kind!=='diary'&&<section className="panel"><span>{kind==='exercise'?'本月运动时长':'平均评分'}</span><strong>{kind==='exercise'?recent.reduce((n,r)=>n+r.minutes,0):(rows.length?(rows.reduce((n,r)=>n+r.rating,0)/rows.length).toFixed(1):'—')}<small>{kind==='exercise'?'分钟':kind==='coffee'?' / 5':''}</small></strong></section>}</div>
      {rows.length?<div className="life-grid">{rows.map(row=><article className="panel life-card" key={row.id}><div className="life-card-head"><span className="life-mark"><Icon size={20}/></span><span>{row.date}</span><div><button className="feature-icon-btn" title="编辑记录" onClick={()=>{setError('');setDialog(row)}}><Edit3 size={16}/></button><button className="feature-icon-btn" title="删除记录" onClick={()=>remove(row)}><Trash2 size={16}/></button></div></div><h3>{row.title}</h3>{kind!=='diary'&&<div className="life-tag">{kind==='exercise'?`${row.minutes} 分钟`:'★'.repeat(row.rating)+'☆'.repeat(5-row.rating)}</div>}{row.notes&&<p>{row.notes}</p>}</article>)}</div>:<section className="panel life-empty"><Icon size={32}/><h3>暂无记录</h3><button className="primary-btn" onClick={()=>setDialog({})}><Plus size={16}/>新增记录</button></section>}
    </>}
    {dialog&&<div className="modal-backdrop"><div className="modal life-modal" role="dialog" aria-modal="true"><div className="modal-header"><h2>{dialog.id?'编辑记录':'新增记录'}</h2><button className="feature-icon-btn" onClick={()=>setDialog(null)} aria-label="关闭"><X size={20}/></button></div>{<EntryForm kind={kind} initial={dialog} saving={saving} error={error} onSave={save} onClose={()=>setDialog(null)}/>}</div></div>}
  </div>
}

function EntryForm({kind,initial,saving,error,onSave,onClose}) {
  const [values,setValues]=useState({date:today(),title:'',notes:'',minutes:30,rating:3,...initial})
  const change=(key,value)=>setValues(v=>({...v,[key]:value}))
  return <form onSubmit={e=>{e.preventDefault();onSave(values)}}><label>日期<input type="date" required value={values.date} onChange={e=>change('date',e.target.value)}/></label><label>{kind==='diary'?'标题':kind==='exercise'?'运动项目':'咖啡名称 / 店铺'}<input required maxLength={120} placeholder={config[kind].placeholder} value={values.title} onChange={e=>change('title',e.target.value)}/></label>{kind==='exercise'&&<label>时长（分钟）<input type="number" min="1" max="1440" required value={values.minutes} onChange={e=>change('minutes',e.target.value)}/></label>}{kind==='coffee'&&<label>评分<select value={values.rating} onChange={e=>change('rating',e.target.value)}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{'★'.repeat(n)}</option>)}</select></label>}<label>{kind==='diary'?'正文':'随手记'}<textarea rows={kind==='diary'?10:4} maxLength={20000} value={values.notes} onChange={e=>change('notes',e.target.value)} placeholder={kind==='diary'?'写下今天的故事…':'感受、体验或其他想记录的细节…'}/></label>{error&&<p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-btn" onClick={onClose}>取消</button><button className="primary-btn" disabled={saving}>{saving?'正在保存…':'保存记录'}</button></div></form>
}
