import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createApp } from './app.js';
import { javitoCoder } from './javito-coder.js';
import { git, implementCard } from './workspace.js';

const repo = resolve(import.meta.dirname, '..');
const jobsDir = resolve(repo, await git(repo, 'rev-parse', '--git-path', 'javito-runs'));
await mkdir(jobsDir, { recursive: true, mode: 0o700 });
const app = createApp({ publicDir: join(repo, 'public'), jobsDir, execute(card) {
  if (!process.env.OPENAI_API_KEY) throw new Error('Configure OPENAI_API_KEY no servidor e tente novamente.');
  return implementCard(repo, card, javitoCoder);
} });
const port = Number(process.env.PORT || 8000);
app.listen(port, '127.0.0.1', () => console.log(`JavitoSupervisor: http://127.0.0.1:${port}`));
