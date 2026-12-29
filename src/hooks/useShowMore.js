import { useState } from 'react';

/**
 * The first `step` elements of a long list, and more on request: hundreds of
 * rows at once make the view slow to open and to filter. Starts over when
 * `resetKey` (the filters) changes. Goes with `ShowMore` (UI.jsx).
 */
export function useShowMore(list, { step = 60, resetKey = '' } = {}) {
  const [state, setState] = useState({ key: resetKey, count: step });
  const count = state.key === resetKey ? state.count : step;
  return {
    visible: list.length > count ? list.slice(0, count) : list,
    remaining: Math.max(0, list.length - count),
    showMore: () => setState({ key: resetKey, count: count + step }),
  };
}

export default useShowMore;
