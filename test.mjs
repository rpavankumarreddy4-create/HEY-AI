import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

test('Chat server with simulated OpenAI streaming and error responses', async t=>{
  const script = "global.fetch=async (url,opts)=>{const q=JSON.parse(opts.body).input.at(-1).content;return q==='bad'?new Response('',{status:401}):new Response('data: {\"type\":\"response.output_text.delta\",\"delta\":\"Hello\"}\\n\\ndata: {\"type\":\"response.completed\"}\\n\\n')};await import('./server.mjs')"
  const child=spawn(process.execPath,['--input-type=module','-e',script],{env:{...process.env,OPENAI_API_KEY:'mock'}})
  t.after(()=>child.kill())
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Stop the server before running tests.')})])
  const origin='http://127.0.0.1:3000'
  const post=(content,site=origin)=>fetch(origin+'/chat',{method:'POST',headers:{origin:site,'content-type':'application/json'},body:JSON.stringify([{role:'user',content}])})
  assert.equal((await fetch(origin+'/.env')).status,404)
  assert.equal((await post('hello','https://example.com')).status,403)
  assert.equal((await post('')).status,400)
  assert.match(await (await post('bad')).text(),/Check your API key/)
  assert.equal(await (await post('hello')).text(),'{"delta":"Hello"}\n{"done":true}\n')
})
