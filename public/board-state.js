export const stages = ['Backlog', 'Doing', 'Review', 'Done'];
export const storageKey = 'javito-supervisor:quadro:v1';
const nextStages = { Backlog: ['Doing'], Doing: ['Review'], Review: ['Done', 'Doing'], Done: [] };

export function emptyBoard() {
  return Object.fromEntries(stages.map(stage => [stage, []]));
}

export function loadBoard() {
  const raw = localStorage.getItem(storageKey);
  if (raw === null) return emptyBoard();
  const board = JSON.parse(raw);
  const ids = new Set();
  for (const stage of stages) {
    if (!Array.isArray(board[stage])) throw new Error('Coluna inválida');
    for (const card of board[stage]) {
      if (!card || typeof card.id !== 'string' || !card.id || ids.has(card.id) ||
          typeof card.title !== 'string' || !card.title.trim() ||
          typeof card.description !== 'string' || typeof card.due !== 'string') {
        throw new Error('Cartão inválido');
      }
      ids.add(card.id);
    }
  }
  return board;
}

// All tabs read, check preconditions and write under the same origin-local lock.
export function updateBoard(change) {
  return navigator.locks.request(storageKey, () => {
    const board = loadBoard();
    const conflict = change(board);
    if (!conflict) localStorage.setItem(storageKey, JSON.stringify(board));
    return { board, conflict };
  });
}

export function refusal(from, to) {
  if (from === to || nextStages[from].includes(to)) return '';
  if (from === 'Done') return `Cartões concluídos não podem voltar para ${to}.`;
  if (to === 'Backlog') return `Não é permitido retornar de ${from} para Backlog.`;
  return `Mova o cartão para ${nextStages[from][0]} antes de enviá-lo para ${to}.`;
}
