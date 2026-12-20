import { useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';

import { useFollow } from '@/features/opps/ClubTile';
import { useOppCopy } from '@/features/opps/copy';
import { Verified } from '@/features/opps/parts';
import { applicationHref, applyHref, oppHref } from '@/features/opps/routes';
import { useI18n } from '@/i18n';
import { deadlineInfo, rankOpps, roleOf, TODAY, clubOpps } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { checkEligibility, usePlayer } from '@/store/selectors';
import { useTheme } from '@/theme';
import type { Club } from '@/types';
import { Crest, Glass, Icon, irisPush, LimeButton, Panel, Press, Rise, Row, Txt, Well } from '@/ui';
import { arenaLight } from './stadia';

interface Cta {
  label: string;
  icon?: string;
  tone?: 'lime' | 'white';
  go: (e: GestureResponderEvent) => void;
}

/**
 * What the club needs, risen over the pitch once the lights are on: who it is, who it is looking for, what is open
 * (each a tile; the chosen one gets the pooled light), and one button that applies to the chosen one. Nothing open:
 * the button follows the club instead. The words are the same as on the opportunity page.
 */
export function ClubNeeds({ club, show }: { club: Club; show: boolean }) {
  const { tx, L, forwardChevron } = useI18n();
  const { C } = useTheme();
  const c = useOppCopy();
  const p = usePlayer();
  const applications = useApp((s) => s.applications);
  const { following, toggle } = useFollow(club);
  const openIds = new Set(clubOpps(club.id).map((o) => o.id));
  const opps = rankOpps(p, applications).filter((r) => openIds.has(r.o.id));
  // his best fit first: what he can apply to now, then the rest
  opps.sort((a, b) => Number(b.reason === 'ok') - Number(a.reason === 'ok') || Number(b.fits) - Number(a.fits));
  const [sel, setSel] = useState(opps[0]?.o.id);
  const chosen = opps.find((r) => r.o.id === sel) ?? opps[0];
  const tint = arenaLight(club.id);

  let cta: Cta;
  if (!chosen) {
    cta = following
      ? { label: tx('بتتابع النادي', 'Following'), icon: 'checkmark', tone: 'white', go: toggle }
      : { label: tx('تابع النادي', 'Follow the club'), icon: 'bell.fill', go: toggle };
  } else {
    const o = chosen.o;
    const app = applications.find((a) => a.opportunityId === o.id);
    const reason = checkEligibility(o, p, { alreadyApplied: !!app, today: TODAY });
    cta =
      reason === 'ok'
        ? { label: tx('قدّم', 'Apply'), icon: 'paperplane.fill', go: (e) => irisPush(applyHref(o.id), e, { rim: tint }) }
        : reason === 'applied' && app
          ? { label: tx('تابع تقديمك', 'Track your application'), icon: 'scope', go: (e) => irisPush(applicationHref(app.id), e) }
          : reason === 'video'
            ? { label: tx('ارفع ماتش علشان تقدّم', 'Upload a match to apply'), icon: 'video.fill', go: (e) => irisPush('/upload', e) }
            : reason === 'profile'
              ? { label: tx('كمّل بروفايلك علشان تقدّم', 'Finish your profile to apply'), icon: 'person.fill', go: (e) => irisPush('/setup', e) }
              : reason === 'guardian'
                ? { label: tx('تابع موافقة ولي أمرك', 'Check your guardian’s approval'), icon: 'person.2.fill', go: (e) => irisPush('/guardian', e) }
                : reason === 'plus' || reason === 'quota'
                  ? { label: tx('قدّم مع بلس', 'Apply with Plus'), icon: 'star.fill', go: (e) => irisPush('/plus', e) }
                  : // not for him (age, region, position): the opportunity page says why, in one line
                    { label: tx('شوف التفاصيل', 'See the details'), tone: 'white', go: (e) => irisPush(oppHref(o.id), e) };
  }

  if (!show) return null;
  return (
    <Rise from={60}>
      <Panel radius={34} pad={16}>
        {/* who */}
        <Row gap={12}>
          <Crest id={club.id} size={42} />
          <View style={{ flex: 1 }}>
            <Row gap={6}>
              <Txt v="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
                {L(club.name)}
              </Txt>
              {club.verified ? <Verified size={15} /> : null}
            </Row>
            <Txt v="sub" color={C.text2} numberOfLines={1}>
              {[L(club.city), L(club.league)].join(' · ')}
            </Txt>
          </View>
        </Row>

        {/* who they are looking for */}
        {club.lookingFor.length ? (
          <Rise i={1}>
            <Txt v="cap" color={C.text3} style={{ marginTop: 14, marginBottom: 6 }}>
              {tx('بيدوّروا على', 'Looking for')}
            </Txt>
            <Row gap={6} wrap>
              {club.lookingFor.map((x) => (
                <Glass key={x.en} clear radius={16} style={{ height: 32, paddingHorizontal: 12, justifyContent: 'center' }}>
                  <Txt v="sub" color={C.text}>
                    {L(x)}
                  </Txt>
                </Glass>
              ))}
            </Row>
          </Rise>
        ) : null}

        {/* what is open: one tile each, the chosen one lit */}
        <Rise i={2}>
          <Txt v="cap" color={C.text3} style={{ marginTop: 14, marginBottom: 6 }}>
            {c.openCount(opps.length)}
          </Txt>
          {opps.length ? (
            <View style={{ gap: 8 }}>
              {opps.slice(0, 2).map((r) => {
                const d = deadlineInfo(r.o);
                const on = (chosen?.o.id ?? '') === r.o.id;
                return (
                  <View key={r.o.id}>
                    <Press testID={`club-opp-${r.o.id}`} scale={0.98} feedback="tap" onPress={() => setSel(r.o.id)}>
                      <Well radius={22} pad={0} selected={on} interactive>
                        <Row gap={10} style={{ paddingVertical: 11, paddingHorizontal: 14, minHeight: 60 }}>
                          <View style={{ flex: 1 }}>
                            <Txt v="label" numberOfLines={1}>
                              {L(roleOf(r.o))}
                            </Txt>
                            <Txt v="sub" color={C.text2} numberOfLines={1}>
                              {[c.born(r.o, true), d.closed ? tx('قفلت', 'Closed') : c.daysLeft(d.days)].join(' · ')}
                            </Txt>
                          </View>
                          <View style={{ width: 36 }} />
                        </Row>
                      </Well>
                    </Press>
                    {/* the details are one tap deeper: a separate target at the tile's end, never a button in a button */}
                    <DetailsButton onPress={(e) => irisPush(oppHref(r.o.id), e)} testID={`club-opp-details-${r.o.id}`} icon={forwardChevron} />
                  </View>
                );
              })}
            </View>
          ) : (
            <Txt v="sub" color={C.text2}>
              {following ? tx('انت متابع النادي، وهنبلّغك أول ما يفتح فرصة.', 'You follow this club: we will tell you the moment one opens.') : tx('تابع النادي وهنبلّغك أول ما يفتح فرصة تناسبك.', 'Follow the club and we will tell you when one that fits you opens.')}
            </Txt>
          )}
        </Rise>

        <Rise i={3} style={{ marginTop: 14 }}>
          <LimeButton testID="club-cta" label={cta.label} icon={cta.icon} tone={cta.tone} onPress={cta.go} />
        </Rise>
      </Panel>
    </Rise>
  );
}

/** The small round "details" control at the end of an opportunity tile. */
function DetailsButton({ onPress, testID, icon }: { onPress: (e: GestureResponderEvent) => void; testID: string; icon: string }) {
  const { end } = useI18n();
  const { C } = useTheme();
  return (
    <Press testID={testID} hitSlop={8} scale={0.88} onPress={onPress} style={[{ position: 'absolute', top: 12 }, end(10)]}>
      <Glass clear radius={18} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={14} color={C.text2} />
      </Glass>
    </Press>
  );
}
