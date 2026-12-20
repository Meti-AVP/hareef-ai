import { View } from 'react-native';

import { clubTint } from '@/data/clubMedia';
import { useI18n } from '@/i18n';
import { useApp } from '@/store';
import { haptic, useTheme } from '@/theme';
import type { Club } from '@/types';
import { Crest, irisPush, Press, Row, toast, Txt } from '@/ui';
import { ClubArt, useArtInk } from './ClubArt';
import { useOppCopy } from './copy';
import { Dot, GlassToggle, Verified } from './parts';
import { clubHref } from './routes';

/** Follow / unfollow with the same words everywhere. */
export function useFollow(club: Club) {
  const { tx, L } = useI18n();
  const following = useApp((s) => s.followedClubs.includes(club.id));
  const toggle = useApp((s) => s.toggleFollowClub);
  return {
    following,
    toggle: () => {
      toggle(club.id);
      if (following) {
        haptic.light();
        toast({ message: tx(`وقفنا تنبيهات ${L(club.name)}`, `Alerts from ${L(club.name)} are off`), tone: 'plain', icon: 'bell' });
      } else {
        toast({ message: tx(`هنبلّغك أول ما ${L(club.name)} يفتح فرصة`, `We will tell you when ${L(club.name)} opens a trial`), tone: 'lime', icon: 'bell.fill' });
      }
    },
  };
}

/** The bell on a club: a small round toggle of Liquid Glass (32 pt, a 44 pt target). */
export function FollowBell({ club, size = 32 }: { club: Club; size?: number }) {
  const { following, toggle } = useFollow(club);
  return <GlassToggle testID={`club-follow-${club.id}`} on={following} onPress={toggle} icon="bell" iconOn="bell.fill" size={size} />;
}

/** Height of a tile on the wall (UX_SIMPLIFY C4). */
export const CLUB_TILE_H = 200;

/**
 * One club on the wall: matte art with the club's colour on its rim, the plain crest, and the words straight on the
 * settled bottom (no plate): name with the verified mark, then what is open. The city is left to the region filter.
 */
export function ClubTile({ club, open, width }: { club: Club; open: number; width: number }) {
  const { L, end } = useI18n();
  const { C } = useTheme();
  const ink = useArtInk();
  const c = useOppCopy();

  // the bell is a sibling of the tile, not a child: two separate targets, never a button inside a button
  return (
    <View style={{ width }}>
      <Press testID={`club-${club.id}`} scale={0.97} onPress={(e) => irisPush(clubHref(club.id), e, { rim: clubTint(club.id) })}>
        <ClubArt id={club.id} radius={28} style={{ height: CLUB_TILE_H }}>
          <View pointerEvents="none" style={{ alignItems: 'center', paddingTop: 30 }}>
            <Crest id={club.id} size={64} />
          </View>
          <View style={{ flex: 1 }} />
          <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
            <Row gap={5}>
              <Txt v="label" color={ink.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1 }}>
                {L(club.name)}
              </Txt>
              {club.verified ? <Verified size={14} color={ink.ink} /> : null}
            </Row>
            <Row gap={6}>
              <Dot color={open ? C.lime : ink.dot} />
              <Txt v="sub" color={ink.ink2} numberOfLines={1}>
                {c.openCount(open)}
              </Txt>
            </Row>
          </View>
        </ClubArt>
      </Press>
      <View style={[{ position: 'absolute', top: 10 }, end(10)]}>
        <FollowBell club={club} />
      </View>
    </View>
  );
}
