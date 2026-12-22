import { runAutomatedTestSuite } from './suite';

const summary = runAutomatedTestSuite();

for (const r of summary.results) {
  const tag = r.passed ? 'PASS' : 'FAIL';
  console.log(`${tag}  [${r.category}] ${r.name} (${r.durationMs} ms)`);
  if (!r.passed && r.error) {
    console.error(`      -> ${r.error}`);
  }
}

console.log('\n--------------------------------------------');
console.log(
  `Tests: ${summary.passed} passed, ${summary.failed} failed, ${summary.total} total (${summary.durationMs} ms)`,
);

if (summary.failed > 0) {
  process.exit(1);
}
