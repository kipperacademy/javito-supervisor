# SPEC-QUADRO-INDIVIDUAL-01 — Quadro individual de tarefas

**Versão 1 · Pronta para implementação.** Base: Planejamento confirmado na conversa.

Uma pessoa usa o quadro para organizar tarefas por etapa, priorizá-las por arraste e retomar o trabalho no mesmo navegador. A [tela do Paper](https://app.paper.design/file/01M99CBT8BGJA1NBKYJQ266TMM/p-1-0/1-0) é a referência visual; os cartões de exemplo e as tags do desenho não fazem parte da entrega.

**Restrição técnica:** os dados do quadro individual ficam salvos no navegador. **Fora do escopo:** tags, colunas adicionais e compartilhamento do quadro. **Decisões delegadas:** detalhes visuais não definidos no Paper, como a aparência do cartão durante o arraste.

## Critérios de aceite

| ID | Regra | Onde e como conferir | Passa quando | Evidência esperada |
| --- | --- | --- | --- | --- |
| R01 | O quadro tem quatro colunas fixas e começa vazio. | Abrir o app em um navegador sem dados prévios do quadro. | Da esquerda para a direita aparecem apenas Backlog, Doing, Review e Done, cada uma com zero cartões. | Quadro no primeiro acesso. |
| R02 | Toda criação acontece pelo Backlog ou pela barra de navegação e tem o Backlog como destino. | Criar “Tarefa A” por **Adicionar cartão** no Backlog e “Tarefa B” por **Novo cartão** na barra; inspecionar as demais colunas. | A e B aparecem somente no Backlog. Nenhuma outra coluna oferece criação. | Quadro com os dois cartões e os controles de criação. |
| R03 | Só o título é obrigatório. | No formulário de criação, tentar salvar sem título; depois preencher apenas o título e salvar. | A primeira tentativa não cria cartão; a segunda cria um cartão sem descrição nem prazo. | Resultado de cada tentativa no quadro. |
| R04 | Título, descrição e data de prazo são editáveis. | Abrir um cartão existente, alterar o título, preencher a descrição e escolher uma data; salvar e reabrir. Depois remover descrição e prazo, salvar e reabrir. | O cartão mostra os valores salvos em cada edição; continua válido sem os dois campos opcionais. Não é possível salvar uma edição sem título. | Detalhes reabertos após cada edição e tentativa de salvar sem título. |
| R05 | O avanço por arraste ocorre uma etapa por vez. | Arrastar o mesmo cartão do Backlog para Doing, de Doing para Review e de Review para Done. | Após cada soltura, o cartão sai da origem e aparece uma única vez na coluna de destino. | Estado do quadro após cada avanço. |
| R06 | Review → Doing é o único retorno permitido. | Arrastar um cartão de Review para Doing para iniciar uma correção. | O cartão deixa Review e aparece em Doing, pronto para seguir novamente para Review. | Quadro antes e depois do retorno. |
| R07 | Movimentos entre colunas não previstos em R05–R06 são recusados. | Anotar a posição do cartão e tentar cada destino proibido: de Backlog para Review ou Done; de Doing para Backlog ou Done; de Review para Backlog; de Done para Backlog, Doing ou Review. | Em cada tentativa, o cartão fica na coluna e na posição originais, e uma mensagem explica o impedimento. Para Backlog → Review, por exemplo: “Mova o cartão para Doing antes de enviá-lo para Review”. | Ordem antes e depois de cada tentativa e respectiva mensagem. |
| R08 | O arraste permite reordenar cartões dentro de qualquer coluna. | Em cada coluna, inclusive Done, colocar A antes de B e arrastar B para cima de A. | B passa a aparecer antes de A, sem que nenhum dos dois mude de coluna. | Ordem visível antes e depois do arraste. |
| R09 | Dados, coluna e ordem persistem no mesmo navegador. | Criar e editar cartões, movê-los e reordená-los; registrar o resultado, fechar o app e reabri-lo no mesmo navegador. | Títulos, descrições, prazos, colunas e ordem coincidem com o estado anterior ao fechamento. | Comparação do quadro e dos detalhes dos cartões antes e depois. |
| R10 | Não há tags nos cartões. | Conferir a criação, a edição e o cartão no quadro. | Não aparecem tags nem controles para adicioná-las. | Formulários e cartão visível no quadro. |
