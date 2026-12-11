# JavitoSupervisor

Quadro individual da [especificação v1](SPEC-QUADRO-INDIVIDUAL-01.md). Começa vazio; os cartões ficam apenas no `localStorage` da origem, no perfil do navegador. Reabra no mesmo endereço (inclusive porta). Limpar os dados do site remove o quadro.

## Executar

Na raiz do repositório Git, com Node.js 22.16+ e npm:

```sh
npm ci
# Defina OPENAI_API_KEY no ambiente do terminal antes de iniciar.
npm start
```

Abra **http://127.0.0.1:8000**. O mesmo servidor local entrega a interface e executa o Javito Coder. Sem a chave o quadro continua disponível, mas o agente não implementa cards. A gravação requer um navegador com Web Locks em contexto seguro (loopback ou HTTPS). Duas abas da mesma origem podem criar cartões sem perder dados. Se o cartão em edição mudar na outra aba, o formulário mantém o rascunho e pede para reabrir o cartão atualizado.

Clique em um cartão para editar. Arraste-o pela superfície para mover ou reordenar. Em telas estreitas, deslize o fundo para ver outras colunas ou segure o cartão junto à borda durante o arraste. Com o cartão em foco, **Alt + ←/→** muda a etapa e **Alt + ↑/↓** muda a posição, respeitando as mesmas regras.

## Do card ao código com Javito Coder

1. Descreva no card a mudança que deseja neste projeto e mova-o para **Doing**. Criar, editar ou reordenar na mesma coluna não dispara o agente. Se a descrição estiver vazia, abra o card, preencha e clique em **Tentar novamente**.
2. Acompanhe o resultado no próprio card. O servidor usa o OpenAI Agents SDK (modelo configurável via `JAVITO_MODEL`); o título, a descrição e o código lido pelas ferramentas são enviados ao serviço. Use apenas cards e repositórios de confiança, sem segredos nos textos. Não exponha a API por túnel ou proxy público.
3. A primeira execução parte do último commit da branch atual, **não das edições sem commit**. O agente lê e grava arquivos de texto em uma worktree temporária, sem acesso a shell. Se houver alterações e os arquivos JavaScript alterados passarem na checagem de sintaxe, o servidor cria um commit na branch local `javito/card-<id>` do mesmo repositório. Não há execução de testes, merge, push nem mudança automática de coluna.
4. Consulte o commit com `git show <commit-do-card>`. Para integrar após revisar, use `git merge <branch-do-card>` na branch de destino. Mover de Review para Doing inicia um ajuste na mesma branch. Falhas ficam visíveis no card e podem ser repetidas em Doing.

A chave fica apenas no servidor. O identificador de cada entrada em Doing fica salvo com o card; o servidor registra o resultado em `javito-runs` no diretório interno do Git para que reabrir a página não duplique a execução. Mantenha o servidor ligado durante o trabalho.

## Verificar em navegador

Com Node.js 22+, npm e Python 3:

```sh
npm ci
npx playwright install chromium
npm test
```

A suíte Playwright em `tests/board.spec.js` inicia o servidor local na porta 4173 e verifica R01–R10 pela interface: validação, detalhes, todos os destinos permitidos e proibidos, ordem em cada coluna e reabertura do mesmo perfil. Também cobre criação concorrente, conflitos entre abas, interrupção do arraste pelo teclado, medidas da referência a 1440 × 900 e, em tela estreita, arraste por toque e retorno ao cartão recém-criado. Use `npm test -- --headed` para acompanhar no Chromium.
