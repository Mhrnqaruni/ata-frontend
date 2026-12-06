// Whether this tab works in an organisation, which is the only place the shared library exists (Phase 1.52 design §3.3),
// from the shell's space (useSpace()). Pure, so tested; useLibraryContext.js reads the shell and calls it.
// Area: shared_library

/**
 * Where the teacher works, as the library needs it: the organisation they're in ({ id, name }, or null), whether this
 * tab works in it (Personal has no library), and whether they administer it.
 */
export function libraryContext(shell) {
  const organization = shell?.organization?.id ? { id: shell.organization.id, name: shell.organization.name } : null;
  const inOrganization = Boolean(organization) && shell.space?.id === organization.id;
  return { organization, inOrganization, isAdmin: inOrganization && Boolean(shell.isAdmin) };
}
