import assert from 'node:assert/strict';
import test from 'node:test';
import { fastAbuseCheck } from '../src/modules/ai/moderation.service.js';

test('fastAbuseCheck allows normal cricket banter and blocks explicit abuse', () => {
  assert.equal(fastAbuseCheck('What a yorker by Bumrah!').allowed, true);
  assert.equal(fastAbuseCheck('RCB gonna chase this in 18 overs!').allowed, true);

  const blocked = fastAbuseCheck('You are an asshole');
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.reason);

  const threat = fastAbuseCheck('kill yourself');
  assert.equal(threat.allowed, false);
});
