import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDockerPs } from '../src/collectors/docker.js';

test('parseDockerPs extracts state and health', () => {
  const text = [
    JSON.stringify({ Names: 'web', Image: 'nginx', State: 'running', Status: 'Up 3 hours (healthy)' }),
    JSON.stringify({ Names: 'db', Image: 'postgres', State: 'running', Status: 'Up 1 minute (unhealthy)' }),
    JSON.stringify({ Names: 'old', Image: 'busybox', State: 'exited', Status: 'Exited (0) 2 days ago' }),
  ].join('\n');
  assert.deepEqual(
    parseDockerPs(text).map((c) => [c.name, c.state, c.health]),
    [['web', 'running', 'healthy'], ['db', 'running', 'unhealthy'], ['old', 'exited', null]],
  );
});
