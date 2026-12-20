import { Redirect } from 'expo-router';

/**
 * The record ring in the tab bar. It never shows a screen of its own: the tab is disabled in the native bar and
 * its press opens the upload flow through the iris (see the tabs layout). If it is ever reached, go to upload.
 */
export default function RecordTab() {
  return <Redirect href="/upload" />;
}
