const assert = require('node:assert/strict')
const path = require('node:path')
const vm = require('node:vm')
const React = require('react')
const {renderToString} = require('react-dom/server')
const {buildSync} = require('esbuild')
const code = buildSync({entryPoints:[path.join(__dirname,'../src/ai.jsx')],bundle:true,write:false,platform:'node',format:'cjs',external:['react','lucide-react'],loader:{'.css':'empty'}}).outputFiles[0].text
let state=[], index=0
const calls=[]
const config={enabled:true,base_url:'https://example.invalid/v1',model:'test-model',has_key:true}
const draft={draft_id:'test-draft',items:[{title:'Example task',kind:'general',priority:'medium',due_at:null,description:''},{title:'Example homework',kind:'homework',priority:'medium',due_at:null,course_id:null,description:''}]}
const mockReact={...React,useEffect(){},useRef(value){return {current:value}},useState(initial){const key=index++;if(!(key in state))state[key]=initial;return[state[key],value=>{state[key]=typeof value==='function'?value(state[key]):value}]}}
const moduleRef={exports:{}}
vm.runInNewContext(code,{module:moduleRef,exports:moduleRef.exports,URLSearchParams,URL,window:{location:{search:''}},
  require(name){return name==='react'?mockReact:require(name)},
  async fetch(url,options){calls.push({url,body:JSON.parse(options.body)});return {ok:true,async json(){return url.endsWith('/preview')?draft:url.endsWith('/apply')?{ok:true,count:1}:{...config,...JSON.parse(options.body)}}}},
})
function find(node,predicate){if(!node||typeof node!=='object')return;if(Array.isArray(node)){for(const n of node){const match=find(n,predicate);if(match)return match}}else{if(predicate(node))return node;return find(node.props?.children,predicate)}}
const text=node=>node==null||typeof node==='boolean'?'':typeof node!=='object'?String(node):Array.isArray(node)?node.map(text).join(''):text(node.props?.children)
const render=props=>{index=0;const screen=moduleRef.exports.AIAssistantModal(props);return screen.type(screen.props)}
async function main(){
  let settingsOpened=false
  state=[]
  let tree=render({config:{...config,enabled:false},onSettings(){settingsOpened=true}})
  find(tree,n=>n.type==='button'&&text(n)==='前往设置').props.onClick()
  assert.ok(settingsOpened,'disabled assistant directs to settings')
  state=['Create example',[],false,true,null,[],false,'',null]
  const props={config,onSaved(){},onClose(){}}
  tree=render(props)
  const html=renderToString(tree)
  assert.ok(html.includes('example.invalid')&&html.includes('发送内容与目的地'))
  for(const label of ['安排查询','今日计划','每周复盘','通知整理','新建事项','AI 拆解']) assert.ok(!html.includes(label),`Removed entry: ${label}`)
  await find(tree,n=>n.type==='button'&&text(n).trim()==='发送并生成草稿').props.onClick()
  assert.equal(calls.length,1,'generation never applies business data')
  assert.equal(calls[0].body.include_courses,false,'course context is opt-in')
  tree=render(props)
  find(tree,n=>n.props?.['aria-label']==='第 1 项标题').props.onChange({target:{value:'Edited example'}})
  find(tree,n=>n.props?.['aria-label']==='保存第 2 项').props.onChange({target:{checked:false}})
  tree=render(props)
  await find(tree,n=>n.type==='button'&&text(n)==='确认保存 1 项').props.onClick()
  assert.equal(calls[1].url,'/api/ai/apply')
  assert.equal(calls[1].body.items.length,1)
  assert.equal(calls[1].body.items[0].title,'Edited example')
  assert.ok(text(render(props)).includes('已保存 1 个事项'))
  state=[config,'invalid unsaved URL','test-model','',false,false,'','']
  index=0;tree=moduleRef.exports.AIConfigPanel({})
  await find(tree,n=>n.props?.role==='switch').props.onClick()
  assert.equal(calls.at(-1).body.enabled,false,'settings disables AI without validating unsaved edits')
  assert.equal(Object.keys(calls.at(-1).body).length,1)
  state=['Pasted notification',[],false,true,null,[],false,'',null]
  tree=render({...props,mode:'notice'})
  assert.ok(text(tree).includes('输入内容'))
  assert.equal(find(tree,n=>n.type==='textarea').props.maxLength,6000)
  await find(tree,n=>n.type==='button'&&text(n).trim()==='发送并生成草稿').props.onClick()
  assert.equal(calls.at(-1).body.mode,'notice')
  tree=render({...props,mode:'notice'})
  assert.ok(find(tree,n=>n.type==='select'&&n.props.value==='homework'),'notice drafts support homework editing')
  console.log('AI UI: settings switch, context preview, editable drafts and explicit confirmation pass')
}
main().catch(e=>{console.error(e);process.exitCode=1})
