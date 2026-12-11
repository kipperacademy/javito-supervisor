import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const exec = promisify(execFile);
export const git = async (cwd, ...args) => (await exec('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd })).stdout.trimEnd();
const editable = path => /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(?:js|mjs|cjs|ts|css|html|md|json|txt)$/.test(path)
  && !path.split('/').includes('node_modules') && !/(?:^|\/)(?:credentials|secrets)(?:\.|\/)/i.test(path);

// Never follow symlinks (including directory components). The worktree is private
// to this invocation; neither the model nor the generated code gets a shell.
export function filesIn(root) {
  async function resolve(path) {
    if (!editable(path)) throw new Error('Caminho ou tipo de arquivo não permitido.');
    let file = root;
    for (const part of path.split('/')) {
      file = join(file, part);
      try {
        if ((await lstat(file)).isSymbolicLink()) throw new Error('Link simbólico não permitido.');
      } catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
    return file;
  }
  return {
    list: async () => (await git(root, 'ls-files', '-z')).split('\0').filter(editable),
    async read(path) {
      const file = await resolve(path);
      const stat = await lstat(file);
      if (!stat.isFile() || stat.size > 192 * 1024) throw new Error('Arquivo não suportado ou muito grande.');
      return readFile(file, 'utf8');
    },
    async write(path, content) {
      const file = await resolve(path);
      if (Buffer.byteLength(content) > 192 * 1024) throw new Error('Arquivo muito grande.');
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
      return 'Arquivo salvo.';
    },
  };
}

export async function implementCard(repo, card, implement) {
  const branch = branchFor(card.id);
  const temp = await mkdtemp(join(tmpdir(), 'javito-coder-'));
  const tree = join(temp, 'projeto');
  let attached = false;
  try {
    const exists = await git(repo, 'branch', '--list', branch);
    await git(repo, 'worktree', 'add', ...(exists ? [tree, branch] : ['-b', branch, tree, 'HEAD']));
    attached = true;
    const summary = await implement(card, filesIn(tree));
    await git(tree, 'add', '-A');
    const paths = (await git(tree, 'diff', '--cached', '--name-only', '-z')).split('\0').filter(Boolean);
    if (!paths.length) throw new Error('O agente não produziu alterações.');
    for (const path of paths.filter(path => /\.(?:[mc]?js)$/.test(path))) {
      try { await exec(process.execPath, ['--check', join(tree, path)]); }
      catch { throw new Error(`Falha de sintaxe em ${path}.`); }
    }
    await git(tree, '-c', 'user.name=Javito Coder', '-c', 'user.email=javito@localhost', 'commit', '--no-gpg-sign', '-m', `Javito Coder: ${card.title}`);
    return { branch, commit: await git(tree, 'rev-parse', '--short', 'HEAD'), summary };
  } finally {
    if (attached) await git(repo, 'worktree', 'remove', '--force', tree);
    await rm(temp, { recursive: true, force: true });
  }
}

export function branchFor(id) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error('Identificador de cartão inválido.');
  return `javito/card-${id}`;
}
