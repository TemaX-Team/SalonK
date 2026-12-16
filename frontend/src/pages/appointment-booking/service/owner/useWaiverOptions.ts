import { useCallback, useState } from 'react';
import { getWaivers, type Waiver } from '@/pages/client-management/waiver/waiversApi';

export type WaiverLoadState = 'idle' | 'loading' | 'loaded' | 'error';

export interface WaiverOptions {
  /** The active waivers a service can require. */
  options: Waiver[];
  state: WaiverLoadState;
  /** Loads the waivers the first time they are needed, or again after an error. */
  load: () => void;
}

/**
 * Assign waiver to service: the waivers to choose from, shared by the Add and
 * Edit forms so they load once per visit to the Services page.
 */
export function useWaiverOptions(): WaiverOptions {
  const [options, setOptions] = useState<Waiver[]>([]);
  const [state, setState] = useState<WaiverLoadState>('idle');

  const load = useCallback(() => {
    if (state !== 'idle' && state !== 'error') return;

    setState('loading');
    getWaivers()
      .then(loaded => {
        setOptions(loaded.filter(waiver => waiver.active));
        setState('loaded');
      })
      .catch(() => setState('error'));
  }, [state]);

  return { options, state, load };
}
