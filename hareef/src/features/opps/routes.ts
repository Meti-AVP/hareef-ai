import type { Href } from 'expo-router';

/** Typed hrefs for the dynamic routes of this area. */
export const oppHref = (id: string): Href => ({ pathname: '/opportunity/[id]', params: { id } });
export const applyHref = (id: string): Href => ({ pathname: '/apply/[id]', params: { id } });
export const clubHref = (id: string): Href => ({ pathname: '/club/[id]', params: { id } });
export const applicationHref = (id: string): Href => ({ pathname: '/application/[id]', params: { id } });
export const OPPS_TAB: Href = '/(tabs)/opportunities';
export const CLUBS_TAB: Href = '/(tabs)/clubs';
