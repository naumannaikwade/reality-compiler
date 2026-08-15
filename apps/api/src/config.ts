import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// here = <repo>/apps/api/src  ->  repo root = ../../../
const repoRoot = path.resolve(here, '../../../');
loadEnv({ path: path.join(repoRoot, '.env') });

// Default target project: the sibling "github-clone" directory next to
// this repository. Overridable via TARGET_REPO_PATH in .env.
const defaultTarget = path.resolve(here, '../../../../github-clone');

export const env = {
  repoRoot,
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  targetRepoPath: process.env.TARGET_REPO_PATH?.trim() || defaultTarget,
  featherlessApiKey: process.env.FEATHERLESS_API_KEY?.trim() ?? '',
  featherlessBaseUrl: (process.env.FEATHERLESS_BASE_URL ?? 'https://api.featherless.ai/v1').replace(/\/$/, ''),
  featherlessModel: process.env.FEATHERLESS_MODEL ?? 'meta-llama/Llama-3.3-70B-Instruct',
  forceDeterministic: (process.env.FORCE_DETERMINISTIC ?? 'false') === 'true',
  featherlessMaxTokens: Number(process.env.FEATHERLESS_MAX_TOKENS ?? 2048),
  featherlessTimeoutMs: Number(process.env.FEATHERLESS_TIMEOUT_MS ?? 90000),
};
