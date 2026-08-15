import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ModuleInfo, RepoContext, RepoFile } from '../contracts';
import {
  IGNORED_DIRS,
  classifyPath,
  extractModels,
  extractRouteMethods,
  isTextFile,
  parseRouteMounts,
} from './moduleMap';

const MAX_FILES = 5000;
const MAX_READ_BYTES = 512 * 1024; // 512KB per file we parse

async function walk(dir: string, out: string[], count = { n: 0 }): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (count.n >= MAX_FILES) return;
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      await walk(path.join(dir, entry.name), out, count);
    } else if (entry.isFile()) {
      out.push(path.join(dir, entry.name));
      count.n += 1;
    }
  }
}

async function readIfSmall(p: string): Promise<string> {
  try {
    const stat = await fs.stat(p);
    if (stat.size > MAX_READ_BYTES) return '';
    return await fs.readFile(p, 'utf8');
  } catch {
    return '';
  }
}

async function detectStack(pkgPaths: string[], files: RepoFile[]): Promise<RepoContext['stack']> {
  const backend: string[] = [];
  const frontend: string[] = [];
  const database: string[] = [];

  // Read package.json files so we can detect real dependencies, not just paths.
  let pkgText = '';
  for (const p of pkgPaths) {
    pkgText += (await readIfSmall(p)) + '\n';
  }
  const hasDep = (re: RegExp) => re.test(pkgText);
  const hasPath = (re: RegExp) => files.some((f) => re.test(f.path));

  if (hasDep(/"express"\s*:/)) backend.push('Express');
  if (hasDep(/"next"\s*:/)) frontend.push('Next.js');
  if (hasDep(/"react"\s*:/)) frontend.push('React');
  if (hasDep(/"tailwindcss"\s*:/)) frontend.push('Tailwind CSS');
  if (hasDep(/"prisma"\s*:/) || hasPath(/schema\.prisma$/)) {
    backend.push('Prisma');
    database.push('PostgreSQL');
  }
  if (hasDep(/"typescript"\s*:/) && hasPath(/\.tsx?$/)) backend.push('TypeScript');
  if (backend.length) backend.unshift('Node.js');

  return {
    backend: [...new Set(backend)],
    frontend: [...new Set(frontend)],
    database: [...new Set(database)],
  };
}

export async function scanRepo(rootPath: string): Promise<RepoContext> {
  const name = path.basename(path.resolve(rootPath));
  const empty: RepoContext = {
    rootPath,
    name,
    stack: { backend: [], frontend: [], database: [] },
    modules: [],
    files: [],
    routes: [],
    models: [],
    tests: [],
    summary: { totalFiles: 0, totalModules: 0, routes: 0, models: 0, tests: 0 },
  };

  let exists = false;
  try {
    const stat = await fs.stat(rootPath);
    exists = stat.isDirectory();
  } catch {
    exists = false;
  }
  if (!exists) return { ...empty, rootPath };

  const absFiles: string[] = [];
  await walk(rootPath, absFiles);
  const pkgPaths = absFiles.filter((p) => path.basename(p) === 'package.json');

  const files: RepoFile[] = [];
  for (const abs of absFiles) {
    const rel = path.relative(rootPath, abs).replace(/\\/g, '/');
    if (rel === 'package.json' || rel.endsWith('/package.json')) continue;
    const rf = { path: rel, ...classifyPath(rel) };
    files.push(rf);
  }

  // Group files into modules.
  const moduleMap = new Map<string, ModuleInfo>();
  for (const f of files) {
    if (f.kind === 'other') continue;
    const key = `${f.module}::${f.kind}`;
    if (!moduleMap.has(key)) {
      moduleMap.set(key, { name: f.module, path: f.path, kind: f.kind, language: f.language, files: [] });
    }
    moduleMap.get(key)!.files.push(f.path);
  }
  const modules = [...moduleMap.values()];

  // Extract routes from backend server + route files.
  const routes: string[] = [];
  const routeFiles = files.filter((f) => f.kind === 'route');
  const routeMethods = new Map<string, { method: string; path: string }[]>();

  for (const rf of routeFiles) {
    const src = await readIfSmall(path.join(rootPath, rf.path));
    if (src) routeMethods.set(rf.path, extractRouteMethods(src));
  }

  // Find the server bootstrap to resolve mount prefixes.
  const serverFile = files.find((f) => /(^|\/)(server|index|app)\.(js|ts|mjs|cjs)$/.test(f.path));
  let mounts: { mount: string; file: string }[] = [];
  if (serverFile) {
    const src = await readIfSmall(path.join(rootPath, serverFile.path));
    if (src) mounts = parseRouteMounts(src);
  }

  for (const m of mounts) {
    // match mount to a route file by basename
    const target = routeFiles.find((rf) => {
      const base = rf.path.split('/').pop() ?? '';
      return m.file.endsWith(base) || m.file.includes(rf.module);
    });
    if (!target) {
      routes.push(m.mount);
      continue;
    }
    const methods = routeMethods.get(target.path) ?? [];
    for (const rm of methods) {
      const full = (m.mount.replace(/\/$/, '') + '/' + rm.path.replace(/^\//, ''))
        .replace(/\/+/g, '/')
        .replace(/\/+$/, '');
      routes.push(`${rm.method} ${full}`);
    }
  }

  // Models from prisma schema.
  let models: string[] = [];
  const schemaFile = files.find((f) => f.path.endsWith('schema.prisma'));
  if (schemaFile) {
    const src = await readIfSmall(path.join(rootPath, schemaFile.path));
    if (src) models = extractModels(src);
  }

  const tests = files.filter((f) => f.kind === 'test').map((f) => f.path);

  return {
    rootPath,
    name,
    stack: await detectStack(pkgPaths, files),
    modules,
    files,
    routes,
    models,
    tests,
    summary: {
      totalFiles: files.length,
      totalModules: modules.length,
      routes: routes.length,
      models: models.length,
      tests: tests.length,
    },
  };
}
