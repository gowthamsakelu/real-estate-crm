'use client';

import { useSyncExternalStore } from 'react';
import { getStoreVersion, subscribeToStores } from '@/lib/store-events';

/** 0 while the server markup is hydrating, then a number that goes up every time a record store is written. */
export const useStoreVersion = () => useSyncExternalStore(subscribeToStores, getStoreVersion, () => 0);
