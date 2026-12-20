import { Image } from 'expo-image';
import { View } from 'react-native';

import { useI18n } from '@/i18n';
import { Chip, HScroll, Press, Row, Well } from '@/ui';

import { HAIRS, type HairId, KIT_THUMB, KITS } from './data';

/** the height the kit row takes; PANE_H: the height every tab's content gets (the Hair tab's three rows and its
 *  line), so the panel (and the player above it) stays put when the tab changes */
export const PICKER_ROW_H = 96;
export const PANE_H = 158;

/** The ten kits as glass tiles with the kit's own picture; the picked one has the light pooled at its foot. */
export function KitRow({ value, onPick }: { value: string; onPick: (id: string) => void }) {
  const { L } = useI18n();
  return (
    <HScroll gap={10} pad={18} testID="look-kits" contentStyle={{ paddingVertical: 4 }}>
      {KITS.map((k) => (
        <Press key={k.id} testID={`look-kit-${k.id}`} accessibilityLabel={L(k.name)} scale={0.94} onPress={() => onPick(k.id)}>
          <Well selected={k.id === value} interactive radius={22} pad={0} style={{ width: 72, height: 88 }}>
            <Image source={KIT_THUMB[k.id]} contentFit="contain" style={{ position: 'absolute', left: 4, right: 4, top: 6, bottom: 6 }} />
          </Well>
        </Press>
      ))}
    </HScroll>
  );
}

/** The six cuts as chips, in two rows of three: all of them in view, nothing to scroll. The one his photo suggests
 *  carries a sparkle (the line under the rows says so). */
export function HairRow({ value, suggested, onPick }: { value: HairId; suggested?: HairId | null; onPick: (id: HairId) => void }) {
  const { L } = useI18n();
  const rows = [HAIRS.slice(0, 3), HAIRS.slice(3)];
  return (
    <View style={{ gap: 8, paddingHorizontal: 12 }}>
      {rows.map((r, i) => (
        <Row key={i} gap={8} justify="center">
          {r.map((h) => (
            <Chip key={h.id} testID={`look-hair-${h.id}`} label={L(h.name)} icon={h.id === suggested ? 'sparkles' : undefined} selected={h.id === value} onPress={() => onPick(h.id)} />
          ))}
        </Row>
      ))}
    </View>
  );
}
