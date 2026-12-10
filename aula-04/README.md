# Aula 4 · Agent loop manual

Use Node.js 24 ou superior na raiz do Javito. A demonstração não precisa de instalação, servidor web ou Agents SDK.

```sh
node aula-04/demo.ts
node --test aula-04/loop.test.ts
```

O modelo offline pede a leitura no primeiro turno. O processo lê o package.json do repositório e entrega o resultado com o mesmo ID. No segundo turno o modelo simulado extrai scripts.test do conteúdo recebido. O exemplo não executa o script.

## Ensaio no VS Code

Abra a raiz do repositório e marque estes pontos em [loop.ts](./loop.ts). Selecione “Aula 4 · Loop manual (offline)” e use F5 para avançar entre as pausas. F10 executa a linha atual.

| Pausa | Linha | O que inspecionar |
| --- | --- | --- |
| BP1 | 58 | messages antes da inferência e readTool |
| BP2 | 61 | reply.tool_calls[0].function e o ID call_01 |
| BP3 | 46 | readFile e a URL fixa do arquivo |
| BP4 | 72 | result e call.id. Após F10, abra messages |
| BP1 novamente | 58 | Compare o histórico com o primeiro turno |

Pergunte o que aconteceria se a primeira resposta pedisse duas leituras. O primeiro teste reproduz esse cenário.

## Com o modelo real

Configure OPENAI_API_KEY no ambiente do terminal e rode `node aula-04/demo.ts --live`. OPENAI_MODEL permite trocar o padrão gpt-4.1-mini por um modelo compatível com Chat Completions e function calling. O modo ao vivo consome créditos de API e envia o conteúdo do package.json à OpenAI. O primeiro pedido exige uma ferramenta para a demonstração. Os demais usam seleção automática.

O limite de cinco turnos conta chamadas ao modelo. As ferramentas de cada turno rodam em sequência. Para a etapa 04, mantenha o prompt e a função de leitura e substitua o loop pelo runner do SDK.
