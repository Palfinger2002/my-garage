import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, Task as TaskRow, Vehicle as VehicleRow } from '../generated/prisma/client.ts';
import type { Task, TaskPatch, Vehicle, VehiclePatch } from '../types.ts';
import { prisma } from './client.ts';

export type Store = ReturnType<typeof createStore>;

// What replaceAll takes.
export type VehicleWithTasks = Vehicle & { tasks: Omit<Task, 'vehicleId'>[] };

// The fields a caller may write. id and vehicleId are not here, so the ones in the data or in a
// patch are ignored.
const VEHICLE_FIELDS = ['type', 'name', 'make', 'model', 'year', 'mileage'] as const;
const TASK_FIELDS = [
  'title',
  'category',
  'status',
  'priority',
  'estimatedCost',
  'actualCost',
  'completedAt',
  'mileageAtCompletion',
  'notes',
] as const;

// Keeps only the listed fields. For Prisma, a field that is left out is not changed, and null
// empties the column.
function pick<T extends object, K extends keyof T>(data: T, fields: readonly K[]): Pick<T, K> {
  return Object.fromEntries(fields.filter((f) => f in data).map((f) => [f, data[f]])) as Pick<T, K>;
}

// The columns to write for a task. A mileageAtCompletion that is not a finite number is saved as
// not set: the database would reject it.
function taskColumns<T extends TaskPatch>(data: T) {
  const columns = pick(data, TASK_FIELDS);
  const mileage: unknown = columns.mileageAtCompletion;
  if (mileage !== undefined && !Number.isFinite(mileage)) columns.mileageAtCompletion = null as T['mileageAtCompletion'];
  return columns;
}

// An empty column (NULL) is a field that is not set: the API leaves it out, it never sends null.
// Every returned field is listed, so the internal "seq" column stays inside.
function toVehicle(row: VehicleRow): Vehicle {
  const vehicle: Vehicle = {
    id: row.id,
    type: row.type as Vehicle['type'],
    name: row.name,
    make: row.make,
    model: row.model,
    mileage: row.mileage,
  };
  if (row.year !== null) vehicle.year = row.year;
  return vehicle;
}

function toTask(row: TaskRow): Task {
  const task: Task = {
    id: row.id,
    vehicleId: row.vehicleId,
    title: row.title,
    category: row.category as Task['category'],
    status: row.status as Task['status'],
    priority: row.priority as Task['priority'],
  };
  if (row.estimatedCost !== null) task.estimatedCost = row.estimatedCost;
  if (row.actualCost !== null) task.actualCost = row.actualCost;
  if (row.completedAt !== null) task.completedAt = row.completedAt;
  if (row.mileageAtCompletion !== null) task.mileageAtCompletion = row.mileageAtCompletion;
  if (row.notes !== null) task.notes = row.notes;
  return task;
}

// Locks the vehicle's row until the transaction ends, so changes to one vehicle and its tasks
// happen one at a time. Returns what is in the row now, or null if there is no such vehicle.
// Always lock the vehicle before touching its tasks: one order for everyone means no deadlocks.
async function lockVehicle(tx: Prisma.TransactionClient, id: string): Promise<{ mileage: number } | null> {
  const rows = await tx.$queryRaw<{ mileage: number }[]>`SELECT "mileage" FROM "Vehicle" WHERE "id" = ${id} FOR UPDATE`;
  return rows[0] ?? null;
}

// A done task is service history. If it was done at a higher mileage than the vehicle shows, the
// vehicle has been driven that far, so raise it. Never lowers (past records are allowed).
// The one business rule in the store: the task and the mileage are saved together or not at all.
async function raiseVehicleMileage(tx: Prisma.TransactionClient, task: TaskRow) {
  const { status, mileageAtCompletion, vehicleId } = task;
  if (status !== 'done' || mileageAtCompletion === null) return;
  await tx.vehicle.updateMany({
    where: { id: vehicleId, mileage: { lt: mileageAtCompletion } },
    data: { mileage: mileageAtCompletion },
  });
}

