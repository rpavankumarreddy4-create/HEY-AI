import http from 'node:http'
import fs from 'node:fs'
import {once} from 'node:events'

if (fs.existsSync('.env')) process.loadEnvFile('.env')
const key = process.env.OPENAI_API_KEY?.trim()
const model = process.env.OPENAI_MODEL || 'gpt-4.1-mini'
const address = '127.0.0.1:3000'
const assets = new Map([['/', ['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]])

async function* answer(input,signal) {
  if (!key) {
    const q = input.at(-1).content.toLowerCase()
    const sample = q.includes('test') ? 'For a login form, try valid credentials, an incorrect password, and an empty form. Record the expected and actual results for each test.' :
      q.includes('code') ? 'Try this JavaScript in your browser console.\n\n' + '~~~js\nconsole.log("Hello from HEY AI!");\n~~~'.replaceAll('~~~',String.fromCharCode(96).repeat(3)) :
      'Hello! I’m HEY AI. To enable live answers, add your OpenAI API key to .env and restart the server.'
    for (const word of ('Demo reply · '+sample).split(' ')) {
      if(signal.aborted) return
      yield word+' '
      await new Promise(resolve=>setTimeout(resolve,28))
    }
    return
  }
  const response = await fetch('https://api.openai.com/v1/responses',{
    method:'POST', signal:AbortSignal.any([signal,AbortSignal.timeout(120000)]),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,input,stream:true,store:false,max_output_tokens:4096,
      instructions:'You are HEY AI, a helpful text assistant. Use plain text with fenced code blocks. You have no web or file tools.'})
  })
  if (!response.ok) throw new Error(({401:'Check your API key.',429:'Check API credits or retry later.',403:'Check model permissions.',404:'Check OPENAI_MODEL.'})[response.status] || 'OpenAI request failed ('+response.status+').')
  let buffer=''
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    const lines=(buffer+chunk).split('\n')
    buffer=lines.pop()
    for(const line of lines) {
      if(!line.startsWith('data:')) continue
      const data=line.slice(5).trim()
      if(data==='[DONE]') break
      const event=JSON.parse(data)
      if(['response.output_text.delta','response.refusal.delta'].includes(event.type)) yield event.delta
      if(event.type==='response.completed') return
      if(['error','response.failed','response.incomplete'].includes(event.type)) throw new Error('Incomplete response. Try a shorter request.')
    }
  }
  throw new Error('Connection interrupted.')
}

http.createServer(async (req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
  res.setHeader('Cache-Control','no-store')
  const fail=(code,msg)=>{res.writeHead(code);res.end(msg)}
  if(req.headers.host!==address) return fail(403,'Use http://'+address)
  if(req.method==='GET' && assets.has(req.url)){
    const [file,type]=assets.get(req.url)
    res.setHeader('Content-Type',type+'; charset=utf-8')
    return res.end(fs.readFileSync('public/'+file))
  }
  if(req.method==='GET' && req.url==='/mode') return res.end(key?model:'Offline demo')
  if(req.method!=='POST'||req.url!=='/chat') return fail(404,'Unknown route')
  if(req.headers.origin!=='http://'+address || req.headers['content-type']!=='application/json') return fail(403,'Invalid origin or content type')
  const controller=new AbortController()
  res.on('close',()=>controller.abort())
  const emit=obj=>res.write(JSON.stringify(obj)+'\n')
  try{
    let body=''
    req.setEncoding('utf8')
    for await(const part of req){
      body+=part
      if(body.length>500000) return fail(413,'Chat too long. Start a new chat.')
    }
    const input=JSON.parse(body)
    if(!Array.isArray(input)||input.length>21||input.at(-1)?.role!=='user'||!input.every(m=>m && ['user','assistant'].includes(m.role)&&typeof m.content==='string'&&m.content.trim()&&Object.keys(m).length===2)) return fail(400,'Invalid messages.')
    res.writeHead(200,{'Content-Type':'application/x-ndjson'})
    for await(const delta of answer(input,controller.signal)){
      if(!emit({delta})) await once(res,'drain',{signal:controller.signal})
    }
    emit({done:true})
  }catch(e){
    if(!res.headersSent) return fail(400,'Invalid request.')
    if(!res.destroyed) emit({error:e.name==='Error'?e.message:'Check the server and internet connection.'})
  }
  res.end()
}).listen(3000,'127.0.0.1',()=>console.log('HEY AI   http://'+address))
