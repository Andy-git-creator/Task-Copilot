import React, { useEffect, useState } from 'react'
import { ArrowRight, Clock3, Edit3, GraduationCap, Plus, Trash2 } from 'lucide-react'
import { request } from './client'
import './exams.css'

const localInput = value => {
  if (!value) return ''
  const date = new Date(value)
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}T${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`
}
const examDate = value => new Date(value).toLocaleString('zh-CN', { month:'long', day:'numeric', hour:'2-digit', minute:'2-digit', hour12:false })

export function selectNextExam(exams, now) {
  return exams.filter(exam => new Date(exam.end_at) > now)
    .sort((a,b) => new Date(a.start_at)-new Date(b.start_at))[0]
}

export function examCountdown(exam, now) {
  const started = new Date(exam.start_at) <= now
  const seconds = Math.max(0, Math.ceil((new Date(started ? exam.end_at : exam.start_at)-now)/1000))
  const days = Math.floor(seconds/86400)
  const hours = String(Math.floor(seconds%86400/3600)).padStart(2,'0')
  const minutes = String(Math.floor(seconds%3600/60)).padStart(2,'0')
  const remainder = String(seconds%60).padStart(2,'0')
  return `${started ? '距结束' : '距开考'} ${days ? `${days}天 ` : ''}${hours}:${minutes}:${remainder}`
}

export function UpcomingSchedule({ exams=[], nextClass, now, onOpen }) {
  const exam = selectNextExam(exams, now)
  const classText = nextClass ? `${nextClass.name} · ${nextClass.date} ${nextClass.start_time} · ${nextClass.location||'地点待定'}` : '近期暂无课程'
  if (!exam) return <section className="panel mini-panel"><div className="mini-icon"><Clock3 size={20}/></div><div><h3>下一节课</h3><p>{classText}</p></div><button className="mini-arrow" onClick={onOpen} aria-label="打开我的课程"><ArrowRight size={18}/></button></section>
  const started = new Date(exam.start_at) <= now
  return <section className="panel upcoming-panel" aria-label="考试与课程安排">
    <button type="button" className="upcoming-item upcoming-exam" onClick={onOpen}>
      <span className="upcoming-heading"><GraduationCap size={18}/><span>下一场考试</span><ArrowRight size={15}/></span>
      <strong className="upcoming-name">{exam.course_name}</strong>
      <span className="upcoming-meta">{exam.name}{started ? ' · 进行中' : ''} · {examDate(exam.start_at)}</span>
      <span className="exam-countdown">{examCountdown(exam, now)}</span>
      {exam.location && <span className="upcoming-meta">{exam.location}</span>}
    </button>
    <button type="button" className="upcoming-item" onClick={onOpen}>
      <span className="upcoming-heading"><Clock3 size={18}/><span>下一节课</span><ArrowRight size={15}/></span>
      {nextClass ? <><strong className="upcoming-name">{nextClass.name}</strong><span className="upcoming-meta">{examDate(`${nextClass.date}T${nextClass.start_time}:00`)}</span><span className="upcoming-meta">{nextClass.location||'地点待定'}</span></> : <span className="upcoming-meta">近期暂无课程</span>}
    </button>
  </section>
}

export function CourseExams({ courseId, courseLocation='', onChanged }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    setLoading(true); setItems([]); setEditor(null); setError('')
    request(`courses/${courseId}/exams`).then(rows => { if (active) setItems(rows) })
      .catch(e => { if (active) setError(e.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [courseId])
  const edit = item => { setError(''); setEditor(item || { name:'考试', start_at:'', end_at:'', location:courseLocation }) }
  async function save(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      const saved = await request(`courses/${courseId}/exams${editor.id ? `/${editor.id}` : ''}`, {
        method:editor.id ? 'PATCH' : 'POST', body:JSON.stringify({ name:editor.name.trim()||'考试', start_at:new Date(editor.start_at).toISOString(), end_at:new Date(editor.end_at).toISOString(), location:editor.location.trim() }),
      })
      setItems(rows => [...rows.filter(row => row.id!==saved.id), saved].sort((a,b) => new Date(a.start_at)-new Date(b.start_at)))
      setEditor(null); onChanged?.()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  async function remove(item) {
    if (busy || !window.confirm(`删除「${item.name}」的考试安排？`)) return
    setBusy(true); setError('')
    try {
      await request(`courses/${courseId}/exams/${item.id}`, { method:'DELETE' })
      setItems(rows => rows.filter(row => row.id!==item.id))
      if (editor?.id===item.id) setEditor(null)
      onChanged?.()
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  function updateStart(value) {
    const start = new Date(value)
    const duration = editor.start_at && editor.end_at ? new Date(editor.end_at)-new Date(editor.start_at) : 7200000
    setEditor({ ...editor, start_at:value, end_at:Number.isNaN(start.getTime()) ? '' : localInput(new Date(start.getTime()+Math.max(60000,duration))) })
  }
  return <section className="course-exams">
    <div className="panel-head"><h3>考试安排</h3>{!editor && <button type="button" className="text-link" disabled={busy||loading} onClick={()=>edit()}><Plus size={14}/>添加考试</button>}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {loading ? <div className="exam-empty">正在加载考试…</div> : items.length ? <div className="course-exam-list">{items.map(item => <div className="course-exam-row" key={item.id}>
      <div><strong>{item.name}<span className="exam-state">{new Date(item.end_at)<=new Date() ? '已结束' : new Date(item.start_at)<=new Date() ? '进行中' : ''}</span></strong><p>{examDate(item.start_at)} — {new Date(item.end_at).toLocaleDateString()===new Date(item.start_at).toLocaleDateString() ? new Date(item.end_at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}) : examDate(item.end_at)}</p>{item.location && <p>{item.location}</p>}</div>
      <button type="button" className="feature-icon-btn" title="编辑考试" aria-label={`编辑${item.name}`} disabled={busy} onClick={()=>edit({...item,start_at:localInput(item.start_at),end_at:localInput(item.end_at)})}><Edit3 size={15}/></button>
      <button type="button" className="feature-icon-btn" title="删除考试" aria-label={`删除${item.name}`} disabled={busy} onClick={()=>remove(item)}><Trash2 size={15}/></button>
    </div>)}</div> : !editor && <div className="exam-empty">暂无考试安排</div>}
    {editor && <form className="exam-form" onSubmit={save}>
      <label>考试名称<input maxLength={120} value={editor.name} placeholder="例如：期中考试" disabled={busy} onChange={e=>setEditor({...editor,name:e.target.value})}/></label>
      <div className="form-grid"><label>开始时间<input type="datetime-local" required value={editor.start_at} disabled={busy} onChange={e=>updateStart(e.target.value)}/></label><label>结束时间<input type="datetime-local" required min={editor.start_at||undefined} value={editor.end_at} disabled={busy} onChange={e=>setEditor({...editor,end_at:e.target.value})}/></label></div>
      <label>考试地点<input maxLength={200} value={editor.location} placeholder="选填" disabled={busy} onChange={e=>setEditor({...editor,location:e.target.value})}/></label>
      <div className="modal-actions"><button type="button" className="secondary-btn" disabled={busy} onClick={()=>{setEditor(null);setError('')}}>取消</button><button className="primary-btn" type="submit" disabled={busy}>{busy ? '保存中…' : '保存考试'}</button></div>
    </form>}
  </section>
}
