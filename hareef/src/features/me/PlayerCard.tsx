import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { shareCode } from '@/logic/me/derive';
import { useTheme } from '@/theme';
import { Mark } from '@/ui';

/*
 * The player card itself is the family card (features/card, HCard); the screen is app/player-card.tsx.
 * What stays here: the code a scout scans, and the player's short code and link.
 */

export const playerCode = (username: string, birthYear?: number) => shareCode(username || 'hareef', birthYear).replace('KSH', 'HRF');
/** what the code on the back of the card opens */
export const playerUrl = (username?: string) => `https://hareef.app/p/${username || 'player'}`;

/**
 * A real QR code (error correction H, so the symbol can sit in its centre and it still scans), drawn as one path.
 * Keep it on white with a quiet margin around it.
 */
export function Code({ value, size, color }: { value: string; size: number; color?: string }) {
  const { C } = useTheme();
  const ink = color ?? C.ink;
  const { n, d } = useMemo(() => {
    const q = qrcode(0, 'H');
    q.addData(value);
    q.make();
    const count = q.getModuleCount();
    const mid = (count - 1) / 2;
    let path = '';
    for (let r = 0; r < count; r++)
      for (let c = 0; c < count; c++) {
        // the middle 7 x 7 modules are left clear for the symbol (well inside what level H recovers)
        if (Math.abs(r - mid) <= 3 && Math.abs(c - mid) <= 3) continue;
        if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
      }
    return { n: count, d: path };
  }, [value]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
        <Path d={d} fill={ink} />
      </Svg>
      <View style={{ position: 'absolute' }}>
        <Mark size={(size / n) * 6.2} ring={ink} ball={ink} />
      </View>
    </View>
  );
}
