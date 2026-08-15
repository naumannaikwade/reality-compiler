import { createApp } from './app';
import { env } from './config';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`\n  Reality Compiler API`);
  console.log(`  ───────────────────────────────`);
  console.log(`  http://localhost:${env.port}/api/health`);
  console.log(`  target repo: ${env.targetRepoPath}`);
  console.log('');
});

function shutdown(signal: string) {
  console.log(`${signal} received; shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
