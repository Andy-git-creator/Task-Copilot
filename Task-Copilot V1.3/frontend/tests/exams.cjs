const assert = require('node:assert/strict')
const vm = require('node:vm')
const path = require('node:path')
const React = require('react')
const { renderToString } = require('react-dom/server')
const { buildSync } = require('esbuild')
const code = buildSync({entryPoints:[path.join(__dirname,'../src/exams.jsx')],bundle:true,write:false,platform:'node',format:'cjs',external:['react','lucide-react'],loader:{'.css':'empty'}}).outputFiles[0].text
const moduleRef = {exports:{}}
vm.runInNewContext(code,{module:moduleRef,exports:moduleRef.exports,URLSearchParams,window:{location:{search:''}},require})
const { selectNextExam, examCountdown, UpcomingSchedule } = moduleRef.exports
const now = new Date('2026-11-12T08:00:00+08:00')
const first = {id:'a',course_name:'Course A',name:'Midterm',start_at:'2026-11-13T09:00:00+08:00',end_at:'2026-11-13T11:00:00+08:00'}
const second = {...first,id:'b',course_name:'Course B',start_at:'2026-11-14T09:00:00+08:00',end_at:'2026-11-14T11:00:00+08:00'}
const past = {...first,id:'past',end_at:'2026-11-11T11:00:00+08:00',start_at:'2026-11-11T09:00:00+08:00'}
const exams = [second,past,first]
assert.equal(selectNextExam(exams,now).id,'a')
assert.equal(exams[0].id,'b','Selection does not mutate state')
assert.equal(examCountdown(first,now),'距开考 1天 01:00:00')
assert.equal(examCountdown(first,new Date(first.start_at)),'距结束 02:00:00')
assert.equal(selectNextExam(exams,new Date(first.end_at)).id,'b','Switch at the exact end timestamp')
assert.equal(selectNextExam(exams,new Date(second.end_at)),undefined)
const nextClass = {name:'Next class',date:'2026-11-12',start_time:'10:00',location:'Room A'}
const render = (items,time=now) => renderToString(React.createElement(UpcomingSchedule,{exams:items,now:time,nextClass}))
const single = render([])
assert.ok(single.includes('panel mini-panel') && single.includes('Next class'))
assert.ok(!single.includes('下一场考试'))
const split = render(exams)
assert.ok(split.includes('下一场考试') && split.includes('Course A') && split.includes('Next class'))
assert.ok(split.includes('距开考 1天 01:00:00'))
assert.ok(render(exams,new Date(first.start_at)).includes('进行中'))
assert.ok(render(exams,new Date(first.end_at)).includes('Course B'))
assert.ok(render(exams,new Date(second.end_at)).includes('panel mini-panel'))
console.log('Exams: nearest selection, live countdown boundaries, ongoing state and automatic card restoration passed')
