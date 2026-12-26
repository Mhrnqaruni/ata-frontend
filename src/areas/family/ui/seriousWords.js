// The title of the page for a child's own cry for help (Phase 1.71, design B6). Every other word of that page comes
// from the server.
// Area: family

const LOOKED_AT = {
  check: 'We didn’t check this one',
  marking: 'We didn’t mark this one', // a test's answers
  marked: 'Please read this first', // she has had it marked all the same
};
export const seriousTitle = (kind) => LOOKED_AT[kind] ?? 'We didn’t make this one';
