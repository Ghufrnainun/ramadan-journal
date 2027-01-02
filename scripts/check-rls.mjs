import { runRlsCheck } from './private/verify.mjs';

try {
  await runRlsCheck();
} catch (error) {
  console.error('RLS guard check failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
