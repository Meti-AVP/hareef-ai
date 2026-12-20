import { useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MARK_HERO } from '@/features/me/art';
import { ArtView, TopFade } from '@/features/me/bits';
import { Rich } from '@/features/me/Rich';
import { DemoControl } from '@/features/opps/parts';
import { useI18n } from '@/i18n';
import { answer, type BrainContext, streamText } from '@/logic/assistant/brain';
import { DAILY_CAP, MAX_CHARS, useChatMeta } from '@/logic/assistant/chatMeta';
import { newId, useApp } from '@/store';
import { usePlayer } from '@/store/selectors';
import { F, haptic, PAD, TYPE, useTheme } from '@/theme';
import type { ChatMessage } from '@/types';
import { Chip, Glass, GlassCircle, HScroll, Icon, Mark, Press, Rise, riseIn, Row, Screen, TopBar, Txt } from '@/ui';

/**
 * Ask Hareef (docs/UX_SIMPLIFY.md 3.21, pattern C): a chat that answers from the player's real state, with four
 * ready questions and a way to reach a person. Bubbles, the avatar, the field and its send button are glass; a new
 * bubble rises into place (transform only). `?ask=score` opens it on "how do I read my Score" (Settings, M1).
 */
export default function Assistant() {
  const insets = useSafeAreaInsets();
  const { tx, lang } = useI18n();
  const { C } = useTheme();
  const { ask } = useLocalSearchParams<{ ask?: string }>();
  const p = usePlayer();
  const chat = useApp((s) => s.chat);
  const addChat = useApp((s) => s.addChat);
  const updateChat = useApp((s) => s.updateChat);
  const clearChat = useApp((s) => s.clearChat);
  const posts = useApp((s) => s.posts);
  const applications = useApp((s) => s.applications);
  const guardian = useApp((s) => s.guardian);
  const skills = useApp((s) => s.skills);
  const foot = useApp((s) => s.footStats);
  const meta = useChatMeta();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  /** he asked for a person and none has answered yet */
  const [waitingTeam, setWaitingTeam] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const cancel = useRef<(() => void) | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      cancel.current?.();
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const first = ((lang === 'en' && p.profile.nameEn) || p.profile.name || tx('كابتن', 'captain')).split(' ')[0];
  const ctx: BrainContext = useMemo(
    () => ({ lang, firstName: first, isMinor: p.isMinor, isPlus: p.isPlus, level: p.level, score: p.score, quotaLeft: p.quotaLeft, posts, applications, guardian, skills, footRightPct: foot?.rightPct }),
    [lang, first, p.isMinor, p.isPlus, p.level, p.score, p.quotaLeft, posts, applications, guardian, skills, foot],
  );
  const left = Math.max(0, DAILY_CAP - meta.used());
  const capped = left <= 0;

  const toEnd = () => timers.current.push(setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 60));

  const say = (role: ChatMessage['role'], full: string, after?: () => void) => {
    const id = newId();
    addChat({ id, role, text: '', at: new Date().toISOString() });
    cancel.current = streamText(
      full,
      (partial) => {
        updateChat(id, { text: partial });
        toEnd();
      },
      () => {
        setBusy(false);
        after?.();
      },
    );
  };

  const handOff = () => {
    if (busy || meta.teamJoined || waitingTeam) return;
    haptic.medium();
    setBusy(true);
    addChat({ id: newId(), role: 'user', text: tx('عايز أكلّم حد من الفريق', 'I want to talk to someone from the team'), at: new Date().toISOString() });
    toEnd();
    timers.current.push(
      setTimeout(() => {
        setWaitingTeam(true);
        say('assistant', tx('وصّلت طلبك لفريق حرّيف ومعاه المحادثة دي. بيردّوا هنا في خلال ساعة، كل يوم من 10 الصبح لـ 10 بالليل. هيجيلك إشعار أول ما حد يرد.', 'I passed your request to the Hareef team with this conversation. They answer here within the hour, every day from 10 am to 10 pm. You get a notification when someone replies.'));
      }, 900),
    );
  };
  /** DEMO: the person from the team answers */
  const teamReplies = () => {
    if (busy) return;
    setBusy(true);
    setWaitingTeam(false);
    meta.setTeamJoined(true);
    haptic.success();
    say('team', tx(`أهلاً يا ${first}، معاك سارة من فريق حرّيف. قريت المحادثة. قولّي أقدر أساعدك في إيه؟`, `Hi ${first}, this is Sara from the Hareef team. I have read the conversation. How can I help?`));
  };

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy || capped) return;
    haptic.light();
    setText('');
    setBusy(true);
    const history = useApp.getState().chat;
    addChat({ id: newId(), role: 'user', text: question, at: new Date().toISOString() });
    meta.bump();
    toEnd();
    if (meta.teamJoined) {
      timers.current.push(setTimeout(() => say('team', tx('وصلتني رسالتك. هراجع حسابك وأرد عليك هنا في أقرب وقت.', 'Got your message. I will look at your account and reply here shortly.')), 1500));
      return;
    }
    const [a] = await Promise.all([answer(question, history, ctx), new Promise((r) => timers.current.push(setTimeout(r, 650)))]);
    say('assistant', a.text);
  };

  const asks = [
    tx('سكوري ومستوايا إيه؟', 'What is my score and level?'),
    tx('أتحسّن في إيه؟', 'What should I improve?'),
    tx('تقديماتي وصلت لفين؟', 'Where are my applications?'),
    tx('رجلي اليمين والشمال', 'My right and left foot'),
  ];
  // arriving from Settings with a question: ask it once
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || ask !== 'score') return;
    asked.current = true;
    const t = setTimeout(() => send(tx('ازاي أقرا سكوري؟', 'How do I read my Score?')), 450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);
  const waiting = busy && (!chat.length || chat[chat.length - 1].role === 'user');
  const canSend = !!text.trim() && !busy && !capped;

  return (
    <Screen top={false} ambient={false}>
      <TopBar
        title={meta.teamJoined ? tx('فريق حرّيف', 'Hareef team') : tx('اسأل حرّيف', 'Ask Hareef')}
        right={
          chat.length ? (
            <GlassCircle
              icon="arrow.counterclockwise"
              testID="chat-clear"
              label={tx('ابدأ من جديد', 'Start over')}
              onPress={() => {
                cancel.current?.();
                setBusy(false);
                clearChat();
                setWaitingTeam(false);
                meta.setTeamJoined(false);
              }}
            />
          ) : null
        }
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1 }}>
          <ScrollView ref={scroller} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: 18, paddingBottom: 16, flexGrow: 1 }} onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}>
            {!chat.length ? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 10 }}>
                <Rise fade>
                  <ArtView art={MARK_HERO} melt style={{ width: 210, height: 210 }} />
                </Rise>
                <Rise i={1} fade>
                  <Txt v="title" align="center">
                    {tx(`أهلاً يا ${first}`, `Hi ${first}`)}
                  </Txt>
                  <Txt v="sub" align="center" color={C.text2} style={{ marginTop: 4, paddingHorizontal: 30 }}>
                    {tx('بجاوب من حسابك انت: ماتشاتك، تقييمك والفرص.', 'I answer from your own account: matches, ratings, opportunities.')}
                  </Txt>
                </Rise>
                <Rise i={2}>
                  <Row gap={8} wrap justify="center" style={{ marginTop: 22 }}>
                    {asks.map((a, i) => (
                      <Chip key={a} testID={`ask-${i}`} label={a} onPress={() => send(a)} />
                    ))}
                  </Row>
                </Rise>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {chat.map((m) => (
                  <Bubble key={m.id} m={m} />
                ))}
                {waiting ? <Typing team={meta.teamJoined} /> : null}
              </View>
            )}
          </ScrollView>
          <TopFade />
        </View>

        {/* ready questions and the way to a person */}
        {chat.length ? (
          <HScroll gap={8} contentStyle={{ paddingBottom: 10 }} testID="chat-asks">
            {!meta.teamJoined && !waitingTeam ? <Chip testID="chat-human" icon="person.2.fill" label={tx('كلّم حد من الفريق', 'Talk to the team')} onPress={handOff} /> : null}
            {asks.slice(0, 4).map((a, i) => (
              <Chip key={a} testID={`ask-${i}`} label={a} onPress={() => send(a)} />
            ))}
          </HScroll>
        ) : null}

        {waitingTeam ? <DemoControl testID="chat-team-demo" label={tx('حد من الفريق يرد', 'Someone from the team replies')} onPress={teamReplies} /> : null}

        {/* the field */}
        <View style={{ paddingHorizontal: PAD, paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
          <Glass radius={27} style={{ minHeight: 54, paddingHorizontal: 5, paddingVertical: 5 }}>
          <Row gap={8} align="flex-end">
            <TextInput
              testID="chat-input"
              value={text}
              onChangeText={setText}
              editable={!capped}
              maxLength={MAX_CHARS}
              multiline
              rows={1}
              allowFontScaling={false}
              placeholder={capped ? tx('خلّصت أسئلة النهارده. نكمّل بكرة.', 'That is all for today. Back tomorrow.') : tx('اكتب سؤالك', 'Type your question')}
              placeholderTextColor={C.text3}
              onSubmitEditing={() => send(text)}
              style={[{ flex: 1, minHeight: 44, maxHeight: 110, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 9, color: C.text, fontFamily: TYPE.body.fontFamily, fontSize: TYPE.body.fontSize, textAlign: lang === 'ar' ? 'right' : 'left' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            />
            <Press testID="chat-send" scale={0.9} feedback={false} disabled={!text.trim() || busy || capped} onPress={() => send(text)}>
              {/* lime glass when there is something to send, clear glass when there is not */}
              <Glass interactive clear={!canSend} tint={canSend ? C.lime : undefined} radius={22} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="arrow.up" size={19} color={canSend ? C.limeInk : C.text3} weight="semibold" />
              </Glass>
            </Press>
          </Row>
          </Glass>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  const mine = m.role === 'user';
  if (!m.text) return null;
  if (mine) {
    // his own words: the kit's high-emphasis pill (white on Night, ink on Pearl)
    return (
      <Animated.View entering={riseIn()} style={{ alignSelf: 'flex-end', maxWidth: '82%' }}>
        <Glass tint={C.pill} radius={22} style={{ paddingHorizontal: 15, paddingVertical: 9 }}>
          <Txt v="body" color={C.pillInk}>
            {m.text}
          </Txt>
        </Glass>
      </Animated.View>
    );
  }
  const team = m.role === 'team';
  return (
    <Animated.View entering={riseIn()} style={{ alignSelf: 'flex-start', maxWidth: '90%' }}>
      <Row gap={8} align="flex-end">
        <Face team={team} />
        {/* both speak from plain glass; a person from the team is named over the words, with the signal dot */}
        <Glass radius={22} style={{ flexShrink: 1, paddingHorizontal: 15, paddingVertical: 11 }}>
          {team ? (
            <Row gap={6} style={{ marginBottom: 2 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime }} />
              <Txt v="cap" color={C.text2}>
                {tx('سارة · فريق حرّيف', 'Sara · Hareef team')}
              </Txt>
            </Row>
          ) : null}
          <Rich text={m.text} />
        </Glass>
      </Row>
    </Animated.View>
  );
}

/** Who is speaking: the symbol for the assistant, an initial on white glass for a person. */
function Face({ team }: { team: boolean }) {
  const { tx } = useI18n();
  const { C } = useTheme();
  return (
    <Glass clear={!team} tint={team ? C.pill : undefined} radius={14} style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
      {team ? (
        <Txt v="cap" color={C.pillInk} align="center" style={{ fontFamily: F.semibold }}>
          {tx('س', 'S')}
        </Txt>
      ) : (
        <Mark size={17} />
      )}
    </Glass>
  );
}

/** Three of the brand's dots, taking turns: someone is writing. The dots fade inside the glass, the glass does not. */
function Typing({ team }: { team: boolean }) {
  return (
    <Animated.View entering={riseIn()} style={{ alignSelf: 'flex-start' }}>
      <Row gap={8} align="flex-end">
        <Face team={team} />
        <Glass radius={22} style={{ height: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
          <Row gap={5}>
            {[0, 1, 2].map((i) => (
              <TypingDot key={i} i={i} />
            ))}
          </Row>
        </Glass>
      </Row>
    </Animated.View>
  );
}
function TypingDot({ i }: { i: number }) {
  const { C } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(i * 160, withRepeat(withSequence(withTiming(1, { duration: 380 }), withTiming(0, { duration: 380 })), -1));
  }, [t, i]);
  const a = useAnimatedStyle(() => ({ opacity: 0.35 + t.value * 0.65, transform: [{ translateY: -t.value * 3 }] }));
  return <Animated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.text2 }, a]} />;
}
