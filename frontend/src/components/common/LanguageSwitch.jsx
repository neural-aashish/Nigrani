import { Languages } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export function LanguageSwitch({ light = false }) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language selection"
      className={`inline-flex items-center rounded-[4px] border p-0.5 text-xs font-semibold ${
        light
          ? 'border-emerald-700/90 bg-[#064E3B] text-emerald-100'
          : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#435A4F]'
      }`}
    >
      <Languages className="ml-1.5 mr-1 h-3.5 w-3.5 opacity-80" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`rounded-[3px] px-2 py-1 transition-colors cursor-pointer ${
          lang === 'en'
            ? light
              ? 'bg-white text-[#033624]'
              : 'bg-[#047857] text-white'
            : 'hover:opacity-85'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        aria-pressed={lang === 'hi'}
        className={`rounded-[3px] px-2 py-1 transition-colors cursor-pointer ${
          lang === 'hi'
            ? light
              ? 'bg-white text-[#033624]'
              : 'bg-[#047857] text-white'
            : 'hover:opacity-85'
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
