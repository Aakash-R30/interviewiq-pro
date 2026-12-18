import { useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { getCsrfToken } from '../config/api.js';
import { webEnv } from '../config/env.js';

interface CoachMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface CoachDrawerProps {
  interviewId: string;
  questionIndex: number;
  questionLabel: string;
  initialMessages?: CoachMessage[];
  open: boolean;
  onClose: () => void;
}

export function CoachDrawer({
  interviewId,
  questionIndex,
  questionLabel,
  initialMessages = [],
  open,
  onClose,
}: CoachDrawerProps) {
  const [messages, setMessages] = useState<CoachMessage[]>(initialMessages);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);

  if (!open) return null;

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;

    setInput('');
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: trimmed },
      { role: 'assistant', content: '' },
    ]);
    setStreaming(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      const csrf = getCsrfToken();
      if (csrf) headers['X-CSRF-Token'] = csrf;

      const response = await fetch(`${webEnv.apiUrl}/api/v1/interview/${interviewId}/coach-chat`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ questionIndex, message: trimmed }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Failed to start AI coach stream');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const clean = line.trim();
          if (!clean.startsWith('data:')) continue;
          try {
            const payload = JSON.parse(clean.slice(5).trim()) as {
              token?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.token) {
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.role === 'assistant') {
                  updated[updated.length - 1] = {
                    ...last,
                    content: last.content + payload.token,
                  };
                }
                return updated;
              });
            }
          } catch {
            // Skip partial chunk
          }
        }
      }
    } catch {
      setMessages((prev) => {
        const updated = [...prev];
        updated[updated.length - 1] = {
          role: 'assistant',
          content: 'Unable to reach AI Coach right now. Please try again.',
        };
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Dialogic AI Coach"
      className="fixed inset-y-0 right-0 z-50 w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl flex flex-col"
    >
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Bot className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">AI Career Coach</h3>
            <p className="text-xs text-slate-500 truncate max-w-[260px]">
              Focused on {questionLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close coach drawer"
          className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">
              Ask anything about this session:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Why did I lose points on correctness?',
                'How can I make my answer stronger using STAR?',
                'Give me a sharper opening sentence.',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
                  className="text-left rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 hover:border-indigo-500 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
              msg.role === 'user'
                ? 'ml-8 bg-indigo-600 text-white'
                : 'mr-6 bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
            }`}
          >
            {msg.content || (streaming ? 'Thinking...' : '')}
          </div>
        ))}
      </div>

      <form
        onSubmit={sendMessage}
        className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask your AI coach..."
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          aria-label="Send message to AI Coach"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
