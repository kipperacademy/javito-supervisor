import { runAgent, type Model } from './loop.ts'

const prompt = 'Leia package.json e diga qual script roda os testes. Não execute o script.'

// Só o modelo é simulado. A ferramenta e o arquivo são reais.
const offline: Model = async messages => {
  const last = messages.at(-1)
  if (last?.role === 'tool') {
    const pkg = JSON.parse(last.content)
    return { role: 'assistant', content: 'O script test roda `' + pkg.scripts.test + '`.' }
  }
  return {
    role: 'assistant',
    content: null,
    tool_calls: [{
      id: 'call_01',
      type: 'function',
      function: { name: 'readFile', arguments: '{"path":"package.json"}' },
    }],
  }
}

const openAI: Model = async (messages, tools) => {
  const key = process.env.OPENAI_API_KEY
  if (!key) throw new Error('Defina OPENAI_API_KEY para usar --live.')
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      messages, tools, store: false,
      tool_choice: messages.some(m => m.role === 'tool') ? 'auto' : 'required',
    }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error('OpenAI HTTP ' + response.status)
  const { choices } = await response.json()
  const choice = choices?.[0]
  if (!['stop', 'tool_calls'].includes(choice?.finish_reason)) {
    throw new Error('Inferência incompleta ou interrompida')
  }
  return choice.message
}

const live = process.argv.includes('--live')
console.log(live ? 'OpenAI · API' : 'Modelo simulado · leitura real')
console.log(await runAgent(live ? openAI : offline, prompt))
