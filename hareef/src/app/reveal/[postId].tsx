import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CLUB_LOGO } from '@/data/clubMedia';
import { ageFromBirthYear, CURRENT_YEAR, GOV_BY_ID, POSITION_BY_ID } from '@/data/geo';
import { LEVELS } from '@/data/skills';
import { usePhotoArt, withPhoto } from '@/features/photo/store';
import { FAMILY_INFO, familyFor, metalFor, METAL_INFO } from '@/features/card';
import { cardDataFor, isShortlisted } from '@/features/me/card';
import { PackSheet } from '@/features/walkout/PackSheet';
import { Walkout, type WalkoutData } from '@/features/walkout/Walkout';
import { useI18n } from '@/i18n';
import { nextLevelGap, type PlayerSnapshot, playerSnapshot, rateNow, revealMeta } from '@/logic/video/pipeline';
import { useUpload } from '@/logic/video/uploadStore';
import { useApp } from '@/store';
import { PAD, useTheme } from '@/theme';
import { irisBack, irisPush, LimeButton, Mark, Screen, toast, TopBar, Txt } from '@/ui';

/**
 * The two rated matches the demo player arrives with were revealed before the demo began. Replaying one shows
 * that moment as it was: his first Score, then the match that made him Talent (the story his notifications tell).
 */
const SEEDED: Record<string, { before: PlayerSnapshot; after: PlayerSnapshot }> = {
  'post-2': { before: { score: 0, level: 2, ratedMatch: 0 }, after: { score: 57, level: 3, ratedMatch: 1 } },
  'post-1': { before: { score: 57, level: 3, ratedMatch: 1 }, after: { score: 61, level: 4, ratedMatch: 2 } },
};

/**
 * The reveal: his card box, then the walkout (docs/DIRECTION_1219.md section 2). Opens from the notification, the
 * video page, or directly. Web preview: `?at=<ms>` skips the box and freezes the walkout on that moment.
 */
