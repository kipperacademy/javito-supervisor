import express from 'express';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const requestSchema = z.object({
  runId: z.uuid(), id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  title: z.string().trim().min(1).max(500), description: z.string().trim().min(1).max(16000),
});

export function createApp({ publicDir, jobsDir, execute }) {
  const app = express();
  const active = new Set();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const host = req.get('host');
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return res.sendStatus(403);
    res.set('X-Content-Type-Options', 'nosniff');
    if (req.path.startsWith('/api/')) {
      res.set('Cache-Control', 'no-store');
      if (req.get('origin') !== `http://${host}` || !req.is('application/json')) return res.sendStatus(403);
    }
    next();
  });
  app.post('/api/runs', express.json({ limit: '128kb' }), (req, res) => {
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Informe título e descrição válidos (até 500 e 16.000 caracteres).' });
    const { runId, ...card } = parsed.data;
    const path = join(jobsDir, `${runId}.json`);
    if (active.has(runId)) return res.status(202).json({ status: 'running' });
    if (existsSync(path)) {
      const job = JSON.parse(readFileSync(path, 'utf8'));
      if (job.status === 'running') return res.json({ status: 'failed', message: 'Execução interrompida. Confira a branch do cartão antes de tentar novamente.' });
      return res.json(job);
    }
    if (active.size >= 4) return res.status(429).json({ error: 'O agente está ocupado. Tente novamente em alguns instantes.' });
    writeFileSync(path, JSON.stringify({ status: 'running' }), { flag: 'wx', mode: 0o600 });
    active.add(runId);
    Promise.resolve().then(() => execute(card)).then(
      result => ({ status: 'completed', ...result }),
      error => ({ status: 'failed', message: error.status ? `Falha no serviço do modelo (HTTP ${error.status}).` : String(error.message).slice(0, 500) }),
    ).then(result => {
      writeFileSync(`${path}.tmp`, JSON.stringify(result), { mode: 0o600 });
      renameSync(`${path}.tmp`, path);
    }).catch(() => console.error('Falha ao registrar resultado do Javito Coder:', runId)).finally(() => active.delete(runId));
    res.status(202).json({ status: 'running' });
  });
  app.use(express.static(publicDir, { dotfiles: 'deny', index: 'index.html' }));
  app.use((error, req, res, next) => res.status(error.status || 500).json({ error: 'Não foi possível processar a solicitação.' }));
  return app;
}
