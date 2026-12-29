import { useEffect } from 'react';
import useStore from '../stores/store';

/**
 * Opens in this view the element it was navigated to for (Ctrl+K):
 * `openView(view, { open: id })` in the store.
 */
export function useOpenFocused(items, onOpen) {
  const id = useStore(s => s.viewFocus?.open);
  useEffect(() => {
    if (!id) return;
    const item = items.find(i => i.id === id);
    useStore.getState().clearViewFocus();
    if (item) onOpen(item);
    // Only when asked to open something, with the list of that moment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
}
