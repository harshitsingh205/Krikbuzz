// Keeps the last send times for one user. Five messages are allowed inside 10 seconds.
export function takeSlot(previous, now, limit = 5, windowMs = 10_000) {
  const recent = previous.filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    return { allowed: false, recent, retryIn: windowMs - (now - recent[0]) };
  }
  return { allowed: true, recent: [...recent, now], retryIn: 0 };
}
