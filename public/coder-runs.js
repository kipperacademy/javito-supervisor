export function newRun(card) {
  if (!card.description.trim()) return { status: 'failed', message: 'Adicione uma descrição para o agente implementar.' };
  return { runId: crypto.randomUUID(), status: 'running', title: card.title, description: card.description };
}

export function runLabel(run) {
  if (run.status === 'running') return 'Javito Coder: implementando…';
  if (run.status === 'failed') return `Javito Coder: ${run.message}`;
  return `Javito Coder: ${run.summary} · ${run.branch} (${run.commit})`;
}

// Reuse the transition ID even after reload, network loss or a second tab.
export function watchRuns(settle) {
  const watching = new Set();
  async function poll(id, run) {
    let result;
    try {
      const response = await fetch('/api/runs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, runId: run.runId, title: run.title, description: run.description }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Inicie o servidor local com npm start.');
      result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Falha ao consultar o agente.');
      if (result.status === 'running') { setTimeout(() => poll(id, run), 1200); return; }
      if (!['completed', 'failed'].includes(result.status)) throw new Error('Resposta inválida do agente.');
    } catch (error) {
      // A lost response does not mean the server stopped. Rechecking an unchanged
      // request must use the same ID rather than create another commit.
      result = { ...run, unconfirmed: true, status: 'failed', message: `Não foi possível confirmar a execução. ${error.message}` };
    }
    try { await settle(id, run.runId, result); }
    finally { watching.delete(run.runId); }
  }
  return board => {
    for (const card of Object.values(board).flat()) {
      const run = card.run;
      if (run?.status !== 'running' || watching.has(run.runId)) continue;
      watching.add(run.runId);
      void poll(card.id, run);
    }
  };
}
