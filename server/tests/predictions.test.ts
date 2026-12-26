import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getBucketForRuns,
  scorePrediction,
} from '../src/modules/predictions/predictions.logic.js';

test('getBucketForRuns classifies runs into 0-5, 6-10, and 11+', () => {
  assert.equal(getBucketForRuns(0), '0-5');
  assert.equal(getBucketForRuns(5), '0-5');
  assert.equal(getBucketForRuns(6), '6-10');
  assert.equal(getBucketForRuns(10), '6-10');
  assert.equal(getBucketForRuns(11), '11+');
  assert.equal(getBucketForRuns(24), '11+');
});

test('scorePrediction awards 10 for exact, 3 for adjacent, and 0 for opposite bucket', () => {
  assert.deepEqual(scorePrediction('0-5', 4), { points: 10, actualBucket: '0-5' });
  assert.deepEqual(scorePrediction('0-5', 8), { points: 3, actualBucket: '6-10' });
  assert.deepEqual(scorePrediction('0-5', 14), { points: 0, actualBucket: '11+' });

  assert.deepEqual(scorePrediction('6-10', 9), { points: 10, actualBucket: '6-10' });
  assert.deepEqual(scorePrediction('6-10', 2), { points: 3, actualBucket: '0-5' });
  assert.deepEqual(scorePrediction('6-10', 12), { points: 3, actualBucket: '11+' });

  assert.deepEqual(scorePrediction('11+', 15), { points: 10, actualBucket: '11+' });
  assert.deepEqual(scorePrediction('11+', 7), { points: 3, actualBucket: '6-10' });
  assert.deepEqual(scorePrediction('11+', 3), { points: 0, actualBucket: '0-5' });
});
