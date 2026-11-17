/** Replace the session identity after cancelling requests and removing tenant caches. */
export function replaceSession(queryClient, user) {
  // Business context belongs to this identity, never the next user signing in.
  try {
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith('zartash.business.')) sessionStorage.removeItem(key);
  } catch {
    /* Storage may be disabled. */
  }
  queryClient.cancelQueries();
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== 'me',
  });
  // Retain the active observer so the protected screen updates immediately.
  queryClient.setQueryData(['me'], user);
}
