import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLUB_BY_ID } from '@/data/clubs';
import { AboutSheet } from '@/features/clubs/AboutSheet';
import { Arena, type ArenaHandle } from '@/features/clubs/Arena';
import { ClubNeeds } from '@/features/clubs/ClubNeeds';
import { FollowBell } from '@/features/opps/ClubTile';
import { EmptyState, PinnedBar } from '@/features/opps/parts';
import { CLUBS_TAB } from '@/features/opps/routes';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import type { Club } from '@/types';
import { GlassCircle, irisBack, LimeButton, Row, Screen, TopBar } from '@/ui';

export default function ClubPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tx } = useI18n();
  const club = CLUB_BY_ID[id];
  if (!club) {
    return (
      <Screen top={false}>
        <TopBar onBack={(e) => irisBack(CLUBS_TAB, e)} />
        <EmptyState style={{ marginTop: 40 }} title={tx('النادي ده مش موجود', 'This club is not here')} body={tx('شوف الأندية الموثّقة على حرّيف.', 'See the verified clubs on Hareef.')} />
        <PinnedBar>
          <LimeButton testID="club-cta" label={tx('كل الأندية', 'All clubs')} onPress={(e) => irisBack(CLUBS_TAB, e)} />
        </PinnedBar>
      </Screen>
    );
  }
  return <ClubStadium club={club} />;
}

/**
 * A club is its stadium (round B). The page opens outside, on the same picture as the list; the camera goes in
 * through the gate, the stadium lights up in the club colour bank by bank (Arena), and then what the club needs
 * rises over the pitch with one button to apply (ClubNeeds). Its story is one tap deeper (AboutSheet).
 * The page is a stage, not a scroll: it opens on the stadium standing on the look's own page, as in the list; inside,
 * the picture fills the screen in both looks, and the panel over it is the look's own glass.
 */
function ClubStadium({ club }: { club: Club }) {
  const insets = useSafeAreaInsets();
  const { C } = useTheme();
  const { tx, isRTL, start, end, backChevron } = useI18n();
  const [ready, setReady] = useState(false);
  const [about, setAbout] = useState(false);
  const arena = useRef<ArenaHandle>(null);

  return (
    <Screen top={false} ambient={false} bg={C.bg}>
      <Arena ref={arena} testID="club-arena" clubId={club.id} isRTL={isRTL} onReady={() => setReady(true)} />

      {/* floating controls: back; follow and the club's story */}
      <View pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, start(16)]}>
        <GlassCircle testID="club-back" icon={backChevron} onLight label={tx('رجوع', 'Back')} onPress={(e) => irisBack(CLUBS_TAB, e)} />
      </View>
      <Row gap={10} pointerEvents="box-none" style={[{ position: 'absolute', top: insets.top + 8 }, end(16)]}>
        <FollowBell club={club} size={44} />
        <GlassCircle testID="club-info" icon="info.circle" onLight label={tx('عن النادي', 'About the club')} onPress={() => setAbout(true)} />
      </Row>

      {/* what they need, over the pitch, once the lights are on */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 8, right: 8, bottom: Math.max(insets.bottom, 10) }}>
        <ClubNeeds club={club} show={ready} />
      </View>

      <AboutSheet club={club} open={about} onClose={() => setAbout(false)} />
    </Screen>
  );
}
