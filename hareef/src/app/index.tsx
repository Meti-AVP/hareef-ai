import { Redirect } from 'expo-router';

import { useApp } from '@/store';

/** Entry: the opening for a new visitor, setup for a player who has not finished it, the stage for everyone else. */
export default function Index() {
  const session = useApp((s) => s.session);
  const setupDone = useApp((s) => s.setupDone);
  if (session === 'none') return <Redirect href="/intro" />;
  if (session === 'user' && !setupDone) return <Redirect href="/setup" />;
  return <Redirect href="/(tabs)" />;
}