export default function RevealRoute() {
  const { postId, at, tier } = useLocalSearchParams<{ postId: string; at?: string; tier?: string }>();
  const post = useApp((s) => s.posts.find((p) => p.id === postId));
  const profile = useApp((s) => s.profile);
  const skills = useApp((s) => s.skills);
  const applications = useApp((s) => s.applications);
  // his card photo, if he made one: the walkout lands it on the card instead of the figure
  const photo = usePhotoArt();
  const { tx, L, lang } = useI18n();
  const { C } = useTheme();
  const insets = useSafeAreaInsets();

  // opened before the (simulated) analyst finished: the rating lands now, quietly, and the walkout plays it
  useEffect(() => {
    if (post && post.status === 'in_review' && !post.rating) rateNow(post.id, { silent: true });
  }, [post]);

  // the player's numbers as they stand when the walkout starts (they must not move under it)
  const rating = post?.rating;
  const [snap] = useState(() => (postId ? revealMeta.get(postId) : undefined));
  const [fallback] = useState(() => playerSnapshot());
  const meta = (postId ? revealMeta.get(postId) : undefined) ?? snap ?? (postId ? SEEDED[postId] : undefined);

  const freeze = Platform.OS === 'web' && at != null && !Number.isNaN(Number(at)) ? Number(at) : undefined;
  const [phase, setPhase] = useState<'box' | 'walk'>(freeze != null ? 'walk' : 'box');
  // web preview: `?tier=full|board|quick` plays a given show
  const devTier = Platform.OS === 'web' && (tier === 'full' || tier === 'board' || tier === 'quick') ? tier : undefined;

  // seen: the video page stops offering "reveal" and the bell stops asking
  useEffect(() => {
    if (!rating || !postId) return;
    if (useUpload.getState().revealPostId === postId) useUpload.getState().set({ revealPostId: undefined });
    const s = useApp.getState();
    s.notifications.filter((n) => !n.read && n.route === `/reveal/${postId}`).forEach((n) => s.markNotificationRead(n.id));
  }, [rating, postId]);

  const after = meta?.after ?? fallback;
  const before = meta ? Math.min(meta.before.score, after.score) : after.score;

  const data = useMemo<WalkoutData | null>(() => {
    if (!rating) return null;
    const posId = profile.positions[0];
    const pos = posId ? POSITION_BY_ID[posId] : undefined;
    const gov = profile.governorateId ? GOV_BY_ID[profile.governorateId] : undefined;
    const club = profile.currentClub || tx('لاعب حر', 'Free agent');
    const card = withPhoto(cardDataFor({ profile, skills, score: after.score, L, tx, lang }), photo);
    // he lands first as the card he had (his old Score's metal), then earns the new one
    const from = { family: 'level' as const, metal: metalFor(before > 0 ? before : after.score) };
    const year = profile.birthYear ?? CURRENT_YEAR - 15;
    const to = familyFor({ score: after.score, before, overall: rating.overall, shortlisted: isShortlisted(applications), confirmed: true });
    const info = FAMILY_INFO[to.family];
    const metal = to.family === 'level' ? METAL_INFO[to.metal ?? from.metal] : null;
    const gap = nextLevelGap(after);
    const target = LEVELS[gap.target - 1];
    const next =
      after.level >= 5 ? tx('انت محترف. كمّل كده', 'You are Pro. Keep going')
      : gap.points > 0 ? tx(`ناقصك ${gap.points} نقط وتبقى ${L(target.name)}`, `${gap.points} points from ${L(target.name)}`)
      : gap.videos > 0 ? tx(`ناقصك ${gap.videos === 1 ? 'ماتش واحد' : `${gap.videos} ماتشات`} وتبقى ${L(target.name)}`, `${gap.videos} more rated ${gap.videos === 1 ? 'match' : 'matches'} to ${L(target.name)}`)
      : tx(`قرّبت جداً من ${L(target.name)}`, `So close to ${L(target.name)}`);
    return {
      card,
      from,
      to,
      before,
      after: after.score,
      banners: [
        { kind: 'position', code: posId ?? 'CM', name: pos ? L(pos.name) : tx('لاعب', 'Player') },
        { kind: 'gov', id: gov?.id, name: gov ? L(gov.name) : tx('مصر', 'Egypt') },
        // Egyptian youth football plays by birth year: the band he plays in, and his year
        { kind: 'age', year, band: `U${ageFromBirthYear(year) + 1}`, label: tx('مواليد', 'Born') },
        { kind: 'club', name: club, crest: clubCrest(club) },
      ],
      title: metal ? `${L(info.name)} · ${L(metal.name)}` : L(info.name),
      latin: metal ? `${info.latin} · ${metal.latin}` : info.latin,
      next,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rating, profile, skills, applications, lang, after.score, before, photo]);

  if (!post || !rating || !data) {
    const waiting = !!post && post.status !== 'dismissed';
    return (
      <Screen top={false}>
        <TopBar close />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 6 }}>
          <Mark size={54} ring={waiting ? C.lime : C.text4} ball={waiting ? C.text : C.text3} />
          <Txt v="heading" align="center" style={{ marginTop: 14 }}>
            {waiting ? tx('لسه ماتقيّمش', 'Not rated yet') : tx('مفيش تقييم هنا', 'No rating here')}
          </Txt>
          <Txt v="sub" color={C.text2} align="center">
            {waiting ? tx('أول ما المحلل يخلص هنبعتلك إشعار، وتيجي هنا تكشف تقييمك.', 'We notify you the moment the analyst finishes, then you reveal it here.') : tx('ارفع ماتش، علّم نفسك، والمحللين يقيّموك.', 'Upload a match, tag yourself, and the analysts rate you.')}
          </Txt>
        </View>
        <LimeButton
          testID="reveal-empty-cta"
          label={post ? tx('افتح الفيديو', 'Open the video') : tx('ارفع ماتش', 'Upload a match')}
          onPress={(e) => irisPush(post ? { pathname: '/video/[postId]', params: { postId: post.id } } : '/upload', e, { replace: true })}
          style={{ marginHorizontal: PAD, marginBottom: Math.max(insets.bottom, 12) + 8 }}
        />
      </Screen>
    );
  }

  const share = async () => {
    const message = tx(`سكوري على حرّيف بقى ${data.after}. شوف كارتي: hareef.app/p/${profile.username || 'me'}`, `My Hareef Score is ${data.after}. See my card: hareef.app/p/${profile.username || 'me'}`);
    try {
      if (Platform.OS === 'web') throw new Error('no share sheet');
      await Share.share({ message });
    } catch {
      await Clipboard.setStringAsync(message).catch(() => {});
      toast({ tone: 'plain', icon: 'checkmark.circle.fill', message: tx('اللينك اتنسخ', 'Link copied') });
    }
  };

  const analyst = L(rating.analyst).split(' · ')[0];
  return (
    <Screen top={false} ambient={false}>
      {phase === 'box' ? (
        <PackSheet
          line={tx(`${analyst} قيّم ماتشك. كارتك الجديد جوّه.`, `${analyst} rated your match. Your new card is inside.`)}
          onOpened={() => setPhase('walk')}
          onClose={(e) => irisBack('/', e)}
        />
      ) : (
        <Walkout key={post.id} data={data} freezeAt={freeze} tier={devTier} onSkills={(e) => irisPush('/skills', e, { replace: true })} onShare={share} onClose={(e) => irisBack('/', e)} />
      )}
    </Screen>
  );
}

/** The crest of a club we know by its Arabic name; youth centres and small academies have none (the banner draws one). */
function clubCrest(name: string): number | undefined {
  const known: Record<string, string> = { 'الأهلي': 'ahly', 'الزمالك': 'zamalek', 'بيراميدز': 'pyramids', 'الإسماعيلي': 'ismaily', 'المصري': 'masry', 'سموحة': 'smouha', 'زد': 'zed' };
  const id = known[name.trim()];
  return id ? CLUB_LOGO[id] : undefined;
}
