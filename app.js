const $=selector=>document.querySelector(selector)
const mobile=()=>innerWidth<=720
const box=$('textarea'), log=$('article'), pane=$('section')
const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text})
let chats=JSON.parse(localStorage.getItem('hey.chats')||'[]')
let current=chats[0]||[], running=null
document.body.classList.toggle('hide',mobile())
document.body.classList.toggle('dark',localStorage.theme==='dark')
$('#theme').onclick=()=>{localStorage.theme=document.body.classList.toggle('dark')?'dark':'light'}
$('#menu').onclick=()=>document.body.classList.toggle('hide')
$('#close').onclick=()=>document.body.classList.add('hide')
fetch('/mode').then(r=>r.text()).then(t=>$('#mode').textContent=t).catch(()=>$('#mode').textContent='Disconnected')

function save(){
  try{localStorage.setItem('hey.chats',JSON.stringify(chats))}
  catch{$('#notice').textContent='Browser storage full. Delete old chats to save changes.'}
}
function openChat(chat){
  running?.abort()
  current=chat
  box.value=''
  box.oninput()
  $('#search').value=''
  if(mobile()) document.body.classList.add('hide')
  render()
  box.focus()
}
$('#new').onclick=()=>openChat([])
$('#search').oninput=historyList
function historyList(){
  const nav=$('nav')
  nav.replaceChildren()
  for(const chat of chats){
    if(!chat.some(m=>m.content.toLowerCase().includes($('#search').value.toLowerCase()))) continue
    const row=make('div'), title=make('button',chat[0].content.slice(0,70)), del=make('button','×')
    if(chat===current) row.className='active'
    title.onclick=()=>openChat(chat)
    del.title='Delete chat'
    del.onclick=()=>{
      if(!confirm('Delete this chat from this browser?')) return
      chats=chats.filter(c=>c!==chat)
      if(chat===current) openChat([])
      save()
      historyList()
    }
    row.append(title,del)
    nav.append(row)
  }
  if(!nav.childElementCount) nav.append(make('p',chats.length?'No matches':'No chats yet'))
}
function message(m){
  const el=make('div')
  el.className=m.role
  if(m.role==='user') el.textContent=m.content
  else{
    el.append(make('b','✳  HEY AI'))
    m.content.split(String.fromCharCode(96).repeat(3)).forEach((part,i)=>{
      if(i%2) el.append(make('pre',part.replace(/^[\w+#.-]*\n/,'')))
      else el.append(part)
    })
    if(m.error){
      const status=make('div',m.error)
      status.className='problem'
      el.append(status)
    }
    if(m.content){
      const copy=make('button','Copy')
      copy.className='copy'
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(m.content);copy.textContent='Copied'}
        catch{copy.textContent='Select the text to copy it manually'}
      }
      el.append(copy)
    }
  }
  return el
}
function render(){
  $('main').classList.toggle('empty',!current.length)
  historyList()
  log.replaceChildren(...current.map(message))
  pane.scrollTop=pane.scrollHeight
}
box.oninput=()=>{box.style.height='auto';box.style.height=box.scrollHeight+'px'}
box.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
    e.preventDefault()
    if(!running) $('form').requestSubmit()
  }
}
for(const btn of document.querySelectorAll('[data-q]')) btn.onclick=()=>{
  box.value=btn.dataset.q
  box.oninput()
  box.focus()
}
function busy(controller){
  running=controller
  $('#send').textContent=controller?'■':'↑'
  $('#send').setAttribute('aria-label',controller?'Stop':'Send')
}
$('form').onsubmit=async e=>{
  e.preventDefault()
  if(running) return running.abort()
  const content=box.value.trim()
  if(!content) return
  const chat=current, controller=new AbortController()
  busy(controller)
  box.value=''
  box.oninput()
  chats=[chat,...chats.filter(c=>c!==chat)]
  chat.push({role:'user',content})
  save()
  render()
  const output={role:'assistant',content:''}
  const live=message({role:'assistant',content:'Thinking…'})
  log.append(live)
  pane.scrollTop=pane.scrollHeight
  try{
    const input=chat.slice(-21).filter(m=>!m.error)
    const response=await fetch('/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:controller.signal})
    if(!response.ok) throw Error(await response.text())
    let pending='',done=false
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
    while(true){
      const chunk=await reader.read()
      if(chunk.done) break
      const lines=(pending+chunk.value).split('\n')
      pending=lines.pop()
      for(const line of lines){
        const event=JSON.parse(line)
        if(event.error) throw Error(event.error)
        if(event.done) done=true
        if(event.delta){
          const follow=pane.scrollHeight-pane.scrollTop-pane.clientHeight<90
          output.content+=event.delta
          live.lastChild.textContent=output.content
          if(follow) pane.scrollTop=pane.scrollHeight
        }
      }
    }
    if(!done||!output.content) throw Error('Incomplete response. Please try again.')
  }catch(error){
    output.error=controller.signal.aborted?'Stopped':error.message
  }finally{
    chat.push(output)
    save()
    busy(null)
    if(current===chat){
      const follow=pane.scrollHeight-pane.scrollTop-pane.clientHeight<90
      live.replaceWith(message(output))
      if(follow) pane.scrollTop=pane.scrollHeight
    }
  }
}
render()
