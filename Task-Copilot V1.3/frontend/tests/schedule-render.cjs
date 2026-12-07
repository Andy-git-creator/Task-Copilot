const assert = require('node:assert/strict')
const vm = require('node:vm')
const React = require('react')
const { renderToString } = require('react-dom/server')
const { buildSync } = require('esbuild')

const code = buildSync({
  entryPoints: [require('node:path').join(__dirname, '../src/features.jsx')],
  bundle: true, write: false, platform: 'node', format: 'cjs',
  external: ['react', 'lucide-react'], loader: { '.css': 'empty' },
}).outputFiles[0].text

for (const [view, managerOpen] of [['week',false], ['today',false], ['week',true]]) {
  const term = { id: 1, name: 'Test term', is_active: true, start_date: '2026-10-05', weeks: 18 }
  const course = { id: 1, name: 'Test course', teacher: 'Test teacher', color: '#5c9394', rules: [] }
  const occurrence = { ...course, course_id: 1, date: '2026-10-05', occurrence_key: 'test-1', start_time: '08:00', end_time: '09:30', location: 'Test room' }
  const state = [[term], [course], [occurrence], [], new Date(2026, 9, 5), view, null, '', managerOpen]
  let index = 0, cardClick
  const mockReact = { ...React,
    createElement(type, props, ...children) {
      if (type === 'button' && props?.className === 'course-slot') cardClick = props.onClick
      return React.createElement(type, props, ...children)
    },
    useState(initial) {
      const key = index++
      const [value] = React.useState(key < state.length ? state[key] : initial)
      return [value, next => { state[key] = next }]
    },
  }
  const module = { exports: {} }
  vm.runInNewContext(code, {
    module, exports: module.exports,
    window: { location: { search: '' } }, URLSearchParams,
    require(name) { return name === 'react' ? mockReact : require(name) },
  })
  const props = {homework:[{id:2,title:'Test assignment',kind:'homework',status:'todo',course_id:1,course_name:'Test course',due_at:'2026-10-06T10:00:00Z'},{id:3,title:'Other assignment',kind:'homework',status:'todo',course_id:99}]}
  const html = renderToString(React.createElement(module.exports.SchedulePage, props))
  assert.ok(html.includes('Test course'), `${view}: missing course`)
  assert.ok(html.includes('Test room'), `${view}: missing location`)
  assert.equal(html.includes('course-rule-details'), managerOpen, 'course management is only inside editor')
  assert.ok(html.includes('Test assignment'), 'homework appears below timetable')
  assert.ok(html.includes('2026-10-06'), 'homework has deadline')
  assert.ok(html.includes('添加作业'), 'homework creation is available')
  if (managerOpen) assert.ok(html.includes('临时加课') && html.includes('调课</button>'), 'editor offers course adjustments')
  if (!managerOpen) {
    cardClick()
    assert.equal(state[6].type, 'details', 'course card opens course information')
    assert.equal(state[8], false, 'course card does not open editor')
    index = 0
    const detailHtml = renderToString(React.createElement(module.exports.SchedulePage, props)).split('<div class="course-info">')[1]
    assert.ok(detailHtml.includes('Test teacher') && detailHtml.includes('Test room'))
    assert.ok(detailHtml.includes('Test assignment'), 'detail contains linked homework')
    assert.ok(detailHtml.includes('考试安排') && detailHtml.includes('添加考试'), 'detail offers course exam settings')
    assert.ok(!detailHtml.includes('Other assignment'), 'detail excludes other courses homework')
    assert.ok(!detailHtml.includes('调整类型'), 'detail is not a rescheduling form')
  }
  console.log(`${view}, editor ${managerOpen}: schedule and homework render successfully`)
}
