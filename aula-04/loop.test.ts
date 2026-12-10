import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runAgent, type Model } from './loop.ts'

function request(id: string, args = '{"path":"package.json"}', name = 'readFile') {
  return { id, type: 'function' as const, function: { name, arguments: args } }
}

test('duas leituras no mesmo turno preservam o pedido e os IDs', async () => {
  const calls = [request('a'), request('b')]
  let turns = 0
  const model: Model = async (messages, tools) => {
    assert.equal(tools[0].function.name, 'readFile')
    if (++turns === 1) return { role: 'assistant', content: null, tool_calls: calls }
    assert.equal(messages[2].role, 'assistant')
    const results = messages.filter(m => m.role === 'tool')
    assert.deepEqual(results.map(r => r.tool_call_id), ['a', 'b'])
    for (const result of results) assert.equal(JSON.parse(result.content).scripts.test, 'playwright test')
    return { role: 'assistant', content: 'ok' }
  }
  assert.equal(await runAgent(model, 'ler', 2), 'ok')
  assert.equal(turns, 2)
})

test('recusa caminho externo, JSON inválido, argumento extra e tool desconhecida', async () => {
  const calls = [request('a', '{"path":"../.env"}'), request('b', '{'),
    request('c', '{"path":"package.json","cmd":"x"}'), request('d', '{}', 'shell')]
  await runAgent(async messages => {
    if (messages.length === 2) return { role: 'assistant', content: null, tool_calls: calls }
    const results = messages.filter(m => m.role === 'tool')
    assert.equal(results.length, 4)
    for (const r of results) assert.match(r.content, /^Erro:/)
    return { role: 'assistant', content: 'recusado' }
  }, 'teste')
})

test('interrompe pedidos repetidos', async () => {
  const repeat: Model = async () => ({ role: 'assistant', content: null, tool_calls: [request('a')] })
  await assert.rejects(runAgent(repeat, 'ler', 2), /Limite de turnos/)
  await assert.rejects(runAgent(repeat, 'ler', Infinity), /maxTurns inválido/)
})

test('recusa resposta vazia', async () => {
  await assert.rejects(runAgent(async () => ({ role: 'assistant', content: null }), 'ler'), /vazia/)
})
