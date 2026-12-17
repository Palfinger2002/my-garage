import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { deleteVehicleMessage, groupTasksByStatus, nextStatuses } from './tasks.ts';
import type { Task, TaskStatus } from './types.ts';

let counter = 0;
function makeTask(status: TaskStatus, title = `task ${++counter}`): Task {
  return {
    id: `id-${counter}`,
    vehicleId: 'vehicle-1',
    title,
    category: 'repair',
    status,
    priority: 'medium',
  };
}

describe('groupTasksByStatus', () => {
  it('returns three empty columns for no tasks', () => {
    assert.deepEqual(groupTasksByStatus([]), { planned: [], in_progress: [], done: [] });
  });

  it('puts each task into the column of its status', () => {
    const planned = makeTask('planned');
    const inProgress = makeTask('in_progress');
    const done = makeTask('done');

    const groups = groupTasksByStatus([done, planned, inProgress]);

    assert.deepEqual(groups.planned, [planned]);
    assert.deepEqual(groups.in_progress, [inProgress]);
    assert.deepEqual(groups.done, [done]);
  });

  it('keeps the original order inside a column', () => {
    const first = makeTask('planned', 'first');
    const other = makeTask('done', 'other');
    const second = makeTask('planned', 'second');
    const third = makeTask('planned', 'third');

    const groups = groupTasksByStatus([first, other, second, third]);

    assert.deepEqual(
      groups.planned.map((t) => t.title),
      ['first', 'second', 'third'],
    );
  });

  it('does not change the input array', () => {
    const tasks = [makeTask('done'), makeTask('planned')];
    const copy = [...tasks];

    groupTasksByStatus(tasks);

    assert.deepEqual(tasks, copy);
  });

  it('returns the same task objects, not copies', () => {
    const task = makeTask('in_progress');
    assert.equal(groupTasksByStatus([task]).in_progress[0], task);
  });
});

describe('nextStatuses', () => {
  it('offers the two other statuses, in column order', () => {
    assert.deepEqual(nextStatuses('planned'), ['in_progress', 'done']);
    assert.deepEqual(nextStatuses('in_progress'), ['planned', 'done']);
    assert.deepEqual(nextStatuses('done'), ['planned', 'in_progress']);
  });

  it('never offers the current status', () => {
    for (const status of ['planned', 'in_progress', 'done'] as const) {
      assert.ok(!nextStatuses(status).includes(status));
    }
  });
});

describe('deleteVehicleMessage', () => {
  it('says there are no tasks for 0', () => {
    assert.equal(deleteVehicleMessage(0), 'This vehicle has no tasks.');
  });

  it('uses the singular for 1', () => {
    assert.equal(deleteVehicleMessage(1), 'Its 1 task will be deleted too.');
  });

  it('uses the plural for more than 1', () => {
    assert.equal(deleteVehicleMessage(2), 'Its 2 tasks will be deleted too.');
    assert.equal(deleteVehicleMessage(11), 'Its 11 tasks will be deleted too.');
  });
});
