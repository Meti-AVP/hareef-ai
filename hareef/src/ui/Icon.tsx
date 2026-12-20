import { Ionicons } from '@expo/vector-icons';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

/** SF Symbol name -> Ionicons name, used only off iOS (web preview, Android). */
const MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  'house': 'home-outline', 'house.fill': 'home',
  'scope': 'locate-outline', 'ticket': 'ticket-outline', 'ticket.fill': 'ticket',
  'shield': 'shield-outline', 'shield.fill': 'shield', 'shield.lefthalf.filled': 'shield-half', 'shield.checkered': 'shield-checkmark', 'checkmark.shield.fill': 'shield-checkmark',
  'person': 'person-outline', 'person.fill': 'person', 'person.2.fill': 'people', 'person.crop.circle': 'person-circle-outline',
  'bell': 'notifications-outline', 'bell.fill': 'notifications', 'gearshape': 'settings-outline', 'gearshape.fill': 'settings',
  'chevron.left': 'chevron-back', 'chevron.right': 'chevron-forward', 'chevron.down': 'chevron-down', 'chevron.up': 'chevron-up',
  'xmark': 'close', 'plus': 'add', 'minus': 'remove', 'checkmark': 'checkmark', 'checkmark.circle.fill': 'checkmark-circle', 'xmark.circle.fill': 'close-circle',
  'arrow.up': 'arrow-up', 'arrow.down': 'arrow-down', 'arrow.right': 'arrow-forward', 'arrow.left': 'arrow-back', 'arrow.up.right': 'arrow-up-outline', 'arrow.up.forward': 'arrow-up-outline',
  'square.and.arrow.up': 'share-outline', 'qrcode': 'qr-code-outline', 'video': 'videocam-outline', 'video.fill': 'videocam', 'play.fill': 'play', 'pause.fill': 'pause',
  'camera': 'camera-outline', 'camera.fill': 'camera', 'photo.on.rectangle': 'images-outline', 'record.circle': 'radio-button-on',
  'star': 'star-outline', 'star.fill': 'star', 'bolt.fill': 'flash', 'flame.fill': 'flame', 'flame': 'flame-outline', 'heart.fill': 'heart', 'heart': 'heart-outline',
  'lock.fill': 'lock-closed', 'lock.open.fill': 'lock-open', 'crown.fill': 'trophy', 'trophy.fill': 'trophy', 'trophy': 'trophy-outline', 'medal.fill': 'medal', 'rosette': 'ribbon-outline',
  'calendar': 'calendar-outline', 'clock': 'time-outline', 'clock.fill': 'time', 'mappin.and.ellipse': 'location-outline', 'location.fill': 'location', 'globe': 'globe-outline',
  'magnifyingglass': 'search', 'slider.horizontal.3': 'options-outline', 'line.3.horizontal.decrease': 'filter', 'ellipsis': 'ellipsis-horizontal',
  'figure.run': 'walk', 'figure.soccer': 'football', 'soccerball': 'football-outline', 'sportscourt': 'football-outline', 'sportscourt.fill': 'football',
  'eye': 'eye-outline', 'eye.fill': 'eye', 'hand.raised.fill': 'hand-left', 'hand.thumbsup.fill': 'thumbs-up', 'sparkles': 'sparkles', 'wand.and.stars': 'color-wand-outline',
  'bubble.left.fill': 'chatbubble', 'bubble.left.and.bubble.right.fill': 'chatbubbles', 'paperplane.fill': 'send', 'envelope.fill': 'mail', 'phone.fill': 'call',
  'doc.text.fill': 'document-text', 'doc.text': 'document-text-outline', 'chart.bar.fill': 'bar-chart', 'chart.line.uptrend.xyaxis': 'trending-up', 'waveform.path.ecg': 'pulse',
  'info.circle': 'information-circle-outline', 'questionmark.circle': 'help-circle-outline', 'exclamationmark.triangle.fill': 'warning', 'trash': 'trash-outline', 'pencil': 'pencil',
  'bookmark': 'bookmark-outline', 'bookmark.fill': 'bookmark', 'creditcard.fill': 'card', 'banknote': 'cash-outline', 'gift.fill': 'gift', 'arrow.triangle.2.circlepath': 'sync',
  'rectangle.portrait.and.arrow.right': 'log-out-outline', 'textformat': 'text', 'moon.fill': 'moon', 'brain.head.profile': 'bulb-outline', 'hare.fill': 'speedometer',
  'building.2.fill': 'business', 'graduationcap.fill': 'school', 'person.badge.shield.checkmark.fill': 'shield-checkmark', 'figure.2.and.child.holdinghands': 'people',
  'ruler': 'resize-outline', 'scalemass': 'barbell-outline', 'number': 'keypad-outline', 'delete.left': 'backspace-outline', 'faceid': 'scan-outline', 'face.smiling': 'happy-outline', 'target': 'locate',
  'checkmark.seal.fill': 'shield-checkmark', 'checkmark.seal': 'shield-checkmark-outline', 'hourglass': 'hourglass-outline', 'flag.checkered': 'flag', 'person.crop.circle.badge.plus': 'person-add', 'video.badge.plus': 'videocam',
  'arrow.counterclockwise': 'refresh', 'rotate.3d': 'sync-outline', 'hand.draw': 'hand-right-outline', 'viewfinder': 'scan-outline', 'timer': 'timer-outline',
};

export interface IconProps {
  /** SF Symbol name */
  name: string;
  size?: number;
  color?: string;
  weight?: SymbolViewProps['weight'];
  style?: StyleProp<ViewStyle>;
}

/** SF Symbols on iOS (Apple's own icon set), an Ionicons stand-in elsewhere. */
export function Icon({ name, size = 22, color: colorProp, weight = 'medium', style }: IconProps) {
  const { C } = useTheme();
  const color = colorProp ?? C.text;
  if (Platform.OS === 'ios') {
    return <SymbolView name={name as SymbolViewProps['name']} size={size} tintColor={color} weight={weight} resizeMode="scaleAspectFit" style={[{ width: size, height: size }, style]} />;
  }
  return <Ionicons name={MAP[name] ?? 'ellipse-outline'} size={size} color={color} style={style as never} />;
}
