import { useMemo, useState } from 'react';
import { WINDOWS_FONTS, hasFont } from './fonts';
import { t } from './i18n';
import { useStore } from './store';

export function FontField({ label, value, onChange, auto }: { label: string; value: string; onChange: (v: string) => void; auto?: string }) {
  const fonts = useStore((s) => s.fonts), [typing, setTyping] = useState(false);
  const mine = useMemo(() => [...new Set(fonts.map((f) => f.family))].sort(), [fonts]);
  const system = useMemo(() => WINDOWS_FONTS.filter((f) => !mine.includes(f)), [mine]);
  const other = typing || (value !== '' && !mine.includes(value) && !system.includes(value));
  const missing = useMemo(() => value.trim() !== '' && !hasFont(value), [value, fonts]);
  return <div className="field"><span>{label}</span>
    <select aria-label={label} value={other ? '+' : value} onChange={(e) => { const v = e.target.value; setTyping(v === '+'); onChange(v === '+' ? '' : v); }}>
      <option value="">{auto ?? t('fontAuto')}</option>
      {mine.length > 0 && <optgroup label={t('fontImported')}>{mine.map((f) => <option key={f} style={{ fontFamily: `"${f}"` }}>{f}</option>)}</optgroup>}
      <optgroup label={t('fontWindows')}>{system.map((f) => <option key={f} style={{ fontFamily: `"${f}"` }}>{f}</option>)}</optgroup><option value="+">{t('fontOther')}</option></select>
    {other && <input autoFocus={typing} placeholder={t('fontName')} value={value} onChange={(e) => { setTyping(true); onChange(e.target.value); }} />}
    {missing && <small>{t('fontMissing')}</small>}</div>;
}
