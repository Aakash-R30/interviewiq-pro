import type { InterviewerPersona } from '@interviewiq/shared';

interface InterviewerAvatarProps {
  persona: InterviewerPersona;
  isSpeaking: boolean;
  subtitle?: string;
}

const PERSONA_META: Record<
  InterviewerPersona,
  { name: string; title: string; accent: string; ring: string; skin: string; hair: string }
> = {
  female: {
    name: 'Elena Vance',
    title: 'Principal Engineering Interviewer',
    accent: 'from-indigo-600 to-cyan-500',
    ring: 'ring-indigo-500/40',
    skin: '#F1C2A0',
    hair: '#1E293B',
  },
  male: {
    name: 'Marcus Chen',
    title: 'Staff Systems Interviewer',
    accent: 'from-emerald-600 to-teal-500',
    ring: 'ring-emerald-500/40',
    skin: '#E0AC8B',
    hair: '#0F172A',
  },
  neutral: {
    name: 'Aria AI',
    title: 'Adaptive Interview Coach',
    accent: 'from-violet-600 to-fuchsia-500',
    ring: 'ring-violet-500/40',
    skin: '#C7D2FE',
    hair: '#4F46E5',
  },
};

export function InterviewerAvatar({ persona, isSpeaking, subtitle }: InterviewerAvatarProps) {
  const meta = PERSONA_META[persona];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-white overflow-hidden shadow-lg">
      <div className="relative p-6 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.22),_transparent_65%)]">
        <div
          className={`relative h-32 w-32 rounded-full p-1 bg-gradient-to-br ${meta.accent} transition-transform duration-300 ${
            isSpeaking ? `scale-105 ring-8 ${meta.ring}` : ''
          }`}
        >
          <div className="h-full w-full rounded-full bg-slate-900 flex items-center justify-center overflow-hidden">
            <svg viewBox="0 0 120 120" className="h-28 w-28" aria-hidden="true">
              <circle cx="60" cy="60" r="56" fill="#0F172A" />
              {persona === 'neutral' ? (
                <>
                  <circle cx="60" cy="54" r="24" fill="#312E81" stroke="#818CF8" strokeWidth="2" />
                  <circle cx="51" cy="50" r="3.5" fill="#A5B4FC" />
                  <circle cx="69" cy="50" r="3.5" fill="#A5B4FC" />
                </>
              ) : (
                <>
                  <path
                    d={
                      persona === 'female'
                        ? 'M30 58 C30 28 90 28 90 58 L93 84 L27 84 Z'
                        : 'M34 52 C34 28 86 28 86 52 L84 44 L36 44 Z'
                    }
                    fill={meta.hair}
                  />
                  <circle cx="60" cy="56" r="22" fill={meta.skin} />
                  <circle cx="52" cy="53" r="2.6" fill="#0F172A" />
                  <circle cx="68" cy="53" r="2.6" fill="#0F172A" />
                </>
              )}
              <ellipse
                cx="60"
                cy="67"
                rx={isSpeaking ? '7' : '5'}
                ry={isSpeaking ? '4.5' : '1.5'}
                fill="#0F172A"
                className="transition-all duration-150"
              />
              <path d="M26 112 C28 90 92 90 94 112 Z" fill="#1E293B" />
            </svg>
          </div>
        </div>

        <div className="mt-4 text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="font-semibold text-base">{meta.name}</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                isSpeaking ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isSpeaking ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'
                }`}
              />
              {isSpeaking ? 'Speaking' : 'Listening'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{meta.title}</p>
        </div>

        {/* Synchronized Audio Waveform */}
        <div className="mt-4 flex items-end justify-center gap-1 h-5" aria-hidden="true">
          {[0.4, 0.85, 0.6, 1, 0.7, 0.9, 0.5].map((h, i) => (
            <span
              key={i}
              style={{
                height: isSpeaking ? `${Math.round(h * 18)}px` : '4px',
                transitionDelay: `${i * 35}ms`,
              }}
              className={`w-1 rounded-full transition-all duration-200 ${
                isSpeaking ? 'bg-cyan-400' : 'bg-slate-700'
              }`}
            />
          ))}
        </div>
      </div>

      {subtitle && (
        <div className="border-t border-slate-800 bg-slate-900/90 px-4 py-3 text-xs text-slate-200 leading-relaxed">
          <span className="text-[10px] uppercase tracking-wider text-indigo-400 font-semibold block mb-1">
            Live Subtitles
          </span>
          {subtitle}
        </div>
      )}
    </div>
  );
}
