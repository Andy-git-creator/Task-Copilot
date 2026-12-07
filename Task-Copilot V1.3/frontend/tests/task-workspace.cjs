const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const React = require('react')
const { renderToString } = require('react-dom/server')
const { buildSync } = require('esbuild')

const source = fs.readFileSync(path.join(__dirname, '../src/main.jsx'), 'utf8')
  .replace("createRoot(document.getElementById('root')).render(<App />)", 'export { App }')
const code = buildSync({
  stdin: { contents: source, resolveDir: path.join(__dirname, '../src'), loader: 'jsx' },
  bundle: true, write: false, platform: 'node', format: 'cjs',
  external: ['react', 'lucide-react', 'react-dom', 'react-dom/client', './theme'], loader: { '.css': 'empty' },
}).outputFiles[0].text
const now = new Date(2026, 9, 11, 12)
const due = days => new Date(2026, 9, 11 + days, 18).toISOString()
const tasks = [
  { id: 1, title: 'Near task', status: 'todo', kind: 'general', priority: 'medium', due_at: due(1) },
  { id: 2, title: 'Later task', status: 'todo', kind: 'general', priority: 'medium', due_at: due(20) },
  { id: 3, title: 'Overdue task', status: 'todo', kind: 'general', priority: 'high', due_at: due(-1) },
  { id: 4, title: 'Finished task', status: 'done', kind: 'general', priority: 'low', due_at: due(1) },
  { id: 5, title: 'Separate homework', status: 'todo', kind: 'homework', priority: 'medium', due_at: due(1) },
]
const state = { 0: 'dashboard', 1: now, 2: tasks, 3: [{ id: 1, name: 'Project deadline', status: 'active', due_at: due(2) }], 8: false }
let index = 0
const mockReact = {
  ...React,
  useState(initial) { const key = index++; if (!(key in state)) state[key] = initial; return [state[key], value => { state[key] = typeof value === 'function' ? value(state[key]) : value }] },
  useEffect() {}, useLayoutEffect() {}, useMemo(fn) { return fn() }, useRef(value) { return { current: value } },
}
const moduleRef = { exports: {} }
vm.runInNewContext(code, {
  module: moduleRef, exports: moduleRef.exports, URLSearchParams,
  window: { location: { search: '' } },
  require(name) { return name === 'react' ? mockReact : name === './theme' ? { applyTheme() {} } : require(name) },
})
function app() { index = 0; return moduleRef.exports.App() }
function text(node) { return node == null || typeof node === 'boolean' ? '' : typeof node !== 'object' ? String(node) : Array.isArray(node) ? node.map(text).join('') : text(node.props?.children) }
function find(node, predicate) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const item of node) { const result = find(item, predicate); if (result) return result } }
  else { if (predicate(node)) return node; return find(node.props?.children, predicate) }
}
let tree = app()
assert.ok(find(tree,n=>n.type==='button'&&n.props.title==='进入 AI 助手'),'main window opens assistant')
assert.equal(find(tree,n=>n.type==='button'&&n.props.role==='switch'),undefined,'AI switch lives in settings')
assert.equal(find(tree, n => n.type === 'button' && n.props.className?.includes('nav-item') && text(n) === 'DDL 时间轴'), undefined)
assert.ok(renderToString(tree).includes('Separate homework'), 'dashboard shows coursework')
find(tree, n => n.type === 'button' && text(n).trim() === '查看全部').props.onClick()
tree = app()
assert.equal(state[0], 'tasks', 'dashboard shortcut opens merged workspace')
let tabs = find(tree, n => typeof n.type === 'function' && n.type.name === 'TaskViewTabs')
assert.equal(tabs.props.value, 'timeline')
let html = renderToString(tree)
assert.ok(html.includes('Near task') && html.includes('Overdue task') && html.includes('Project deadline'))
assert.ok(!html.includes('Later task') && !html.includes('Finished task'))
assert.ok(!html.includes('Separate homework'), 'homework is excluded from task deadlines')
const timeline = find(tree, n => typeof n.type === 'function' && n.type.name === 'Deadlines')
timeline.props.onRangeChange(30)
html = renderToString(app())
assert.ok(html.includes('Later task'), '30-day range includes later deadline')
tabs.props.onChange('list')
html = renderToString(app())
assert.ok(html.includes('Finished task'), 'list still manages completed tasks')
assert.ok(!html.includes('Separate homework'), 'homework is excluded from task list')
tabs.props.onChange('timeline')
html = renderToString(app())
assert.ok(html.includes('Later task'), 'range persists across view switches')
console.log('Merged workspace: navigation, both views, deadlines and retained range pass')
