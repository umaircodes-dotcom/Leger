export interface ShortcutDescriptor {
  key: string;
  ctrlOrMeta?: boolean;
  shift?: boolean;
  alt?: boolean;
}

/**
 * Matches keyboard events consistently on both Windows (Ctrl) and macOS (Cmd/Meta).
 */
export function matchesShortcut(event: KeyboardEvent, shortcut: ShortcutDescriptor): boolean {
  const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
  if (!keyMatch) return false;

  if (shortcut.ctrlOrMeta) {
    const hasModifier = event.ctrlKey || event.metaKey;
    if (!hasModifier) return false;
  } else {
    if (event.ctrlKey || event.metaKey) return false;
  }

  if (Boolean(shortcut.shift) !== event.shiftKey) return false;
  if (Boolean(shortcut.alt) !== event.altKey) return false;

  return true;
}

/**
 * Returns a platform-friendly shortcut hint label (e.g. "Ctrl+K" on Windows, "⌘K" on macOS).
 */
export function formatShortcutLabel(key: string): string {
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/i.test(navigator.platform);
  return isMac ? `⌘${key.toUpperCase()}` : `Ctrl+${key.toUpperCase()}`;
}