export function createStore(db: PrismaClient = prisma) {
  return {
    // The smallest query there is. Throws when the database can't be reached.
    async ping(): Promise<void> {
      await db.$queryRaw`SELECT 1`;
    },

    // Deletes everything and saves the given garage, with the given ids. In one transaction: nobody
    // sees an empty garage, and if it fails, the old data stays. Only for the demo data (db/seed.ts).
    async replaceAll(vehicles: VehicleWithTasks[]): Promise<void> {
      await db.$transaction(
        async (tx) => {
          await tx.vehicle.deleteMany(); // the tasks go with them
          await tx.vehicle.createMany({ data: vehicles.map((v) => ({ ...pick(v, VEHICLE_FIELDS), id: v.id })) });
          await tx.task.createMany({
            data: vehicles.flatMap((v) => v.tasks.map((t) => ({ ...taskColumns(t), id: t.id, vehicleId: v.id }))),
          });
        },
        // The defaults (2 and 5 seconds) can be too short for a remote database that is asleep.
        { maxWait: 30_000, timeout: 30_000 },
      );
    },

    // data is a validated body with the defaults filled in (mileage).
    async createVehicle(data: Omit<Vehicle, 'id'>): Promise<Vehicle> {
      const row = await db.vehicle.create({ data: { ...pick(data, VEHICLE_FIELDS), id: randomUUID() } });
      return toVehicle(row);
    },

    async listVehicles(): Promise<Vehicle[]> {
      const rows = await db.vehicle.findMany({ orderBy: { seq: 'asc' } });
      return rows.map(toVehicle);
    },

    async getVehicle(id: string): Promise<Vehicle | null> {
      const row = await db.vehicle.findUnique({ where: { id } });
      return row ? toVehicle(row) : null;
    },

    // check gets what is saved now, while the vehicle is locked: nobody can change it before this
    // save. If check throws, nothing is saved and the caller gets that error.
    async updateVehicle(
      id: string,
      patch: VehiclePatch,
      check?: (current: { mileage: number }) => void,
    ): Promise<Vehicle | null> {
      return db.$transaction(async (tx) => {
        const current = await lockVehicle(tx, id);
        if (!current) return null;
        check?.(current);
        return toVehicle(await tx.vehicle.update({ where: { id }, data: pick(patch, VEHICLE_FIELDS) }));
      });
    },

    // Unlike updateVehicle, this may lower the mileage. check gets the highest mileageAtCompletion of
    // the vehicle's done tasks (null if there are none). It is read after the lock, and every change to
    // a task takes the same lock, so it can't change before this save.
    async correctMileage(
      id: string,
      mileage: number,
      check: (current: { highestDoneMileage: number | null }) => void,
    ): Promise<Vehicle | null> {
      return db.$transaction(async (tx) => {
        if (!(await lockVehicle(tx, id))) return null;
        const { _max } = await tx.task.aggregate({
          where: { vehicleId: id, status: 'done' },
          _max: { mileageAtCompletion: true },
        });
        check({ highestDoneMileage: _max.mileageAtCompletion });
        return toVehicle(await tx.vehicle.update({ where: { id }, data: { mileage } }));
      });
    },

    // The database deletes the vehicle's tasks with it (onDelete: Cascade).
    async deleteVehicle(id: string): Promise<boolean> {
      const { count } = await db.vehicle.deleteMany({ where: { id } });
      return count > 0;
    },

    // data is a validated body with the defaults filled in (status, priority).
    async createTask(vehicleId: string, data: Omit<Task, 'id' | 'vehicleId'>): Promise<Task | null> {
      return db.$transaction(async (tx) => {
        if (!(await lockVehicle(tx, vehicleId))) return null;
        const row = await tx.task.create({ data: { ...taskColumns(data), id: randomUUID(), vehicleId } });
        await raiseVehicleMileage(tx, row);
        return toTask(row);
      });
    },

    async listTasks(vehicleId: string): Promise<Task[] | null> {
      const vehicle = await db.vehicle.findUnique({
        where: { id: vehicleId },
        include: { tasks: { orderBy: { seq: 'asc' } } },
      });
      return vehicle ? vehicle.tasks.map(toTask) : null;
    },

    async getTask(vehicleId: string, taskId: string): Promise<Task | null> {
      const row = await db.task.findFirst({ where: { id: taskId, vehicleId } });
      return row ? toTask(row) : null;
    },

    // check works as in updateVehicle: it gets the saved task while the vehicle is locked.
    async updateTask(
      vehicleId: string,
      taskId: string,
      patch: TaskPatch,
      check?: (current: Task) => void,
    ): Promise<Task | null> {
      return db.$transaction(async (tx) => {
        if (!(await lockVehicle(tx, vehicleId))) return null;
        const current = await tx.task.findFirst({ where: { id: taskId, vehicleId } });
        if (!current) return null;
        check?.(toTask(current));
        const row = await tx.task.update({ where: { id: taskId }, data: taskColumns(patch) });
        await raiseVehicleMileage(tx, row);
        return toTask(row);
      });
    },

    // Takes the lock too, so a task can't disappear in the middle of updateTask.
    async deleteTask(vehicleId: string, taskId: string): Promise<boolean> {
      return db.$transaction(async (tx) => {
        if (!(await lockVehicle(tx, vehicleId))) return false;
        const { count } = await tx.task.deleteMany({ where: { id: taskId, vehicleId } });
        return count > 0;
      });
    },
  };
}
