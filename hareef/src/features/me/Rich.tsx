import { View } from 'react-native';

import { F, useTheme } from '@/theme';
import { Row, Txt } from '@/ui';
import { stripEmoji } from './bits';

/** **bold** spans inside one line. */
function Inline({ text, color }: { text: string; color: string }) {
  const parts = text.split('**');
  return (
    <Txt v="body" color={color} style={{ flexShrink: 1 }}>
      {parts.map((s, i) =>
        i % 2 ? (
          <Txt key={i} v="body" color={color} style={{ fontFamily: F.semibold }}>
            {s}
          </Txt>
        ) : (
          s
        ),
      )}
    </Txt>
  );
}

/** The small Markdown the assistant speaks: paragraphs, **bold**, "- " bullets and "1. " steps. No emoji. */
export function Rich({ text, color }: { text: string; color?: string }) {
  const { C } = useTheme();
  const ink = color ?? C.text;
  const lines = stripEmoji(text).split('\n');
  return (
    <View style={{ gap: 4 }}>
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (!line) return <View key={i} style={{ height: 4 }} />;
        const bullet = /^[-•]\s+(.*)$/.exec(line);
        const step = /^(\d+)[.)]\s+(.*)$/.exec(line);
        if (bullet) {
          return (
            <Row key={i} gap={8} align="flex-start">
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.lime, marginTop: 10 }} />
              <Inline text={bullet[1]} color={ink} />
            </Row>
          );
        }
        if (step) {
          return (
            <Row key={i} gap={8} align="flex-start">
              <Txt v="body" color={C.text3} style={{ width: 16 }}>
                {step[1]}
              </Txt>
              <Inline text={step[2]} color={ink} />
            </Row>
          );
        }
        return <Inline key={i} text={line} color={ink} />;
      })}
    </View>
  );
}
