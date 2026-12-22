export const toTimeInputValue = (value) => {
  const match = String(value || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?$/i);

  if (!match) return '';

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();

  if (minute > 59) return '';

  if (meridiem) {
    if (hour < 1 || hour > 12) return '';
    if (meridiem === 'am') hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
  } else if (hour > 23) {
    return '';
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
};

export const formatTimetableTime = (value) => {
  const normalized = toTimeInputValue(value);
  if (!normalized) return String(value || '');

  const [hours, minutes] = normalized.split(':').map(Number);
  const meridiem = hours >= 12 ? 'pm' : 'am';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${meridiem}`;
};
