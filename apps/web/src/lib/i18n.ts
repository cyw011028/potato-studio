/**
 * 全局中英文切换 Hook（与 useLocale 状态持久化联动，全站即时生效）
 */
import { useLocale } from './store';

export function useT() {
  const { locale, setLocale } = useLocale();
  const isEn = locale === 'en';
  const t = (zh: string, en: string) => (isEn ? en : zh);
  return { locale, setLocale, isEn, t };
}
