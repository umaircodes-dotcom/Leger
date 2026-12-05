import { useEffect } from 'react';
import { matchesShortcut, type ShortcutDescriptor } from '../lib/shortcuts';

export interface ShortcutBinding {
  shortcut: ShortcutDescriptor;
  handler: (event: KeyboardEvent) => void;
  allowInInput?: boolean;
}

export function useKeyboardShortcuts(bindings: ShortcutBinding[]) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      for (const binding of bindings) {
        if (isInput && !binding.allowInInput && !binding.shortcut.ctrlOrMeta && binding.shortcut.key !== 'Escape') {
          continue;
        }
        if (matchesShortcut(event, binding.shortcut)) {
          event.preventDefault();
          binding.handler(event);
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bindings]);
}
