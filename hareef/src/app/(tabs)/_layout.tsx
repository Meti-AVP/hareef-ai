import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Dimensions, Platform } from 'react-native';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import { hasLiquidGlass, irisPush, TabBar } from '@/ui';

const RECORD_ICON = require('@/assets/brand/tab_record.png');
const RECORD_ICON_PEARL = require('@/assets/brand/tab_record_pearl.png');

/**
 * iOS 26: Apple's own tab bar (UITabBar through expo-router NativeTabs). The bar, its Liquid Glass, the lens that
 * follows the finger when you press and drag across the tabs, and the minimize-on-scroll are all the system's.
 * Icon only, like the reference. The centre item is the brand mark: it is not a page, it opens the upload flow.
 * Elsewhere (web preview, Android, older iOS) the kit's floating glass capsule stands in.
 */
export default function TabsLayout() {
  const { C } = useTheme();
  if (Platform.OS === 'ios' && hasLiquidGlass()) return <AppleTabs />;
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg }, animation: 'fade' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="opportunities" />
      <Tabs.Screen name="record" />
      <Tabs.Screen name="clubs" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}

function AppleTabs() {
  const { isRTL, tx } = useI18n();
  const { C, isLight } = useTheme();
  const openUpload = () => {
    const { width, height } = Dimensions.get('window');
    irisPush('/upload', { x: width / 2, y: height - 52 });
  };
  return (
    <NativeTabs
      tintColor={C.lime}
      iconColor={{ default: isLight ? 'rgba(14,26,23,0.55)' : 'rgba(253,253,253,0.62)', selected: C.lime }}
      minimizeBehavior="onScrollDown"
      unstable_nativeProps={{ direction: isRTL ? 'rtl' : 'ltr' }}>
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets testID="tab-index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
        <NativeTabs.Trigger.Label hidden>{tx('الرئيسية', 'Home')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="opportunities" disableAutomaticContentInsets testID="tab-opportunities">
        <NativeTabs.Trigger.Icon sf="scope" />
        <NativeTabs.Trigger.Label hidden>{tx('الفرص', 'Opportunities')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="record" disabled testID="tab-record" listeners={{ tabPress: openUpload }}>
        <NativeTabs.Trigger.Icon src={isLight ? RECORD_ICON_PEARL : RECORD_ICON} renderingMode="original" />
        <NativeTabs.Trigger.Label hidden>{tx('ارفع ماتش', 'Upload a match')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="clubs" disableAutomaticContentInsets testID="tab-clubs">
        <NativeTabs.Trigger.Icon sf={{ default: 'shield', selected: 'shield.fill' }} />
        <NativeTabs.Trigger.Label hidden>{tx('الأندية', 'Clubs')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="me" disableAutomaticContentInsets testID="tab-me">
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} />
        <NativeTabs.Trigger.Label hidden>{tx('حسابي', 'Me')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
