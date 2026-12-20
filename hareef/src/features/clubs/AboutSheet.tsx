import { View } from 'react-native';

import { Dot } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import type { Club } from '@/types';
import { Crest, Hairline, Row, Sheet, Txt } from '@/ui';

/** The club in its own words, one tap deeper than its stadium: story, what it offers, what Hareef has done there. */
export function AboutSheet({ club, open, onClose }: { club: Club; open: boolean; onClose: () => void }) {
  const { tx, L } = useI18n();
  const { C } = useTheme();
  return (
    <Sheet open={open} onClose={onClose} closeLabel={tx('اقفل', 'Close')} testID="club-about">
      <Row gap={12}>
        <Crest id={club.id} size={44} />
        <View style={{ flex: 1 }}>
          <Txt v="heading" numberOfLines={1}>
            {L(club.name)}
          </Txt>
          <Txt v="sub" color={C.text2} numberOfLines={1}>
            {tx(`اتأسس ${club.founded} · ${L(club.city)}`, `Founded ${club.founded} · ${L(club.city)}`)}
          </Txt>
        </View>
      </Row>
      <Txt v="body" color={C.text2} style={{ marginTop: 14 }}>
        {L(club.about)}
      </Txt>
      {club.offers.length ? (
        <>
          <Hairline style={{ marginVertical: 14 }} />
          <Txt v="cap" color={C.text3} style={{ marginBottom: 8 }}>
            {tx('بيقدّم للناشئين', 'What it offers young players')}
          </Txt>
          <View style={{ gap: 8 }}>
            {club.offers.map((x) => (
              <Row key={x.en} gap={10}>
                <Dot color={C.lime} />
                <Txt v="body" style={{ flexShrink: 1 }}>
                  {L(x)}
                </Txt>
              </Row>
            ))}
          </View>
        </>
      ) : null}
      <Hairline style={{ marginVertical: 14 }} />
      <Txt v="sub" color={C.text2}>
        {tx(`${club.referredCount} لاعب من حرّيف اترشّحوا للنادي ده`, `${club.referredCount} Hareef players referred here`)}
      </Txt>
    </Sheet>
  );
}
