export function validateActivityPlanInput(input: {
  title: string;
  location_name: string;
  planned_date: string;
  start_time: string;
  duration_minutes: number;
}): string | null {
  if (!input.title || input.title.trim().length < 2) {
    return 'Activity title must be at least 2 characters.';
  }
  if (!input.location_name || input.location_name.trim().length < 1) {
    return 'Location name is required.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.planned_date)) {
    return 'Planned date must use YYYY-MM-DD format.';
  }
  if (!/^\d{2}:\d{2}$/.test(input.start_time)) {
    return 'Start time must use HH:MM format.';
  }
  if (input.duration_minutes < 15 || input.duration_minutes > 1440) {
    return 'Duration must be between 15 and 1440 minutes.';
  }
  return null;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
