const test = require('node:test');
const assert = require('node:assert/strict');

test('ISO week range handles year boundaries and rejects invalid week IDs', () => {
  const { getIsoWeekId, getIsoWeekRange } = require('../services/weekRange');

  assert.deepEqual(getIsoWeekRange('2099-W01'), {
    start: '2098-12-28 16:00:00',
    end: '2099-01-04 16:00:00',
  });
  assert.deepEqual(getIsoWeekRange('2026-W53'), {
    start: '2026-12-27 16:00:00',
    end: '2027-01-03 16:00:00',
  });
  assert.equal(getIsoWeekId(new Date('2098-12-28T16:30:00.000Z')), '2099-W01');
  assert.equal(getIsoWeekId(new Date('2099-01-04T16:30:00.000Z')), '2099-W02');

  assert.throws(() => getIsoWeekRange('2099-W00'), /Invalid ISO week ID/);
  assert.throws(() => getIsoWeekRange('2099-W54'), /Invalid ISO week ID/);
  assert.throws(() => getIsoWeekRange('2099-W1'), /Invalid ISO week ID/);
  assert.throws(() => getIsoWeekRange('not-a-week'), /Invalid ISO week ID/);
});
