import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Group, SectionHead, TopFade } from '@/features/me/bits';
import { useI18n } from '@/i18n';
import { PAD, useTheme } from '@/theme';
import { Rise, Screen, TopBar, Txt } from '@/ui';

/**
 * Licences and credits (from Settings). The lines some licences require word for word are kept in English, as the
 * licences give them: the boot scan (CC-BY 4.0) and the CMU motion capture acknowledgement. Sources and the full
 * record of every asset: studio/SOURCES.md and assets/videos/SOURCES.md.
 */
type Item = { t: string; s: string };

export default function Credits() {
  const insets = useSafeAreaInsets();
  const { tx } = useI18n();
  const { C } = useTheme();

  const required: Item[] = [
    { t: tx('شكل الجزمة', 'Boot shape'), s: 'Boot geometry derived from Google Scanned Objects (Google LLC), CC-BY 4.0' },
    {
      t: tx('حركة اللاعب', 'Player motion'),
      // The trailing LRM keeps the full stop at the end of this English line inside an Arabic (RTL) screen.
      s: 'The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.\u200E',
    },
  ];
  const open: Item[] = [
    { t: tx('جسم اللاعب', 'Player body'), s: tx('MakeHuman عن طريق MPFB2، أصول CC0', 'MakeHuman via MPFB2, CC0 assets') },
    { t: tx('قص الصورة والوش', 'Photo and face cut-out'), s: 'MediaPipe Tasks Vision · Apache-2.0' },
    { t: tx('الـ 3D في التطبيق', '3D in the app'), s: 'three.js · MIT' },
    { t: tx('الخطوط', 'Fonts'), s: 'Alexandria · Aref Ruqaa · Great Vibes · SIL Open Font License 1.1' },
    { t: tx('فيديوهات الديمو', 'Demo clips'), s: 'Mixkit Free License' },
    { t: tx('التطبيق', 'The app'), s: 'Expo · React Native · Reanimated · Skia · MIT' },
  ];

  const rows = (items: Item[]) =>
    items.map((x) => (
      <View key={x.t} style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 4 }}>
        <Txt v="label">{x.t}</Txt>
        <Txt v="sub" color={C.text2}>
          {x.s}
        </Txt>
      </View>
    ));

  return (
    <Screen top={false}>
      <TopBar title={tx('التراخيص والشكر', 'Licences and credits')} />
      <View style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          <Rise>
            <SectionHead title={tx('لازم نذكرهم', 'Credit we owe')} />
            <Group>{rows(required)}</Group>
          </Rise>
          <Rise i={1} style={{ marginTop: 24 }}>
            <SectionHead title={tx('مفتوح المصدر', 'Open source')} />
            <Group>{rows(open)}</Group>
          </Rise>
          <Rise i={2} fade style={{ marginTop: 24 }}>
            <Txt v="sub" align="center" color={C.text3} style={{ paddingHorizontal: 20 }}>
              {tx('شعارات الأندية ملك أصحابها، ومعروضة هنا في الديمو بس.', 'Club crests belong to their clubs and are shown here for the demo only.')}
            </Txt>
          </Rise>
        </ScrollView>
        <TopFade />
      </View>
    </Screen>
  );
}
