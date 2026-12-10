export function eventInput(body) {
  const { code, name, venue, category, startsAt, ticketPrice, seatsAvailable } = body;
  if ([code, name, venue, category, startsAt].some((v) => typeof v !== 'string' || !v.trim())) throw new Error('Code, name, venue, category and start time are required');
  if (!Number.isFinite(Number(ticketPrice)) || Number(ticketPrice) < 0) throw new Error('Ticket price must be a non-negative number');
  if (!Number.isInteger(Number(seatsAvailable)) || Number(seatsAvailable) < 0) throw new Error('Seats available must be a non-negative whole number');
  if (Number.isNaN(Date.parse(startsAt))) throw new Error('Start time must be a valid date');
  return { code: code.trim().toUpperCase(), name: name.trim(), venue: venue.trim(), category: category.trim().toLowerCase(), startsAt, ticketPrice: Number(ticketPrice), seatsAvailable: Number(seatsAvailable) };
}

export function ticketCount(value) {
  if (!Number.isInteger(value) || value < 1) throw new Error('Tickets must be a whole number of at least 1');
  return value;
}
