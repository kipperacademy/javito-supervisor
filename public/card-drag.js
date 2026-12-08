// Pointer capture keeps the same drag alive across columns and while the board scrolls.
export function enableCardDrag(board, moveCard) {
  let drag = null;
  let frame;
  let suppressClick = false;
  let markedLane, markedCard;

  function clearMarks() {
    markedLane?.classList.remove('drop-target');
    markedCard?.classList.remove('drop-before', 'drop-after');
    markedLane = markedCard = null;
  }

  function destination(x, y) {
    const hit = document.elementFromPoint(x, y);
    if (!hit || !board.contains(hit)) return null;
    const lane = [...board.children].find(node => {
      const rect = node.getBoundingClientRect();
      return x >= rect.left && x <= rect.right && y >= rect.top;
    });
    if (!lane) return null;
    const cards = [...lane.querySelectorAll('.card')].filter(node => node !== drag.source);
    const before = cards.find(node => {
      const rect = node.getBoundingClientRect();
      return y < rect.top + rect.height / 2;
    });
    return { lane, before, last: cards.at(-1) };
  }

  function updatePreview() {
    const { preview, x, y, offsetX, offsetY } = drag;
    preview.style.left = `${x - offsetX}px`;
    preview.style.top = `${y - offsetY}px`;
    clearMarks();
    const target = destination(x, y);
    if (!target) return;
    markedLane = target.lane;
    markedCard = target.before ?? target.last;
    markedLane.classList.add('drop-target');
    markedCard?.classList.add(target.before ? 'drop-before' : 'drop-after');
  }

  function edgeSpeed(point, start, end) {
    const edge = 42;
    if (point < start || point > end) return 0;
    if (point < start + edge) return -Math.ceil((start + edge - point) / 3);
    if (point > end - edge) return Math.ceil((point - end + edge) / 3);
    return 0;
  }
  function autoScroll() {
    const rect = board.getBoundingClientRect();
    const dx = edgeSpeed(drag.x, rect.left, rect.right);
    const dy = edgeSpeed(drag.y, rect.top, rect.bottom);
    if (dx || dy) {
      board.scrollBy(dx, dy);
      updatePreview();
    }
    frame = requestAnimationFrame(autoScroll);
  }

  function finish() {
    if (!drag) return;
    const { source, pointerId, preview } = drag;
    drag = null;
    cancelAnimationFrame(frame);
    clearMarks();
    preview?.remove();
    source.classList.remove('drag-source');
    document.body.classList.remove('dragging');
    if (source.hasPointerCapture(pointerId)) source.releasePointerCapture(pointerId);
  }

  board.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    suppressClick = false;
    const source = event.target.closest('.card');
    if (!source) return;
    const { left, top } = source.getBoundingClientRect();
    const { clientX: x, clientY: y, pointerId } = event;
    drag = { source, pointerId, startX: x, startY: y, offsetX: x - left, offsetY: y - top, x, y };
    source.setPointerCapture(pointerId);
  });
  board.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.preview) {
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < 6) return;
      suppressClick = true;
      const preview = drag.source.cloneNode(true);
      preview.removeAttribute('data-id');
      preview.classList.add('drag-preview');
      preview.setAttribute('aria-hidden', 'true');
      preview.inert = true;
      preview.style.width = `${drag.source.getBoundingClientRect().width}px`;
      document.body.append(preview);
      drag.preview = preview;
      drag.source.classList.add('drag-source');
      document.body.classList.add('dragging');
      frame = requestAnimationFrame(autoScroll);
    }
    updatePreview();
  });
  board.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const target = drag.preview && destination(event.clientX, event.clientY);
    const { source } = drag;
    const from = source.closest('.lane').dataset.stage;
    finish();
    if (target) moveCard(source.dataset.id, from, target.lane.dataset.stage, target.before?.dataset.id ?? null);
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    board.addEventListener(type, event => { if (drag?.pointerId === event.pointerId) finish(); });
  }
  window.addEventListener('blur', finish);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') finish(); });
  board.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClick = false;
    }
  }, true);
  return finish;
}
