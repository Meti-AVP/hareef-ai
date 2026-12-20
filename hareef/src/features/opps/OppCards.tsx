import { View } from 'react-native';

import { clubTint } from '@/data/clubMedia';
import { useI18n } from '@/i18n';
import { deadlineInfo, type RankedOpp, roleOf } from '@/logic/opps/logic';
import { clubOf } from '@/store/selectors';
import { useTheme } from '@/theme';
import type { ApplicationStatus } from '@/types';
import { Crest, irisPush, Panel, Press, Row, Txt } from '@/ui';
import { ClubArt, useArtInk } from './ClubArt';
import { type OppCopy, useOppCopy } from './copy';
import { DaysRing, FactsLine } from './parts';
import { oppHref } from './routes';

/**
 * Cards and rows always open the opportunity. If he has applied, the fit line says so (`status`) and the
 * opportunity's own button leads on to the application: applications themselves live only on "تقديماتي".
 */

/** Positions only when the fit line does not already name his (UX_SIMPLIFY O7: drop the repeated position). */
function posFacts(r: RankedOpp, c: OppCopy) {
  if (r.reason === 'ok') return [];
  const pos = c.positions(r.o, true);
  return [pos[0], ...(pos.length > 1 ? [c.more(pos.length - 1)] : [])];
}

/**
 * The one opportunity that matters most today, and the screen's one dark window: matte art with the club's colour
 * entering on a 1.5 pt rim (petrol green with gold in Pearl), the plain crest, and the words straight on the settled
 * bottom: club, role, one line of facts with the fit first. The whole card is the target (UX_SIMPLIFY O4-O7).
 */
export function FeaturedOpp({ r, status }: { r: RankedOpp; status?: ApplicationStatus }) {
  const { L } = useI18n();
  const ink = useArtInk(true);
  const c = useOppCopy();
  const o = r.o;
  const club = clubOf(o);
  const tint = clubTint(club.id);
  const d = deadlineInfo(o);

  return (
    <Press testID="opp-featured" scale={0.98} onPress={(e) => irisPush(oppHref(o.id), e, { rim: tint })}>
      <ClubArt window id={club.id} radius={32} style={{ height: 280 }}>
        <View pointerEvents="none" style={{ alignItems: 'center', paddingTop: 36 }}>
          <Crest id={club.id} size={72} />
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ paddingHorizontal: 20, paddingBottom: 18 }}>
          <Txt v="cap" color={ink.ink2} numberOfLines={1}>
            {L(club.name)}
          </Txt>
          <Txt v="title" color={ink.ink} numberOfLines={1}>
            {L(roleOf(o))}
          </Txt>
          <FactsLine style={{ marginTop: 4 }} color={ink.ink2} sep={ink.dot} lead={c.fit(r, status)} items={[c.born(o), ...posFacts(r, c), ...(d.closed ? [] : [c.daysLeft(d.days)])]} />
        </View>
      </ClubArt>
    </Press>
  );
}

/**
 * A calm row: one matte panel (it answers the finger), the plain crest, club, role, the facts as one quiet line with
 * the fit first, and time left as a ring, the only place a row says its days.
 */
export function OppRow({ r, status, i = 0, showClub = true }: { r: RankedOpp; status?: ApplicationStatus; i?: number; showClub?: boolean }) {
  const { L, tx } = useI18n();
  const { C } = useTheme();
  const c = useOppCopy();
  const o = r.o;
  const club = clubOf(o);
  const d = deadlineInfo(o);
  return (
    <Press testID={`opp-${o.id}`} scale={0.98} onPress={(e) => irisPush(oppHref(o.id), e, { rim: clubTint(club.id) })}>
      <Panel radius={28} pad={0} interactive>
        <Row gap={12} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
          {showClub ? <Crest id={club.id} size={40} /> : null}
          <View style={{ flex: 1 }}>
            {showClub ? (
              <Txt v="cap" color={C.text3} numberOfLines={1}>
                {L(club.name)}
              </Txt>
            ) : null}
            <Txt v="label" numberOfLines={1}>
              {L(roleOf(o))}
            </Txt>
            <FactsLine style={{ marginTop: 4 }} lead={c.fit(r, status)} items={[c.born(o, true), ...posFacts(r, c)]} />
          </View>
          <DaysRing days={d.days} unit={d.closed ? tx('قفلت', 'closed') : c.dayUnit(d.days)} closed={d.closed} delay={120 + i * 60} />
        </Row>
      </Panel>
    </Press>
  );
}
