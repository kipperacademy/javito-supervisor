# JavitoSupervisor

Quadro individual da [especificação v1](SPEC-QUADRO-INDIVIDUAL-01.md). Começa vazio; os cartões ficam apenas no `localStorage` da origem, no perfil do navegador. Reabra no mesmo endereço (inclusive porta). Limpar os dados do site remove o quadro.

## Executar

Na raiz do repositório, com Python 3:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

Abra **http://127.0.0.1:8000**. O app em `public/` é estático, sem instalação, build, API ou recursos externos. A gravação requer um navegador com Web Locks em contexto seguro (loopback ou HTTPS). Duas abas da mesma origem podem criar cartões sem perder dados. Se o cartão em edição mudar na outra aba, o formulário mantém o rascunho e pede para reabrir o cartão atualizado.

Clique em um cartão para editar. Arraste-o pela superfície para mover ou reordenar. Em telas estreitas, deslize o fundo para ver outras colunas ou segure o cartão junto à borda durante o arraste. Com o cartão em foco, **Alt + ←/→** muda a etapa e **Alt + ↑/↓** muda a posição, respeitando as mesmas regras.

## Verificar em navegador

Com Node.js 22+, npm e Python 3:

```sh
npm ci
npx playwright install chromium
npm test
```

A suíte Playwright em `tests/board.spec.js` inicia o servidor local na porta 4173 e verifica R01–R10 pela interface: validação, detalhes, todos os destinos permitidos e proibidos, ordem em cada coluna e reabertura do mesmo perfil. Também cobre criação concorrente, conflitos entre abas, interrupção do arraste pelo teclado, medidas da referência a 1440 × 900 e, em tela estreita, arraste por toque e retorno ao cartão recém-criado. Use `npm test -- --headed` para acompanhar no Chromium.
