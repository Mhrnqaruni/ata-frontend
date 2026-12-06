// The words to show for a failed owner call, from the server's answer: kept apart from the client so a test can read it.
// Area: owner

// The words to show for a failed call: the backend's own, else the fallback. A 422's detail is a list of problems:
// its first message ("Value error, …" without that lead) is the one to show.
export const ownerError = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string' && detail) return detail;
  const first = Array.isArray(detail) ? detail[0]?.msg : null;
  return typeof first === 'string' && first ? first.replace(/^Value error, /, '') : fallback;
};
