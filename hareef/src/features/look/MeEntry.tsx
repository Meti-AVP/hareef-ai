import { type GestureResponderEvent } from 'react-native';

import { useHair } from '@/features/avatar/store';
import { useKit } from '@/features/kit/store';
import { LinkRow } from '@/features/me/bits';
import { useI18n } from '@/i18n';
import { irisPush } from '@/ui';

import { hairOf, kitOf } from './data';
import { PlayerStill } from './still';

/** The Me tab's way to his 3D player: a still of the player as he dressed him, and what he wears. */
export function MePlayerRow() {
  const { tx, L } = useI18n();
  const [kit] = useKit();
  const [hair] = useHair();
  return (
    <LinkRow
      testID="me-player3d"
      title={tx('لاعبك 3D', 'Your 3D player')}
      sub={`${L(kitOf(kit).name)} · ${L(hairOf(hair).name)}`}
      leading={<PlayerStill size={40} radius={14} />}
      onPress={(e: GestureResponderEvent) => irisPush('/avatar', e)}
    />
  );
}
