/**
 * Apply, advance and withdraw (mock backend).
 * An application stays where it is until someone moves it: nothing changes on its own while the player watches.
 * In the demo, the part of the analysts and the club is played by hand with advanceApplication (the DEMO control).
 */
import { create } from 'zustand';

import { CLUB_BY_ID } from '@/data/clubs';
import { OPP_BY_ID } from '@/data/opportunities';
import { delay } from '@/services/api';
import { newId, useApp } from '@/store';
import type { Application, ApplicationStatus, L10n, Opportunity } from '@/types';
import { toast } from '@/ui';
import { estimatePercentile, type PlayerState, weakestSkill } from './logic';

/** What went out with each application made in this session (the match he chose, his line to the club). */
export interface Sent {
  postId?: string;
  note?: string;
  /** where his score puts him among the applicants; shown once the review starts */
  percentile?: number;
}
export const useSent = create<{ byApp: Record<string, Sent> }>(() => ({ byApp: {} }));

/** Creates the application at 'applied'. It stays there until advanceApplication moves it. */
export async function submitApplication(o: Opportunity, p: PlayerState, sent: Sent = {}): Promise<string> {
  await delay(750);
  const s = useApp.getState();
  const now = new Date().toISOString();
  const id = `app-${newId()}`;
  const app: Application = {
    id,
    opportunityId: o.id,
    createdAt: now,
    status: 'applied',
    timeline: [{ status: 'applied', at: now }],
    mainGap: weakestSkill(s.skills, p.line),
  };
  s.addApplication(app);
  useSent.setState((st) => ({ byApp: { ...st.byApp, [id]: { ...sent, percentile: estimatePercentile(p.score, o.id) } } }));
  return id;
}

const NEXT: Partial<Record<ApplicationStatus, ApplicationStatus>> = { applied: 'review', review: 'shortlisted', shortlisted: 'referred', referred: 'invited', invited: 'signed' };

/** The status an application would move to next, if any. */
export const nextStatus = (s: ApplicationStatus) => NEXT[s];

/**
 * DEMO: plays the next step of the analysts or the club (review, shortlist, referral, invitation, signing).
 * Adds the timeline event and a notification; the page the player is on shows the change itself.
 */
export function advanceApplication(id: string) {
  const s = useApp.getState();
  const a = s.applications.find((x) => x.id === id);
  const next = a ? NEXT[a.status] : undefined;
  if (!a || !next) return;
  const o = OPP_BY_ID[a.opportunityId];
  const club: L10n = (o && CLUB_BY_ID[o.clubId]?.name) || { ar: 'النادي', en: 'the club' };
  const note: Record<string, L10n> = {
    review: { ar: 'المحللين بدأوا يراجعوا الماتش بتاعك وسكورك', en: 'Analysts started reviewing your match and your score' },
    shortlisted: { ar: 'دخلت القايمة القصيرة: من أحسن المتقدمين على الفرصة دي', en: 'You made the shortlist: among the best applicants for this one' },
    referred: { ar: `المحللين رشّحوك لـ ${club.ar}`, en: `Analysts referred you to ${club.en}` },
    invited: { ar: `${club.ar} بعتلك دعوة الاختبار`, en: `${club.en} sent you a trial invitation` },
    signed: { ar: `${club.ar} اختارك`, en: `${club.en} picked you` },
  };
  const patch: Partial<Application> = { status: next, timeline: [...a.timeline, { status: next, at: new Date().toISOString(), note: note[next] }] };
  if (a.percentile == null) patch.percentile = useSent.getState().byApp[id]?.percentile ?? 70;
  if (next === 'invited' && o) patch.trial = { date: o.trialDate, venue: o.trialVenue };
  s.updateApplication(id, patch);
  s.pushNotification({ kind: 'application', icon: 'paperplane.fill', route: `/application/${id}`, title: note[next], body: { ar: `تقديمك لـ ${club.ar} اتحرّك. افتحه وشوف الخطوة الجاية.`, en: `Your application to ${club.en} moved. Open it to see what comes next.` } });
}

export function cancelApplication(id: string) {
  const s = useApp.getState();
  s.removeApplication(id);
  toast({
    message: s.lang === 'ar' ? 'اتلغى التقديم ورجعلك تقديم الشهر ده' : 'Application withdrawn. You got this month’s slot back',
    tone: 'plain',
    icon: 'arrow.counterclockwise',
  });
}
