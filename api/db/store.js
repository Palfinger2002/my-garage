const { randomUUID } = require('node:crypto');

function createStore() {
  const vehicles = new Map();
  const tasks = new Map(); // taskId -> task

  const copy = (obj) => ({ ...obj });

  function findTask(vehicleId, taskId) {
    const task = tasks.get(taskId);
    return task && task.vehicleId === vehicleId ? task : null;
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
      Object.assign(vehicle, patch, { id });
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
      Object.assign(task, patch, { id: taskId, vehicleId });
      return copy(task);
    },

    deleteTask(vehicleId, taskId) {
      return findTask(vehicleId, taskId) ? tasks.delete(taskId) : false;
    },
  };
}

module.exports = { createStore };
