import { View } from 'react-native';

import { OPP_BY_ID } from '@/data/opportunities';
import { GROUPS, to100 } from '@/data/skills';
import { PlusTag } from '@/features/me/bits';
import { useI18n } from '@/i18n';
import { comparison, type PlayerState } from '@/logic/opps/logic';
import { useApp } from '@/store';
import { useTheme } from '@/theme';
import type { Application } from '@/types';
import { Icon, irisPush, Meter, Panel, Press, Row, Txt, Well } from '@/ui';

/** "81%" kept left-to-right inside an Arabic sentence, so the sign stays after the number. */
const PCT = (n: number) => `${String.fromCharCode(0x202a)}${n}%${String.fromCharCode(0x202c)}`;

/**
 * Where he stands among the applicants, said once in one sentence (UX_SIMPLIFY P5). The skill-by-skill comparison
 * with the players who were picked is Plus: for members it is shown; for everyone else it is one quiet locked row
 * with the Plus tag and a chevron (P6), never a second primary button.
 */
export function Standing({ app, p }: { app: Application; p: PlayerState }) {
  const { tx, forwardChevron } = useI18n();
  const { C } = useTheme();
  const o = OPP_BY_ID[app.opportunityId];
  const has = app.percentile != null;

  return (
    <View style={{ gap: 12 }}>
      <Txt v="body" color={has ? C.text : C.text2}>
        {has
          ? tx(`أعلى من ${PCT(app.percentile!)} من ${o?.applicants ?? ''} متقدّم`, `Above ${app.percentile}% of ${o?.applicants ?? ''} applicants`)
          : tx('ترتيبك هيظهر أول ما المحللين يبدأوا المراجعة.', 'Your rank appears as soon as analysts start the review.')}
      </Txt>
      {p.isPlus ? (
        <Compare app={app} p={p} />
      ) : (
        <Press testID="standing-plus" scale={0.98} onPress={(e) => irisPush('/plus', e, { rim: C.plus })}>
          <Well interactive radius={20} pad={0}>
            <Row gap={12} style={{ minHeight: 64, paddingHorizontal: 16 }}>
              <Icon name="lock.fill" size={16} color={C.text3} />
              <View style={{ flex: 1 }}>
                <Txt v="label" numberOfLines={1}>
                  {tx('قارن نفسك باللي اتختاروا', 'Compare with those picked')}
                </Txt>
                <Txt v="sub" color={C.text2} numberOfLines={1}>
                  {tx('مهارة مهارة', 'Skill by skill')}
                </Txt>
              </View>
              <PlusTag />
              <Icon name={forwardChevron} size={13} color={C.text3} />
            </Row>
          </Well>
        </Press>
      )}
    </View>
  );
}

/** The comparison itself (Plus members): you, the picked players and everyone, group by group. */
function Compare({ app, p }: { app: Application; p: PlayerState }) {
  const { tx, L } = useI18n();
  const { C } = useTheme();
  const skills = useApp((s) => s.skills);
  const rows = comparison(app.opportunityId, skills, p.line);
  return (
    <Panel radius={28} pad={20}>
      <Row gap={12} justify="flex-end">
        <Legend color={C.lime} label={tx('انت', 'You')} />
        <Legend color={C.text} label={tx('المختارين', 'Selected')} />
        <Legend color={C.text3} label={tx('الكل', 'All')} />
      </Row>
      <View style={{ gap: 14, marginTop: 12 }}>
        {rows.map((r, i) => (
          <View key={r.group}>
            <Row justify="space-between" style={{ marginBottom: 6 }}>
              <Txt v="sub" color={C.text2}>
                {L(GROUPS.find((g) => g.id === r.group)?.name)}
              </Txt>
              <Txt v="sub" color={C.text2}>
                {to100(r.you)} · {to100(r.selected)}
              </Txt>
            </Row>
            <View style={{ gap: 4 }}>
              <Meter value={r.you} max={5} color={C.lime} height={4} delay={200 + i * 80} />
              <Meter value={r.selected} max={5} color={C.text} height={4} delay={240 + i * 80} />
              <Meter value={r.all} max={5} color={C.text3} height={4} delay={280 + i * 80} />
            </View>
          </View>
        ))}
      </View>
    </Panel>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const { C } = useTheme();
  return (
    <Row gap={5}>
      <View style={{ width: 10, height: 4, borderRadius: 2, backgroundColor: color }} />
      <Txt v="cap" color={C.text3}>
        {label}
      </Txt>
    </Row>
  );
}
