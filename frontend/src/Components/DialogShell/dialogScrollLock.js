const scrollLocks = new WeakMap();

export const acquireDocumentScrollLock = (ownerDocument) => {
  const body = ownerDocument?.body;
  if (!body) return () => {};

  const existing = scrollLocks.get(ownerDocument);
  if (existing) {
    existing.count += 1;
  } else {
    scrollLocks.set(ownerDocument, {
      count: 1,
      previousOverflow: body.style.overflow,
    });
    body.style.overflow = "hidden";
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const lock = scrollLocks.get(ownerDocument);
    if (!lock) return;
    lock.count -= 1;
    if (lock.count > 0) return;
    body.style.overflow = lock.previousOverflow;
    scrollLocks.delete(ownerDocument);
  };
};
