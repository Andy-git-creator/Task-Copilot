import React from 'react'
import { Check, Trash2 } from 'lucide-react'

export function HomeworkList({items,onEdit,onToggle,onDelete,compact=false,empty='暂无课程作业'}) {
  return <div className={`homework-list ${compact?'compact':''}`}>{items.length?items.map(item=><div className="homework-row" key={item.id}>
    <button type="button" className={`task-check ${item.status==='done'?'checked':''}`} title={item.status==='done'?'标记未完成':'完成作业'} aria-label={`${item.status==='done'?'标记未完成':'完成作业'}：${item.title}`} onClick={()=>onToggle(item)}>{item.status==='done'&&<Check size={14}/>}</button>
    <button type="button" className="homework-content" onClick={()=>onEdit(item)}><strong className={item.status==='done'?'done':''}>{item.title}</strong><span>{item.course_name||'未关联课程'} · <time dateTime={item.due_at||undefined} className={item.status!=='done'&&item.due_at&&new Date(item.due_at)<new Date()?'overdue':''}>{item.due_at?new Date(item.due_at).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'未设置截止时间'}</time></span></button>
    {!compact&&onDelete&&<button type="button" className="icon-btn" title="删除作业" aria-label={`删除作业：${item.title}`} onClick={()=>onDelete(item)}><Trash2 size={16}/></button>}
  </div>):<div className="feature-small-empty">{empty}</div>}</div>
}
