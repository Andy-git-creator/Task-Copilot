import React, { useEffect, useRef } from 'react'
import { Plus } from 'lucide-react'

export function PageHeader({title,help,action,label,children,actionIcon:ActionIcon=Plus}) {
  return <div className="page-heading"><div className="page-title"><h1 title={help}>{title}</h1></div><div className="page-actions">{children}{action&&<button className="primary-btn" onClick={action}><ActionIcon size={17}/>{label}</button>}</div></div>
}

export function useDialog(open,onClose) {
  const close=useRef(onClose);close.current=onClose
  useEffect(()=>{
    if(!open)return
    const previous=document.activeElement, previousOverflow=document.body.style.overflow
    document.body.style.overflow='hidden'
    const modal=document.querySelector('.modal-backdrop .modal')
    const timer=setTimeout(()=>{(modal?.querySelector('[autofocus],input:not([type="checkbox"]):not([type="file"]),textarea,select,button')||modal)?.focus()},0)
    const keyboard=e=>{
      if(e.key==='Escape'){e.preventDefault();close.current?.();return}
      if(e.key!=='Tab'||!modal)return
      const items=[...modal.querySelectorAll('button,input,textarea,select,a[href],[tabindex="0"]')].filter(x=>!x.disabled&&x.offsetParent!==null)
      if(!items.length)return
      const first=items[0],last=items[items.length-1]
      if(e.shiftKey&&(document.activeElement===first||!modal.contains(document.activeElement))){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&(document.activeElement===last||!modal.contains(document.activeElement))){e.preventDefault();first.focus()}
    }
    document.addEventListener('keydown',keyboard)
    return()=>{clearTimeout(timer);document.removeEventListener('keydown',keyboard);document.body.style.overflow=previousOverflow;if(previous?.isConnected)previous.focus()}
  },[open])
}
