import type { ApplicationStatus, L10n, PostStatus } from '@/types';

/** Short status words for the player's own lists (Egyptian Arabic first). */
export const APP_STATUS: Record<ApplicationStatus, L10n> = {
  applied: { ar: 'اتبعت', en: 'Sent' },
  review: { ar: 'تحت المراجعة', en: 'In review' },
  shortlisted: { ar: 'في القائمة المختصرة', en: 'Shortlisted' },
  referred: { ar: 'اترشّحت', en: 'Referred' },
  invited: { ar: 'معزوم على اختبار', en: 'Invited to a trial' },
  signed: { ar: 'اتعاقدت', en: 'Signed' },
  not_selected: { ar: 'متختارتش المرة دي', en: 'Not selected' },
};
/** statuses worth showing in lime: something good happened */
export const APP_GOOD: ApplicationStatus[] = ['referred', 'invited', 'signed'];

export const POST_STATUS: Record<PostStatus, L10n> = {
  uploading: { ar: 'بيترفع', en: 'Uploading' },
  processing: { ar: 'بيتجهّز', en: 'Processing' },
  needs_tag: { ar: 'علّم نفسك', en: 'Tag yourself' },
  tagging: { ar: 'بيتعلّم', en: 'Tagging' },
  in_review: { ar: 'مع المحللين', en: 'With analysts' },
  rated: { ar: 'منشور', en: 'Published' },
  dismissed: { ar: 'متقيّمش', en: 'Not rated' },
};

/** One concrete drill per skill, for the "work on" lines of the scouting report (written with our analysts' vocabulary). */
export const DRILLS: Partial<Record<string, L10n>> = {
  aerial: { ar: 'كورات عالية على الحيطة: 3 مجموعات × 12، وقابل الكورة في أعلى نقطة توصلها.', en: 'High balls off a wall: 3 sets of 12, meeting the ball at the top of your jump.' },
  strength: { ar: 'ضغط وسكوات بوزن جسمك: 3 مجموعات × 12، يوم ويوم.', en: 'Bodyweight push-ups and squats: 3 sets of 12, every other day.' },
  tackle: { ar: 'واحد ضد واحد في مربع 8 × 8 متر: افتك من غير ما تقع، 10 محاولات.', en: '1 v 1 in an 8 x 8 m square: win the ball without going to ground, 10 attempts.' },
  game_reading: { ar: 'بص على كتفك مرتين قبل ما تستلم، في كل تمرينة تمرير.', en: 'Check both shoulders before you receive, in every passing drill.' },
  cover: { ar: 'اتنين ضد اتنين: خليك ورا زميلك بـ 5 متر وهو بيضغط، 8 دقايق.', en: '2 v 2: stay 5 m behind your teammate while he presses, 8 minutes.' },
  interception: { ar: 'اقرا التمريرة بين اتنين وادخل قدامها: 15 محاولة من كل جنب.', en: 'Read the pass between two players and step in front of it: 15 from each side.' },
  duel: { ar: 'كتف في كتف على كورة مشتركة من 10 متر: 10 محاولات.', en: 'Shoulder to shoulder for a loose ball from 10 m: 10 attempts.' },
  pressing: { ar: 'اضغط في 3 ثواني بعد ما تفقد الكورة، في كل تقسيمة.', en: 'Press within 3 seconds of losing the ball, in every small-sided game.' },
  long_pass: { ar: 'كورة طويلة على مربع 5 × 5 متر من 30 متر: 20 كورة بكل رجل.', en: 'Long ball into a 5 x 5 m square from 30 m: 20 with each foot.' },
  ground_pass: { ar: 'تمرير على الحيطة بلمستين من 8 متر: 50 تمريرة بكل رجل.', en: 'Two-touch wall passes from 8 m: 50 with each foot.' },
  finishing: { ar: 'تسديد من على حدود المنطقة بعد لمسة واحدة: 15 كورة بكل رجل.', en: 'One touch then shoot from the edge of the box: 15 with each foot.' },
  ball_control: { ar: 'استلام كورة عالية ونزّلها في لمسة: 30 كورة.', en: 'Bring a high ball down in one touch: 30 balls.' },
  endurance: { ar: 'جري متقطع 30 ثانية سريع و30 هادي: 12 مرة.', en: 'Intervals, 30 seconds fast and 30 easy: 12 rounds.' },
  off_ball: { ar: 'اتحرك في ضهر المدافع أول ما زميلك يرفع راسه: 15 تحركة.', en: 'Run in behind the defender the moment your teammate looks up: 15 runs.' },
};
