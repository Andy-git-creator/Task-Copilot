import React from 'react'
import './timetable.css'

const minutes = value => { const [hour,minute] = value.split(':').map(Number); return hour*60+minute }
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const hourLabel = value => `${String(Math.floor(value/60)).padStart(2,'0')}:00`
const weekdays = ['周日','周一','周二','周三','周四','周五','周六']
const SCALE = 1.6

export function timeRange(items) {
  return {
    start:Math.floor(Math.min(480,...items.map(item=>minutes(item.start_time)))/60)*60,
    end:Math.ceil(Math.max(1200,...items.map(item=>minutes(item.end_time)))/60)*60,
  }
}

export function layoutCourses(items) {
  const sorted = items.map(item=>({item,start:minutes(item.start_time),end:minutes(item.end_time)}))
    .sort((a,b)=>a.start-b.start||b.end-a.end)
  const result = []
  let group = [], laneEnds = [], groupEnd = -1
  const flush = () => { group.forEach(item=>result.push({...item,columns:laneEnds.length})); group=[];laneEnds=[] }
  for (const entry of sorted) {
    if (entry.start>=groupEnd) flush()
    let lane = laneEnds.findIndex(end=>end<=entry.start)
    if (lane<0) lane=laneEnds.length
    laneEnds[lane]=entry.end
    group.push({...entry,lane})
    groupEnd=Math.max(groupEnd,entry.end)
  }
  flush()
  return result
}

export function Timetable({startDate,dayCount,occurrences,onSelect,Details}) {
  const days = Array.from({length:dayCount},(_,index)=>new Date(startDate.getFullYear(),startDate.getMonth(),startDate.getDate()+index))
  const keys = new Set(days.map(dateKey))
  const visible = occurrences.filter(item=>keys.has(item.date))
  const range = timeRange(visible)
  const height = (range.end-range.start)*SCALE
  const hours = Array.from({length:(range.end-range.start)/60+1},(_,index)=>range.start+index*60)
  const today = dateKey(new Date())
  return <div className="timetable-scroll" role="region" aria-label={dayCount===1?'今日课程时间表':'每周课程时间表'} tabIndex={0}>
    <div className={`schedule-grid timetable-grid ${dayCount===1?'timetable-single':''}`} style={{'--day-count':dayCount,'--hour-height':`${60*SCALE}px`}}>
      <div className="timetable-corner">时间</div>
      {days.map(day=><div key={dateKey(day)} className={`timetable-head ${dateKey(day)===today?'is-today':''}`}><strong>{weekdays[day.getDay()]}</strong><span>{day.getMonth()+1}/{day.getDate()}</span></div>)}
      <div className="timetable-axis" style={{height}}>{hours.map(hour=><span key={hour} style={{top:(hour-range.start)*SCALE}}>{hourLabel(hour)}</span>)}</div>
      {days.map(day=>{
        const items=layoutCourses(visible.filter(item=>item.date===dateKey(day)))
        return <div key={dateKey(day)} className={`timetable-day ${dateKey(day)===today?'is-today':''}`} style={{height}}>
          {!items.length&&<span className="timetable-empty">暂无课程</span>}
          {items.map(({item,start,end,lane,columns})=><button type="button" className="course-slot" key={item.occurrence_key} style={{'--course-color':item.color,top:(start-range.start)*SCALE+2,height:Math.max(12,(end-start)*SCALE-4),left:`calc(${lane/columns*100}% + 5px)`,width:`calc(${100/columns}% - 10px)`}} onClick={()=>onSelect(item)} title={`${item.name}\n${item.start_time} — ${item.end_time}\n${item.location||'未设置地点'}${dayCount===1&&item.teacher?' · '+item.teacher:''}`}>
            <strong>{item.name}</strong><span>{item.start_time} — {item.end_time}</span>
            <Details>{`${item.location||'未设置地点'}${dayCount===1&&item.teacher?' · '+item.teacher:''}`}</Details>
            {item.exception_id&&<em>临时调整</em>}
          </button>)}
        </div>
      })}
    </div>
  </div>
}
