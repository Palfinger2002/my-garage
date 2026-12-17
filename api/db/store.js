const { randomUUID } = require('node:crypto');

function createStore() {
  const vehicles = new Map();
  const tasks = new Map(); // taskId -> task

  const copy = (obj) => ({ ...obj });

  // Merges a patch into a stored object. A null in the patch means "remove this field", so a
  // stored object never holds null. The fixed fields (id, vehicleId) always win, even over a null.
  // Validation (which fields may be null) is the routes' job.
  function applyPatch(target, patch, fixed) {
    Object.assign(target, patch, fixed);
    for (const [field, value] of Object.entries(patch)) {
      if (value === null && !(field in fixed)) delete target[field];
    }
  }

  function findTask(vehicleId, taskId) {
    const task = tasks.get(taskId);
    return task && task.vehicleId === vehicleId ? task : null;
  }

  // A done task is service history. If it was done at a higher mileage than the vehicle shows, the
  // vehicle has been driven that far, so raise it. Never lowers (past records are allowed), and never
  // writes a non-number. Done here, not in the routes, so a task and its vehicle can't get out of step.
  function raiseVehicleMileage(task) {
    if (task.status !== 'done') return;
    const { mileageAtCompletion } = task;
    if (typeof mileageAtCompletion !== 'number' || !Number.isFinite(mileageAtCompletion)) return;
    const vehicle = vehicles.get(task.vehicleId);
    if (vehicle && !(vehicle.mileage >= mileageAtCompletion)) vehicle.mileage = mileageAtCompletion;
  }

  return {
    createVehicle(data) {
      const vehicle = { ...data, id: randomUUID() };
      vehicles.set(vehicle.id, vehicle);
      return copy(vehicle);
    },

    listVehicles() {
      return [...vehicles.values()].map(copy);
    },

    getVehicle(id) {
      const vehicle = vehicles.get(id);
      return vehicle ? copy(vehicle) : null;
    },

    updateVehicle(id, patch) {
      const vehicle = vehicles.get(id);
      if (!vehicle) return null;
      applyPatch(vehicle, patch, { id });
      return copy(vehicle);
    },

    deleteVehicle(id) {
      if (!vehicles.delete(id)) return false;
      for (const [taskId, task] of tasks) {
        if (task.vehicleId === id) tasks.delete(taskId);
      }
      return true;
    },

    createTask(vehicleId, data) {
      if (!vehicles.has(vehicleId)) return null;
      const task = { ...data, id: randomUUID(), vehicleId };
      tasks.set(task.id, task);
      raiseVehicleMileage(task);
      return copy(task);
    },

    listTasks(vehicleId) {
      if (!vehicles.has(vehicleId)) return null;
      return [...tasks.values()].filter((t) => t.vehicleId === vehicleId).map(copy);
    },

    getTask(vehicleId, taskId) {
      const task = findTask(vehicleId, taskId);
      return task ? copy(task) : null;
    },

    updateTask(vehicleId, taskId, patch) {
      const task = findTask(vehicleId, taskId);
      if (!task) return null;
      applyPatch(task, patch, { id: taskId, vehicleId });
      raiseVehicleMileage(task);
      return copy(task);
    },

    deleteTask(vehicleId, taskId) {
      return findTask(vehicleId, taskId) ? tasks.delete(taskId) : false;
    },
  };
}

module.exports = { createStore };
