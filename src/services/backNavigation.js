const overlayBackHandlers = [];

export function registerOverlayBackHandler(handler) {
  const entry = { handler };
  overlayBackHandlers.push(entry);

  return () => {
    const index = overlayBackHandlers.lastIndexOf(entry);
    if (index >= 0) overlayBackHandlers.splice(index, 1);
  };
}

export function dismissTopOverlay() {
  const entry = overlayBackHandlers.at(-1);
  if (!entry) return false;
  entry.handler();
  return true;
}
