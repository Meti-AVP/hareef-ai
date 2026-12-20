/**
 * Real club crests, bundled for the demo. They are trademarks of their clubs and are used here only to make
 * the prototype realistic; a release needs each club's permission.
 */
export const CLUB_LOGO: Record<string, number> = {
  ahly: require('@/assets/clubs/ahly.png'),
  zamalek: require('@/assets/clubs/zamalek.png'),
  pyramids: require('@/assets/clubs/pyramids.png'),
  masry: require('@/assets/clubs/masry.png'),
  ismaily: require('@/assets/clubs/ismaily.png'),
  ittihad: require('@/assets/clubs/ittihad.png'),
  smouha: require('@/assets/clubs/smouha.png'),
  enppi: require('@/assets/clubs/enppi.png'),
  zed: require('@/assets/clubs/zed.png'),
  ceramica: require('@/assets/clubs/ceramica.png'),
  mahalla: require('@/assets/clubs/mahalla.png'),
  mokawloon: require('@/assets/clubs/mokawloon.png'),
  modern: require('@/assets/clubs/modern.png'),
  nbe: require('@/assets/clubs/nbe.png'),
  gouna: require('@/assets/clubs/gouna.png'),
  pharco: require('@/assets/clubs/pharco.png'),
  geish: require('@/assets/clubs/geish.png'),
  hodoud: require('@/assets/clubs/hodoud.png'),
  efa: require('@/assets/clubs/efa.png'),
  degla: require('@/assets/clubs/degla.png'),
  petrojet: require('@/assets/clubs/petrojet.png'),
  tanta: require('@/assets/clubs/tanta.png'),
  dakhleya: require('@/assets/clubs/dakhleya.png'),
};

/** The one colour each club is known by: used to light the art behind its crest. */
export const CLUB_TINT: Record<string, string> = {
  ahly: '#E01A2F', zamalek: '#F2F2F2', pyramids: '#3D8BE0', masry: '#13A455', ismaily: '#F6C400', ittihad: '#22B24C',
  smouha: '#3F58D6', enppi: '#D7D7DB', zed: '#12A97B', ceramica: '#F07A2B', mahalla: '#39AEE8', mokawloon: '#F6C700',
  modern: '#27B04B', nbe: '#2E9B49', gouna: '#F2B705', pharco: '#F28C28', geish: '#C8D400', hodoud: '#B5651D', efa: '#D21F2B',
  degla: '#F2C200', petrojet: '#D4202C', tanta: '#F4D80A', dakhleya: '#D8232A',
};
export const clubTint = (id: string) => CLUB_TINT[id] ?? '#21A341';
