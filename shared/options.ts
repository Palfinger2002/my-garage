// The allowed values of the choice fields. In their own file, without Zod, so the web app can use
// them in selects without sending Zod to the browser.

export const VEHICLE_TYPES = ['car', 'scooter', 'motorcycle'] as const;

export const TASK_CATEGORIES = ['repair', 'replace', 'upgrade', 'maintenance'] as const;

// Same order as the columns on the vehicle page.
export const TASK_STATUSES = ['planned', 'in_progress', 'done'] as const;

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
