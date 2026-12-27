import { getLang, type Lang } from '../shared/i18n';

/** The few words the table itself writes: brushed on your desk, and on the name tags. */
const WORDS = {
  vi: { house: 'phe của bạn', hand: 'bài kín', honor: 'danh dự', played: 'đã ra', dead: 'đã bị hạ', turn: 'đang chọn', next: 'tiếp theo', pick: 'Chọn {p}', picked: 'Bỏ chọn {p}', reset: 'Về góc nhìn đầu', table: 'Bàn chơi 3D. Mũi tên để xoay, + và - để phóng to, thu nhỏ.' },
  en: { house: 'your house', hand: 'secret cards', honor: 'honor', played: 'played', dead: 'killed', turn: 'choosing', next: 'next', pick: 'Pick {p}', picked: 'Unpick {p}', reset: 'Reset view', table: 'The 3D table. Arrow keys turn it, + and - zoom.' },
} satisfies Record<Lang, Record<string, string>>;
export const words = () => WORDS[getLang()];
