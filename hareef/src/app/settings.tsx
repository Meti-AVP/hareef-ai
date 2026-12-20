import { type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SHIELD } from '@/features/me/art';
import { ArtView, DemoTag, Group, LinkRow, PlusTag, SectionHead, Toggle, TopFade } from '@/features/me/bits';
import { Collapse, MoreToggle } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { PLANS } from '@/logic/me/plans';
import { usePrefs } from '@/logic/me/prefs';
import { useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { PAD, type ThemeMode, useTheme } from '@/theme';
import type { Lang } from '@/types';
import { ConfirmSheet, irisPush, irisReset, irisTheme, Rise, Row, Screen, Segmented, toast, TopBar, Txt, Wordmark } from '@/ui';

type Ask = 'erase' | 'reset' | 'signout' | null;

/**
 * Settings (docs/UX_SIMPLIFY.md 3.21): grouped rows divided by hairlines, one calm panel per group and no tile
 * inside it. Language and look; the account (guardian, Plus, how to read the Score, help); what we send; privacy
 * in one line with the rest behind "learn more"; and at the very bottom the demo reset, sign out and erase, each
 * behind a confirmation.
 */
export default function Settings() {
  const insets = useSafeAreaInsets();
  const { tx, lang } = useI18n();
  const { C, mode } = useTheme();
  const p = usePlayer();
  const setLang = useApp((s) => s.setLang);
  const guardian = useApp((s) => s.guardian);
  const session = useApp((s) => s.session);
  const startDemo = useApp((s) => s.startDemo);
  const signOut = useApp((s) => s.signOut);
  const prefs = usePrefs();
  const [asking, setAsking] = useState<Ask>(null);
  const [more, setMore] = useState(false);

  // the guardian's state in quiet words; approval gets the signal dot, a refusal the alert colour
  const g =
    guardian.status === 'approved'
      ? { t: tx(`${guardian.name} وافق`, 'Approved'), c: C.text2, dot: true }
      : guardian.status === 'pending'
        ? { t: tx('مستنيين الموافقة', 'Waiting for approval'), c: C.text2, dot: false }
        : guardian.status === 'rejected'
          ? { t: tx('الموافقة اترفضت', 'Approval declined'), c: C.alert, dot: false }
          : { t: p.isMinor ? tx('لازم ولي أمرك يوافق', 'Your guardian has to approve') : tx('مش مطلوب، سنّك فوق 18', 'Not needed, you are over 18'), c: C.text2, dot: false };

  const toggles: { key: 'ratings' | 'opportunities' | 'applications' | 'tips' | 'whatsapp' | 'wifiOnly'; t: string; s: string }[] = [
    { key: 'ratings', t: tx('تقييم ماتشاتك', 'Match ratings'), s: tx('أول ما المحلل يخلّص', 'As soon as the analyst is done') },
    { key: 'opportunities', t: tx('فرص تناسبك', 'Opportunities that fit you'), s: tx('مركزك وسنّك ومحافظتك', 'Your position, age and governorate') },
    { key: 'applications', t: tx('تقديماتك', 'Your applications'), s: tx('كل خطوة النادي ياخدها', 'Every step a club takes') },
    { key: 'whatsapp', t: tx('واتساب لولي الأمر', 'WhatsApp to your guardian'), s: tx('نسخة من أهم الأخبار', 'A copy of the news that matters') },
    { key: 'wifiOnly', t: tx('ارفع على الواي فاي بس', 'Upload on Wi-Fi only'), s: tx('توفير باقة النت', 'Saves your mobile data') },
  ];

  const sheet =
    asking === 'erase'
      ? {
          icon: 'trash',
          title: tx('تمسح حسابك وكل بياناتك؟', 'Erase your account and all your data?'),
          body: tx('ماتشاتك وتقييماتك وتقديماتك هيتمسحوا من عندنا ومش هيرجعوا.', 'Your matches, ratings and applications are removed from our side and cannot be brought back.'),
          confirm: tx('امسح كل حاجة', 'Erase everything'),
          cancel: tx('خلّي حسابي', 'Keep my account'),
        }
      : asking === 'signout'
        ? {
            icon: 'rectangle.portrait.and.arrow.right',
            title: tx('تخرج من حسابك؟', 'Sign out?'),
            body: tx('ماتشاتك وتقييماتك فاضلين زي ما هم. تدخل تاني برقمك.', 'Your matches and ratings stay as they are. Sign back in with your number.'),
            confirm: tx('خروج', 'Sign out'),
            cancel: tx('خلّيني', 'Stay'),
          }
        : {
            icon: 'arrow.counterclockwise',
            title: tx('تبدأ الديمو من الأول؟', 'Restart the demo?'),
            body: tx('يوسف يرجع زي ما كان، وكل اللي عملته في الديمو يتمسح.', 'Youssef goes back to the start and everything done in the demo is cleared.'),
            confirm: tx('ابدأ من الأول', 'Restart'),
            cancel: tx('مش دلوقتي', 'Not now'),
          };

  return (
    <Screen top={false}>
      <TopBar title={tx('الإعدادات', 'Settings')} />
      <View style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 8, paddingBottom: insets.bottom + 40 }}>
          {/* language and look */}
          <Rise>
            <Group>
              <Row justify="space-between" gap={12} style={{ minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 }}>
                <Txt v="label" style={{ flex: 1 }}>
                  {tx('اللغة', 'Language')}
                </Txt>
                <Segmented<Lang> style={{ width: 176 }} options={[{ id: 'ar', label: 'عربي' }, { id: 'en', label: 'English' }]} value={lang} onChange={setLang} />
              </Row>
              <Row justify="space-between" gap={12} style={{ minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 }}>
                <Txt v="label" style={{ flex: 1 }}>
                  {tx('المظهر', 'Look')}
                </Txt>
                <Segmented<ThemeMode>
                  style={{ width: 176 }}
                  options={[{ id: 'night', label: tx('ليلي', 'Night') }, { id: 'pearl', label: tx('لؤلؤي', 'Pearl') }]}
                  value={mode}
                  onChange={(m) => irisTheme(m)}
                />
              </Row>
            </Group>
          </Rise>

          {/* the account */}
          <Rise i={1} style={{ marginTop: 24 }}>
            <Group>
              <LinkRow testID="settings-guardian" title={tx('ولي الأمر', 'Guardian')} sub={g.t} subColor={g.c} dot={g.dot} onPress={(e) => irisPush('/guardian', e)} />
              <LinkRow
                testID="settings-plus"
                title={tx('حرّيف بلس', 'Hareef Plus')}
                sub={p.isPlus ? tx('اشتراكك شغّال', 'Your membership is active') : tx(`${PLANS.monthly.price} ج.م في الشهر أو ${PLANS.yearly.price} في السنة`, `EGP ${PLANS.monthly.price} a month or ${PLANS.yearly.price} a year`)}
                trailing={p.isPlus ? <PlusTag /> : undefined}
                onPress={(e) => irisPush('/plus', e, { rim: C.plus })}
              />
              <LinkRow testID="settings-score-help" title={tx('ازاي تقرا سكورك', 'How to read your Score')} sub={tx('السكور والمستويات وخط المحترف', 'The Score, the levels and the pro line')} onPress={(e) => irisPush('/assistant?ask=score' as Href, e)} />
              <LinkRow testID="settings-help" title={tx('مساعدة', 'Help')} sub={tx('اسأل المساعد أو كلّم حد من الفريق', 'Ask the assistant or talk to the team')} onPress={(e) => irisPush('/assistant', e)} />
              <LinkRow testID="settings-credits" title={tx('التراخيص والشكر', 'Licences and credits')} onPress={(e) => irisPush('/credits' as Href, e)} />
            </Group>
          </Rise>

          {/* what we send */}
          <Rise i={2} style={{ marginTop: 24 }}>
            <SectionHead title={tx('نبعتلك إيه', 'What we send you')} />
            <Group>
              {toggles.map((x) => (
                <Row key={x.key} gap={12} style={{ minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Txt v="label" numberOfLines={1}>
                      {x.t}
                    </Txt>
                    <Txt v="sub" color={C.text2} numberOfLines={1}>
                      {x.s}
                    </Txt>
                  </View>
                  <Toggle testID={`pref-${x.key}`} value={prefs[x.key]} onChange={(v) => prefs.set({ [x.key]: v })} />
                </Row>
              ))}
            </Group>
          </Rise>

          {/* privacy: one line, the rest behind "learn more" */}
          <Rise i={3} style={{ marginTop: 24 }}>
            <SectionHead title={tx('بياناتك بتاعتك', 'Your data is yours')} />
            <Group>
              <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
                <Row gap={14} align="flex-start">
                  <ArtView art={SHIELD} style={{ width: 44, height: 44 }} />
                  <Txt v="body" style={{ flex: 1 }}>
                    {tx('بناخد اللي محتاجينه بس: اسمك، سنّك، مركزك وماتشاتك.', 'We keep only what we need: your name, age, position and matches.')}
                  </Txt>
                </Row>
                <Collapse open={more}>
                  <View style={{ gap: 8, paddingTop: 8 }}>
                    <Txt v="body" color={C.text2}>
                      {tx('الأندية الموثّقة بس هي اللي تشوف ملفك. رقمك مش بيظهر لأي حد.', 'Only verified clubs see your file. Your number is never shown to anyone.')}
                    </Txt>
                    {p.isMinor ? (
                      <Txt v="body" color={C.text2}>
                        {tx('سنّك أقل من 18، فولي أمرك لازم يوافق ويقدر يسحب موافقته في أي وقت.', 'You are under 18, so your guardian must approve and can withdraw it any time.')}
                      </Txt>
                    ) : null}
                    <Txt v="sub" color={C.text3}>
                      {tx('ده حقك في قانون حماية البيانات الشخصية رقم 151 لسنة 2020: تطلب نسخة من بياناتك، تصحّحها أو تمسحها.', 'These are your rights under Egypt’s Personal Data Protection Law 151 of 2020: get a copy of your data, correct it, or erase it.')}
                    </Txt>
                  </View>
                </Collapse>
                <MoreToggle testID="settings-privacy-more" open={more} onPress={() => setMore((v) => !v)} label={[tx('اعرف أكتر', 'Learn more'), tx('أقل', 'Less')]} />
              </View>
              <LinkRow testID="settings-export" title={tx('اطلب نسخة من بياناتي', 'Get a copy of my data')} chevron={false} onPress={() => toast({ message: tx('طلبك اتسجّل. هتوصلك خلال 72 ساعة.', 'Request received. You will get it within 72 hours.') })} />
            </Group>
          </Rise>

          {/* the demo and the ways out, at the bottom, each behind a confirmation */}
          <Rise i={4} style={{ marginTop: 24 }}>
            <Group>
              <LinkRow testID="settings-reset" title={tx('ابدأ الديمو من الأول', 'Restart the demo')} sub={tx('يرجّع يوسف زي ما كان', 'Puts Youssef back as he was')} trailing={<DemoTag />} chevron={false} onPress={() => setAsking('reset')} />
              {session !== 'none' ? <LinkRow testID="settings-signout" title={tx('خروج', 'Sign out')} chevron={false} onPress={() => setAsking('signout')} /> : null}
              <LinkRow testID="settings-erase" title={tx('امسح حسابي وبياناتي', 'Erase my account and data')} danger chevron={false} onPress={() => setAsking('erase')} />
            </Group>
          </Rise>

          {/* who made this */}
          <Rise i={5} fade style={{ alignItems: 'center', marginTop: 32 }}>
            <Wordmark height={26} />
            <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 8, paddingHorizontal: 26 }}>
              {tx('حرّيف منتج من SYRA. بنوصّل الموهبة اللي في أي ملعب في مصر للنادي اللي بيدوّر عليها.', 'Hareef is a SYRA product. We connect talent on any pitch in Egypt with the club looking for it.')}
            </Txt>
            <Txt v="track" align="center" color={C.text4} style={{ marginTop: 12 }}>
              {'SYRA  ·  HAREEF 1.0  ·  DEMO'}
            </Txt>
          </Rise>
        </ScrollView>
        <TopFade />
      </View>
      <ConfirmSheet
        open={asking !== null}
        icon={sheet.icon}
        testID={asking === 'erase' ? 'erase-confirm' : asking === 'signout' ? 'signout-confirm' : 'reset-confirm'}
        title={sheet.title}
        body={sheet.body}
        confirm={sheet.confirm}
        cancel={sheet.cancel}
        onConfirm={(e) => {
          const what = asking;
          setAsking(null);
          if (what === 'reset') {
            startDemo();
            toast({ message: tx('رجّعنا كل حاجة زي الأول', 'Everything is back to the start') });
            return;
          }
          irisReset('/intro', e);
          setTimeout(signOut, what === 'erase' ? 420 : 520);
        }}
        onClose={() => setAsking(null)}
      />
    </Screen>
  );
}
