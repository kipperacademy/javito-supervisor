import { stages, storageKey, emptyBoard, loadBoard, updateBoard, refusal } from './board-state.js';
import { newRun, runLabel, watchRuns } from './coder-runs.js';
import { enableCardDrag } from './card-drag.js';

const board = document.querySelector('#board');
const dialog = document.querySelector('dialog');
const form = document.querySelector('#editor');
const { title, description, due } = form.elements;
const formError = document.querySelector('#form-error');
const notice = document.querySelector('#notice');
const newCard = document.querySelector('#new-card');
let editing;
let noticeTimer;
let state;
const cancelDrag = enableCardDrag(board, moveCard);
const watch = watchRuns(async (id, runId, result) => {
  await commit(latest => {
    const current = stages.flatMap(stage => latest[stage]).find(card => card.id === id);
    if (current?.run?.runId === runId && current.run.status !== 'completed') current.run = { runId, ...result };
  });
});

function announce(text, persistent = false) {
  clearTimeout(noticeTimer);
  notice.textContent = text;
  if (!persistent) noticeTimer = setTimeout(() => { notice.textContent = ''; }, 6000);
}

function refresh() {
  try {
    state = loadBoard();
  } catch {
    state = emptyBoard();
    announce('Não foi possível ler o quadro salvo. Os dados não foram alterados.', true);
  }
  render();
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', `#${name}`);
  svg.append(use);
  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function cardButton(card, stage) {
  const button = element('button', 'card');
  button.dataset.id = card.id;
  button.setAttribute('aria-describedby', 'instructions');
  button.append(element('span', 'card-title', card.title));
  if (card.due) {
    const [, month, day] = card.due.split('-');
    const date = element('time', 'due');
    date.dateTime = card.due;
    date.append(icon(stage === 'Done' ? 'Done' : 'calendar'), `${day} ${months[Number(month) - 1]}`);
    button.append(date);
  }
  if (card.run) button.append(element('small', 'coder-status', runLabel(card.run)));
  return button;
}

function render() {
  const focused = document.activeElement?.dataset.id;
  cancelDrag();
  board.replaceChildren(...stages.map(stage => {
    const lane = element('section', 'lane');
    lane.dataset.stage = stage;
    lane.setAttribute('aria-label', stage);
    const column = element('div', 'column');
    const heading = document.createElement('h2');
    heading.append(icon(stage), stage, element('span', 'count', state[stage].length));
    column.append(heading, ...state[stage].map(card => cardButton(card, stage)));
    if (stage === 'Backlog') {
      const add = element('button', 'add');
      add.append(icon('plus'), 'Adicionar cartão');
      column.append(add);
    }
    lane.append(column);
    return lane;
  }));
  if (focused) board.querySelector(`[data-id="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  watch(state);
}

async function commit(change) {
  let message;
  try {
    const { board, conflict } = await updateBoard(change);
    state = board;
    render();
    if (!conflict) return true;
    message = conflict;
  } catch {
    message = 'Não foi possível salvar no navegador. Nenhuma alteração foi aplicada.';
  }
  if (dialog.open) formError.textContent = message;
  else announce(message);
  return false;
}

function focusCard(id) {
  const card = board.querySelector(`[data-id="${CSS.escape(id)}"]`);
  card?.focus({ preventScroll: true });
  card?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function openEditor(stage = 'Backlog', id = null) {
  const card = state[stage].find(item => item.id === id);
  editing = { stage, card };
  form.querySelector('#retry')?.remove();
  if (stage === 'Doing' && card?.run?.status === 'failed') {
    const retry = element('button', 'primary', 'Tentar novamente');
    retry.id = 'retry';
    retry.type = 'submit';
    form.querySelector('footer').prepend(retry);
  }
  document.querySelector('#editor-title').textContent = card ? 'Editar cartão' : 'Novo cartão';
  title.value = card?.title ?? '';
  description.value = card?.description ?? '';
  due.value = card?.due ?? '';
  title.setCustomValidity('');
  formError.textContent = '';
  dialog.showModal();
  title.focus();
}

newCard.addEventListener('click', () => openEditor());
board.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button?.matches('.add')) openEditor();
  if (button?.matches('.card')) openEditor(button.closest('.lane').dataset.stage, button.dataset.id);
});

document.querySelector('#cancel').addEventListener('click', () => dialog.close());
title.addEventListener('input', () => title.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!title.value.trim()) {
    title.setCustomValidity('Informe um título.');
    title.reportValidity();
    return;
  }
  const submits = [...form.querySelectorAll('[type="submit"]')];
  if (submits.some(button => button.disabled)) return;
  for (const button of submits) button.disabled = true;
  const retry = event.submitter?.id === 'retry';
  const editor = editing;
  const original = editor.card;
  const fields = { title: title.value.trim(), description: description.value, due: due.value };
  let id = original?.id;
  const saved = await commit(latest => {
    if (!original) {
      id = crypto.randomUUID();
      latest.Backlog.push({ id, ...fields });
      return;
    }
    const cards = latest[editor.stage];
    const index = cards.findIndex(item => item.id === original.id);
    const current = cards[index];
    if (!current || current.title !== original.title || current.description !== original.description || current.due !== original.due) {
      return 'O cartão foi alterado ou movido. Cancele e reabra o cartão para editar a versão atual.';
    }
    if (retry && current.run?.status !== 'failed') return 'O estado do agente mudou. Reabra o cartão.';
    cards[index] = { ...current, ...fields };
    if (retry) {
      const old = current.run;
      cards[index].run = old.unconfirmed && old.title === fields.title && old.description === fields.description
        ? { runId: old.runId, status: 'running', title: fields.title, description: fields.description }
        : newRun(cards[index]);
    }
  });
  for (const button of submits) button.disabled = false;
  if (saved && dialog.open && editing === editor) {
    dialog.close();
    focusCard(id);
  }
});

// The insertion anchor is a destination card other than the moving card; null means append.
async function moveCard(id, from, to, beforeId) {
  const reason = refusal(from, to);
  if (reason) { announce(reason); return; }
  const viewed = state;
  const saved = await commit(latest => {
    const sourceIndex = latest[from].findIndex(item => item.id === id);
    const destination = latest[to];
    const anchorExists = beforeId === null || (beforeId !== id && destination.some(item => item.id === beforeId));
    const unchangedOrder = stage => viewed[stage].length === latest[stage].length &&
      viewed[stage].every((item, i) => item.id === latest[stage][i].id);
    if (sourceIndex < 0 || !anchorExists || !unchangedOrder(from) || !unchangedOrder(to)) {
      return 'A posição dos cartões mudou. Confira o quadro e tente mover novamente.';
    }
    const [card] = latest[from].splice(sourceIndex, 1);
    const index = beforeId === null ? destination.length : destination.findIndex(item => item.id === beforeId);
    if (to === 'Doing' && from !== to) card.run = newRun(card);
    destination.splice(index, 0, card);
  });
  if (saved) {
    focusCard(id);
    const index = state[to].findIndex(item => item.id === id);
    announce(`${state[to][index].title}: ${to}, posição ${index + 1}.`);
  }
}

board.addEventListener('keydown', event => {
  const button = event.target.closest('.card');
  if (!button || !event.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  cancelDrag();
  const id = button.dataset.id;
  const stage = button.closest('.lane').dataset.stage;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const next = stages[stages.indexOf(stage) + (event.key === 'ArrowLeft' ? -1 : 1)];
    if (next) moveCard(id, stage, next, null);
  } else {
    const cards = state[stage];
    const current = cards.findIndex(card => card.id === id);
    const next = current + (event.key === 'ArrowUp' ? -1 : 1);
    if (next >= 0 && next < cards.length) moveCard(id, stage, stage, cards.filter(card => card.id !== id)[next]?.id ?? null);
  }
});
window.addEventListener('storage', event => {
  if (event.storageArea === localStorage && (event.key === storageKey || event.key === null)) refresh();
});
refresh();
