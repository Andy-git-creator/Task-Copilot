import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Clock3, Minimize2 } from 'lucide-react'
import './clock.css'

export function DashboardClock({ now }) {
  const [open, setOpen] = useState(false)
  const session = useRef(null)
  const exitButton = useRef(null)

  function close() {
    const current = session.current
    if (!current || current.closing) return
    current.closing = true
    setOpen(false)
    current.pending.then(() => current.exit?.()).catch(() => {}).finally(() => {
      if (session.current === current) session.current = null
    })
  }

  function enter() {
    if (session.current) return
    const current = { closing: false, pending: Promise.resolve() }
    session.current = current
    setOpen(true)
    const desktop = window.pywebview?.api?.set_clock_fullscreen
    try {
      if (desktop) {
        current.exit = () => desktop(false)
        current.pending = Promise.resolve(desktop(true)).catch(() => {})
      } else if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        current.browser = true
        current.exit = () => document.fullscreenElement && document.exitFullscreen()
        current.pending = document.documentElement.requestFullscreen().catch(() => {})
      }
    } catch {
      current.pending = Promise.resolve()
    }
  }

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    const root = document.getElementById('root')
    const wasInert = root?.inert
    document.body.style.overflow = 'hidden'
    if (root) root.inert = true
    exitButton.current?.focus()
    const keyboard = event => {
      if (event.key === 'Escape') { event.preventDefault(); close() }
      if (event.key === 'Tab') { event.preventDefault(); exitButton.current?.focus() }
    }
    const fullscreenChanged = () => {
      if (session.current?.browser && !document.fullscreenElement) close()
    }
    document.addEventListener('keydown', keyboard)
    document.addEventListener('fullscreenchange', fullscreenChanged)
    return () => {
      document.removeEventListener('keydown', keyboard)
      document.removeEventListener('fullscreenchange', fullscreenChanged)
      document.body.style.overflow = overflow
      if (root) root.inert = wasInert
      if (previous?.isConnected) previous.focus()
      close()
    }
  }, [open])

  const time = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  const date = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
  return <>
    <button type="button" className="home-clock" onClick={enter} title="全屏显示时间" aria-label="全屏显示时间">
      <Clock3 size={17}/>{now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}
    </button>
    {open && createPortal(<section className="fullscreen-clock" role="dialog" aria-modal="true" aria-label="全屏时钟">
      <button ref={exitButton} type="button" className="clock-exit" onClick={close} title="退出全屏（Esc）" aria-label="退出全屏"><Minimize2 size={20}/></button>
      <div className="clock-face">
        <time className="clock-time" dateTime={now.toISOString()}>{time}</time>
        <div className="clock-date">{date}</div>
      </div>
    </section>, document.body)}
  </>
}
