import { VEHICLE_TYPE_LABELS } from '@/lib/labels';
import { VEHICLE_TYPES } from '@/lib/types';
import type { Vehicle } from '@/lib/types';

interface Props {
  // Without a vehicle (add form): the add defaults and placeholders. With a vehicle (edit form):
  // every field prefilled from it.
  vehicle?: Vehicle;
  // The .field class of the form's own style.
  fieldClassName: string;
}

// The fields shared by the add and edit vehicle forms. Only the inputs: each form reads them by
// name and builds its own request.
// Year and mileage differ on purpose, as they did before:
// - add: number inputs, and mileage is optional (the API defaults it to 0);
// - edit: text inputs, because a number input turns text it can't read into "", which there would
//   silently remove the year. Mileage can't be removed there, so it has no "(optional)".
export default function VehicleFields({ vehicle, fieldClassName }: Props) {
  const numberInput = vehicle ? ({ type: 'text', inputMode: 'numeric' } as const) : ({ type: 'number' } as const);

  return (
    <>
      <label className={fieldClassName}>
        Type
        <select name="type" defaultValue={vehicle?.type ?? VEHICLE_TYPES[0]}>
          {VEHICLE_TYPES.map((type) => (
            <option key={type} value={type}>
              {VEHICLE_TYPE_LABELS[type]}
            </option>
          ))}
        </select>
      </label>
      <label className={fieldClassName}>
        Name
        <input name="name" type="text" defaultValue={vehicle?.name} placeholder={vehicle ? undefined : 'Daily'} />
      </label>
      <label className={fieldClassName}>
        Make
        <input name="make" type="text" defaultValue={vehicle?.make} placeholder={vehicle ? undefined : 'Toyota'} />
      </label>
      <label className={fieldClassName}>
        Model
        <input name="model" type="text" defaultValue={vehicle?.model} placeholder={vehicle ? undefined : 'Corolla'} />
      </label>
      <label className={fieldClassName}>
        Year (optional)
        <input
          name="year"
          {...numberInput}
          defaultValue={vehicle ? (vehicle.year ?? '') : undefined}
          placeholder={vehicle ? undefined : '2015'}
        />
      </label>
      <label className={fieldClassName}>
        {vehicle ? 'Mileage, km' : 'Mileage, km (optional)'}
        <input
          name="mileage"
          {...numberInput}
          defaultValue={vehicle?.mileage}
          placeholder={vehicle ? undefined : '120000'}
        />
      </label>
    </>
  );
}
