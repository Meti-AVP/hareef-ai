import { View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { FollowBell } from '@/features/opps/ClubTile';
import { useOppCopy } from '@/features/opps/copy';
import { Verified } from '@/features/opps/parts';
import { clubHref } from '@/features/opps/routes';
import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';
import type { Club } from '@/types';
import { Crest, irisPush, Press, Row, Txt } from '@/ui';
import { stadiumOf } from './stadia';
import { StadiumObject } from './StadiumObject';

/** How far a stadium drifts up against the list while it scrolls past (pt). Only up, away from its words, so the
 *  gap under it never closes. */
const DRIFT = 18;
/** The words under a stadium (name + one line). */
export const ROW_TEXT_H = 58;
/** Clear space between the lowest opaque point of a stadium (crest, plinth and steps included) and its name. */
const TEXT_GAP = 10;

/** Where a stadium sits in its row: its picture height, how far the empty top of the picture is pulled up (so every
 *  row starts at the object itself), and the height of the box above the words (object to its lowest solid point,
 *  plus the gap). */
function objectBox(clubId: string, objW: number) {
  const a = stadiumOf(clubId, false);
  if (!a) return { h: 150, lift: 0, box: 150 };
  const h = objW / a.aspect;
  const [top, bottom] = a.solid;
  return { h, lift: Math.round(top * h), box: Math.ceil((bottom - top) * h) + TEXT_GAP };
}

/** The height a row takes in the list (the stadium down to its lowest solid point, the gap, then the words). */
export function rowHeight(clubId: string, objW: number) {
  return objectBox(clubId, objW).box + ROW_TEXT_H;
}

/**
 * One club in the list: its stadium standing on the page (no card, no frame: the stadium is the thing you touch),
 * the words straight under it (name, city, what is open) and the follow bell beside them. Rows lean a little to
 * alternate sides so the list reads as objects laid out, not a stack of tiles; each stadium drifts slightly
 * against the scroll (depth). The stadium and its words are one target; the bell is its own.
 */
export function StadiumRow({ club, open, index, width, objW, top, scrollY, viewH }: { club: Club; open: number; index: number; /** the row's width (the list's content width) */ width: number; /** the stadium's drawn width */ objW: number; /** the row's y in the scroll content */ top: number; scrollY: SharedValue<number>; viewH: number }) {
  const { L, end, isRTL, sign } = useI18n();
  const { C, isLight } = useTheme();
  const c = useOppCopy();
  const art = stadiumOf(club.id, isLight);
  const { h, lift, box } = objectBox(club.id, objW);
  // alternate the lean; mirrored in RTL so the first stadium leans to the reading side
  const lean = (index % 2 ? -1 : 1) * sign * 12;
  const drift = useAnimatedStyle(() => {
    const rel = top - scrollY.value;
    return { transform: [{ translateX: lean }, { translateY: interpolate(rel, [-box, viewH], [-DRIFT, 0], 'clamp') }] };
  });
  const go = () => irisPush(clubHref(club.id));

  return (
    <View style={{ width }}>
      <Press testID={`club-${club.id}`} scale={0.975} onPress={go} accessibilityLabel={L(club.name)}>
        <View style={{ height: box, alignItems: 'center' }}>
          <Animated.View style={[{ width: objW, height: h, marginTop: -lift }, drift]}>
            {art ? (
              <StadiumObject clubId={club.id} width={objW} />
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Crest id={club.id} size={88} />
              </View>
            )}
          </Animated.View>
        </View>
        <View style={[{ height: ROW_TEXT_H, justifyContent: 'center' }, isRTL ? { paddingRight: 6, paddingLeft: 56 } : { paddingLeft: 6, paddingRight: 56 }]}>
          <Row gap={6}>
            <Txt v="title" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1 }}>
              {L(club.name)}
            </Txt>
            {club.verified ? <Verified size={16} /> : null}
          </Row>
          <Row gap={8} style={{ marginTop: 2 }}>
            <Txt v="sub" color={C.text2} numberOfLines={1}>
              {L(club.city)}
            </Txt>
            <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: C.text3 }} />
            {open ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime }} /> : null}
            <Txt v="sub" color={open ? C.text : C.text2} numberOfLines={1}>
              {c.openCount(open)}
            </Txt>
          </Row>
        </View>
      </Press>
      {/* the bell is a sibling of the stadium's target, never a button inside a button */}
      <View style={[{ position: 'absolute', bottom: (ROW_TEXT_H - 38) / 2 }, end(4)]}>
        <FollowBell club={club} size={38} />
      </View>
    </View>
  );
}
