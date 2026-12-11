import { Agent, Runner, tool } from '@openai/agents';
import { z } from 'zod';

export async function javitoCoder(card, files) {
  const agent = new Agent({
    name: 'Javito Coder',
    model: process.env.JAVITO_MODEL || 'gpt-4.1',
    instructions: `Implemente no projeto a mudança descrita no cartão, não apenas um plano.
Inspecione os arquivos relevantes e preserve as funcionalidades existentes. Concentre as alterações no código pedido, sem criar testes salvo pedido explícito no cartão.
Use apenas as ferramentas fornecidas. Não procure nem revele credenciais. Se não puder implementar, informe a limitação e marque implementado como falso.
Resuma o resultado em português. Não afirme ter executado testes: você não tem shell.`,
    modelSettings: { parallelToolCalls: false },
    tools: [
      tool({ name: 'listar_arquivos', description: 'Lista arquivos de texto versionados disponíveis.', parameters: z.object({}), execute: async () => (await files.list()).join('\n') }),
      tool({ name: 'ler_arquivo', description: 'Lê um arquivo pelo caminho relativo ao projeto.', parameters: z.object({ path: z.string() }), execute: ({ path }) => files.read(path) }),
      tool({ name: 'salvar_arquivo', description: 'Cria ou substitui um arquivo de texto na worktree isolada.', parameters: z.object({ path: z.string(), content: z.string() }), execute: ({ path, content }) => files.write(path, content) }),
    ],
    outputType: z.object({ implementado: z.boolean(), resumo: z.string() }),
  });
  const runner = new Runner({ tracingDisabled: true });
  const { finalOutput } = await runner.run(agent, JSON.stringify({ titulo: card.title, descricao: card.description }), {
    maxTurns: 30, signal: AbortSignal.timeout(10 * 60_000),
  });
  if (!finalOutput?.implementado) throw new Error(finalOutput?.resumo || 'Implementação não concluída.');
  return finalOutput.resumo.slice(0, 1500);
}
