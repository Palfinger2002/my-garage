const VEHICLE_TYPES = ['car', 'scooter', 'motorcycle'];

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

// Each rule returns an error message, or null when the value is fine.
const vehicleRules = {
  type: (v) => (VEHICLE_TYPES.includes(v) ? null : `type must be one of: ${VEHICLE_TYPES.join(', ')}`),
  name: (v) => (isNonEmptyString(v) ? null : 'name must be a non-empty string'),
  make: (v) => (isNonEmptyString(v) ? null : 'make must be a non-empty string'),
  model: (v) => (isNonEmptyString(v) ? null : 'model must be a non-empty string'),
  year: (v) => {
    const max = new Date().getFullYear() + 1;
    return Number.isInteger(v) && v >= 1900 && v <= max
      ? null
      : `year must be an integer between 1900 and ${max}`;
  },
  mileage: (v) => (Number.isFinite(v) && v >= 0 ? null : 'mileage must be a number >= 0'),
};

const VEHICLE_REQUIRED = ['type', 'name', 'make', 'model'];

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Validates a vehicle body. Returns { value } with only the known fields, or { error }.
//   partial: false (POST)  -> required fields must be present, mileage defaults to 0
//   partial: true  (PATCH) -> only the fields that were sent are validated, no defaults
function validateVehicle(body, { partial = false } = {}) {
  if (!isPlainObject(body)) return { error: 'Request body must be a JSON object' };

  const value = {};
  for (const field of Object.keys(vehicleRules)) {
    if (body[field] === undefined) {
      if (!partial && VEHICLE_REQUIRED.includes(field)) return { error: `${field} is required` };
      continue;
    }
    const error = vehicleRules[field](body[field]);
    if (error) return { error };
    value[field] = body[field];
  }

  if (!partial && value.mileage === undefined) value.mileage = 0;
  return { value };
}

module.exports = { validateVehicle };
