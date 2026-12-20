import { type ReactNode, useEffect, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { F, spring, useTheme } from '@/theme';
import { GlassPill, LimeButton } from './Buttons';
import { Icon } from './Icon';
import { Press } from './Press';
import { Hairline, Panel } from './Surface';
import { Row, Txt } from './Txt';

/**
 * The sheet shell: a panel rises from the bottom over a dimmed screen (no native sheet). The panel only moves (it
 * holds glass); the backdrop behind it is a separate layer that fades. Pearl: ink backdrop at 0.28 so the white
 * sheet's edge reads (sikka). Use it for anything that slides up: confirmations, action menus, the card box.
 */
export function Sheet({ open, onClose, children, closeLabel, testID = 'sheet', radius = 38, pad = 22 }: { open: boolean; onClose: () => void; children: ReactNode; closeLabel: string; testID?: string; radius?: number; pad?: number }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { C } = useTheme();
  const [mounted, setMounted] = useState(open);
  const p = useSharedValue(0);
  useEffect(() => {
    if (open) {
      setMounted(true);
      p.value = withSpring(1, spring.flow);
    } else {
      p.value = withTiming(0, { duration: 240 }, (f) => {
        if (f) runOnJS(setMounted)(false);
      });
    }
  }, [open, p]);
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * (height * 0.6) }] }));
  if (!mounted) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50 }]} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.backdrop }, dim]} />
      <Press testID={`${testID}-dim`} scale={1} feedback={false} style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={closeLabel} />
      <Animated.View style={[{ position: 'absolute', left: 8, right: 8, bottom: Math.max(insets.bottom, 10) }, sheet]}>
        <Panel radius={radius} pad={pad}>
          {children}
        </Panel>
      </Animated.View>
    </View>
  );
}

/** A question that needs a yes. */
export function ConfirmSheet({ open, icon, title, body, confirm, cancel, onConfirm, onClose, testID = 'confirm' }: {
  open: boolean;
  icon?: string;
  title: string;
  body: string;
  confirm: string;
  cancel: string;
  onConfirm: (e: GestureResponderEvent) => void;
  onClose: () => void;
  testID?: string;
}) {
  const { C } = useTheme();
  return (
    <Sheet open={open} onClose={onClose} closeLabel={cancel} testID={testID}>
      {icon ? (
        <View style={styles.badge}>
          <Icon name={icon} size={22} color={C.alert} />
        </View>
      ) : null}
      <Txt v="heading" align="center" style={{ marginTop: 14 }}>
        {title}
      </Txt>
      <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, paddingHorizontal: 10 }}>
        {body}
      </Txt>
      <LimeButton testID={`${testID}-yes`} tone="white" label={confirm} onPress={onConfirm} style={{ marginTop: 22 }} />
      <GlassPill testID={`${testID}-no`} label={cancel} onPress={onClose} height={52} style={{ marginTop: 10 }} />
    </Sheet>
  );
}

export interface SheetAction {
  id: string;
  label: string;
  icon?: string;
  /** red, and never the first row (destructive actions live at the end of the menu) */
  destructive?: boolean;
  onPress: (e: GestureResponderEvent) => void;
}

/**
 * The overflow menu behind an ellipsis GlassCircle (docs/UX_SIMPLIFY.md 1.6): a short list of actions, destructive
 * last and in red, and a cancel. A destructive row should open a ConfirmSheet, not act directly.
 */
export function ActionSheet({ open, title, actions, cancel, onClose, testID = 'actions' }: { open: boolean; title?: string; actions: SheetAction[]; cancel: string; onClose: () => void; testID?: string }) {
  const { C } = useTheme();
  const ordered = [...actions.filter((a) => !a.destructive), ...actions.filter((a) => a.destructive)];
  return (
    <Sheet open={open} onClose={onClose} closeLabel={cancel} testID={testID} pad={10}>
      {title ? (
        <Txt v="sub" align="center" color={C.text3} style={{ marginTop: 8, marginBottom: 6 }}>
          {title}
        </Txt>
      ) : null}
      {ordered.map((a, i) => (
        <View key={a.id}>
          {i > 0 ? <Hairline style={{ marginHorizontal: 12 }} /> : null}
          <Press
            testID={`${testID}-${a.id}`}
            feedback="tap"
            scale={0.98}
            onPress={(e) => {
              onClose();
              a.onPress(e);
            }}>
            <Row gap={12} style={{ height: 56, paddingHorizontal: 14 }}>
              {a.icon ? <Icon name={a.icon} size={20} color={a.destructive ? C.alert : C.text} /> : null}
              <Txt v="label" color={a.destructive ? C.alert : C.text} style={{ fontFamily: F.medium, flex: 1 }}>
                {a.label}
              </Txt>
            </Row>
          </Press>
        </View>
      ))}
      <GlassPill testID={`${testID}-cancel`} label={cancel} onPress={onClose} height={52} style={{ marginTop: 8 }} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'center', width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,94,66,0.12)', borderWidth: 1, borderColor: 'rgba(255,94,66,0.28)', alignItems: 'center', justifyContent: 'center' },
});
