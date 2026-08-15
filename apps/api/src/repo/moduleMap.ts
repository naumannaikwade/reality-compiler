import path from 'node:path';
import type { ModuleKind, RepoFile } from '../contracts';

// Directories we never descend into. Keeps the scan bounded and fast.
export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  'out',
  'coverage',
  '.turbo',
  '.cache',
  'generated',
]);

const TEXT_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.prisma',
  '.json',
  '.css',
  '.scss',
  '.md',
  '.yml',
  '.yaml',
  '.env',
  '.sql',
  '.html',
]);

export function isTextFile(p: string): boolean {
  return TEXT_EXTENSIONS.has(path.extname(p).toLowerCase());
}

export function detectLanguage(p: string): string {
  const ext = path.extname(p).toLowerCase();
  switch (ext) {
    case '.ts':
      return 'TypeScript';
    case '.tsx':
      return 'TypeScript (React)';
    case '.jsx':
      return 'JavaScript (React)';
    case '.js':
    case '.mjs':
    case '.cjs':
      return 'JavaScript';
    case '.prisma':
      return 'Prisma';
    case '.json':
      return 'JSON';
    case '.css':
    case '.scss':
      return 'CSS';
    case '.md':
      return 'Markdown';
    default:
      return ext.replace('.', '').toUpperCase() || 'unknown';
  }
}

// Classify a repo-relative file path into a module name + kind.
export function classifyPath(relPath: string): { module: string; kind: ModuleKind; language: string } {
  const normalized = relPath.replace(/\\/g, '/');
  const segments = normalized.split('/');
  const base = segments[segments.length - 1] ?? '';
  const language = detectLanguage(base);

  // backend route files:  .../routes/<name>.routes.js
  const routeMatch = normalized.match(/routes\/([^/]+?)\.routes\.(js|ts|mjs|cjs)$/);
  if (routeMatch) return { module: routeMatch[1], kind: 'route', language };

  // services
  const serviceMatch = normalized.match(/services\/([^/]+?)(?:\.service)?\.(js|ts|mjs|cjs)$/);
  if (serviceMatch) return { module: serviceMatch[1], kind: 'service', language };

  // controllers
  const controllerMatch = normalized.match(/controllers\/([^/]+?)(?:\.controller)?\.(js|ts|mjs|cjs)$/);
  if (controllerMatch) return { module: controllerMatch[1], kind: 'service', language };

  // models (mongoose/sequelize style)
  const modelMatch = normalized.match(/models\/([^/]+?)(?:\.model)?\.(js|ts|mjs|cjs)$/);
  if (modelMatch) return { module: modelMatch[1], kind: 'model', language };

  // middleware
  const mwMatch = normalized.match(/middleware\/([^/]+?)(?:\.middleware)?\.(js|ts|mjs|cjs)$/);
  if (mwMatch) return { module: mwMatch[1], kind: 'middleware', language };

  // prisma schema
  if (base === 'schema.prisma' || normalized.includes('prisma/')) {
    return { module: 'prisma', kind: 'schema', language };
  }

  // config
  if (normalized.includes('/config/') || base.endsWith('.config.ts') || base.endsWith('.config.js')) {
    return { module: 'config', kind: 'config', language };
  }

  // utils / lib
  if (normalized.includes('/utils/') || normalized.includes('/lib/') || normalized.includes('/context/')) {
    return { module: 'lib', kind: 'util', language };
  }

  // tests
  if (/\.(test|spec)\.(js|ts|jsx|tsx|mjs|cjs)$/.test(base) || normalized.includes('/test/') || normalized.includes('/__tests__/')) {
    return { module: base.replace(/\.(test|spec)\.[^.]+$/, ''), kind: 'test', language };
  }

  // frontend app router pages
  if (normalized.includes('/app/') && /\.(jsx|tsx|js|ts)$/.test(base)) {
    return { module: 'page:' + normalized.replace(/\.(jsx|tsx|js|ts)$/, ''), kind: 'page', language };
  }

  // frontend components
  if (normalized.includes('/components/') && /\.(jsx|tsx|js|ts)$/.test(base)) {
    return { module: base.replace(/\.(jsx|tsx|js|ts)$/, ''), kind: 'component', language };
  }

  // server bootstrap
  if (base === 'server.js' || base === 'server.ts' || base === 'index.js' || base === 'index.ts') {
    return { module: 'server', kind: 'config', language };
  }

  return { module: segments[0] ?? 'root', kind: 'other', language };
}

// Pull HTTP route declarations out of an Express router file.
export function extractRouteMethods(src: string): { method: string; path: string }[] {
  const out: { method: string; path: string }[] = [];
  const re = /router\.(get|post|put|delete|patch)\(\s*["'`]([^"'`]+)["'`]/g;
  for (const m of src.matchAll(re)) {
    out.push({ method: m[1].toUpperCase(), path: m[2] });
  }
  return out;
}

// Parse app.use(...) mount points and the imports they reference, so we can
// reconstruct the full public route table (e.g. POST /api/repos/:repoId/star).
export function parseRouteMounts(serverSrc: string): { mount: string; file: string }[] {
  const importMap = new Map<string, string>();
  for (const m of serverSrc.matchAll(/import\s+(\w+)\s+from\s+["']([^"']+)["']/g)) {
    importMap.set(m[1], m[2]);
  }
  const mounts: { mount: string; file: string }[] = [];
  for (const m of serverSrc.matchAll(/app\.use\(\s*["'`]([^"'`]+)["'`]\s*,\s*(\w+)/g)) {
    mounts.push({ mount: m[1], file: importMap.get(m[2]) ?? '' });
  }
  return mounts;
}

// Extract Prisma model names from a schema.
export function extractModels(schemaSrc: string): string[] {
  const models: string[] = [];
  for (const m of schemaSrc.matchAll(/^model\s+(\w+)\s*\{/gm)) {
    models.push(m[1]);
  }
  return models;
}

// Build a FileList-friendly object.
export function toRepoFile(relPath: string): RepoFile {
  const c = classifyPath(relPath);
  return { path: relPath, module: c.module, kind: c.kind, language: c.language };
}
