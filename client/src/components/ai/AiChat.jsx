import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Send, Sparkles, Trash2 } from 'lucide-react';
import { isToday, isYesterday } from 'date-fns';
import toast from 'react-hot-toast';
import AiAvatar from './AiAvatar';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { aiApi } from '../../api';
import { apiErrorMessage } from '../../utils/errors';
import { formatTime } from '../../utils/format';
import { cn } from '../../utils/cn';

const STARTERS = [
  { label: 'Tell me a joke', prompt: 'Tell me a joke' },
  { label: 'Give me a riddle', prompt: 'Give me a riddle' },
  { label: 'Play a game', prompt: 'Play a game with me' },
  { label: 'Date idea', prompt: 'Give me a fun date idea' },
  { label: 'Hype me up', prompt: 'Hype me up' },
];

function dayKey(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toDateString();
}

function dayLabel(value) {
  const date = new Date(value);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}

function TypingBubble({ name }) {
  return (
    <div className="flex items-end gap-2">
      <AiAvatar size="sm" online={false} className="mb-4" />
      <div className="max-w-[84%]">
        <p className="mb-1 pl-1 text-[10px] font-bold text-ink/45">{name}</p>
        <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-ink/[0.04] bg-white px-4 py-3 shadow-sm">
          <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500" />
          <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500 [animation-delay:120ms]" />
          <span className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-royal-500 [animation-delay:240ms]" />
        </div>
      </div>
    </div>
  );
}

export default function AiChat({ onBack, className }) {
  const [messages, setMessages] = useState([]);
  const [persona, setPersona] = useState({ name: 'Spark', tagline: 'Your playful companion on EKORA', mode: 'local' });
  const [intro, setIntro] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastCountRef = useRef(0);

  const load = () => {
    setLoading(true);
    setLoadError('');
    aiApi
      .chat()
      .then((data) => {
        setPersona(data.persona || persona);
        setIntro(data.intro || '');
        setMessages(data.messages || []);
      })
      .catch((error) => setLoadError(apiErrorMessage(error)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;
    const list = listRef.current;
    if (!list) return;
    const grew = messages.length > lastCountRef.current;
    lastCountRef.current = messages.length;
    if (grew) {
      window.requestAnimationFrame(() => list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' }));
    }
  }, [messages, loading, sending]);

  const groups = useMemo(() => {
    const list = [];
    messages.forEach((message) => {
      const key = dayKey(message.createdAt);
      const last = list[list.length - 1];
      if (!last || last.key !== key) list.push({ key, label: dayLabel(message.createdAt), messages: [message] });
      else last.messages.push(message);
    });
    return list;
  }, [messages]);

  const send = async (value) => {
    const body = String(value ?? text).trim();
    if (!body || sending) return;
    const tempId = `temp-${Date.now()}`;
    setMessages((current) => [
      ...current,
      {
        id: tempId,
        role: 'user',
        content: body,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    setText('');
    setSending(true);
    try {
      const data = await aiApi.send(body);
      setMessages((current) => {
        const withoutTemp = current.filter((message) => message.id !== tempId);
        const next = [...withoutTemp];
        if (data.userMessage) next.push(data.userMessage);
        if (data.reply) next.push(data.reply);
        return next;
      });
      if (data.persona) setPersona(data.persona);
      inputRef.current?.focus();
    } catch (error) {
      setMessages((current) => current.filter((message) => message.id !== tempId));
      setText(body);
      toast.error(apiErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    setClearing(true);
    try {
      const data = await aiApi.clear();
      setMessages([]);
      setIntro(data.intro || '');
      setPersona(data.persona || persona);
      setClearOpen(false);
      toast.success('Conversation cleared. Fresh start ✨');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setClearing(false);
    }
  };

  const showIntro = !loading && !loadError && !messages.length && Boolean(intro);
  const isEmpty = !loading && !loadError && !messages.length;

  return (
    <div className={cn('flex h-full min-h-0 flex-1 flex-col bg-white', className)}>
      <header className="flex items-center gap-3 border-b border-ink/[0.06] px-3 py-3 sm:px-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="icon-btn -ml-1 h-9 w-9 shrink-0 lg:hidden"
            aria-label="Back to chats"
          >
            <ArrowLeft size={18} />
          </button>
        ) : null}
        <AiAvatar size="md" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-bold text-ink">{persona.name}</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-royal-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-royal-700">
              <Sparkles size={9} /> AI
            </span>
          </p>
          <p className="mt-0.5 truncate text-[10px] font-medium text-emerald-700">
            Always online · here to entertain you
          </p>
        </div>
        <button
          type="button"
          onClick={() => setClearOpen(true)}
          className="icon-btn h-9 w-9 shrink-0 text-ink/40 hover:text-rose-600"
          aria-label="Clear conversation"
          title="Clear conversation"
        >
          <Trash2 size={16} />
        </button>
      </header>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto bg-gradient-to-b from-royal-50/40 via-white to-mist/40 px-3 py-4 sm:px-5"
      >
        {loading ? (
          <div className="space-y-4">
            <div className="flex items-end gap-2">
              <div className="h-9 w-9 animate-pulse rounded-full bg-royal-100" />
              <div className="h-16 w-64 animate-pulse rounded-2xl bg-ink/[0.05]" />
            </div>
            <div className="flex justify-end">
              <div className="h-12 w-48 animate-pulse rounded-2xl bg-royal-100" />
            </div>
            <div className="flex items-end gap-2">
              <div className="h-9 w-9 animate-pulse rounded-full bg-royal-100" />
              <div className="h-20 w-56 animate-pulse rounded-2xl bg-ink/[0.05]" />
            </div>
          </div>
        ) : loadError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <AiAvatar size="xl" online={false} />
            <p className="text-sm font-bold text-ink">Spark is off the grid for a second</p>
            <p className="max-w-sm text-xs leading-relaxed text-ink/45">{loadError}</p>
            <Button variant="outline" size="sm" onClick={load}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {showIntro ? (
              <>
                <div className="flex items-end gap-2">
                  <AiAvatar size="sm" className="mb-4" />
                  <div className="max-w-[86%] sm:max-w-[74%]">
                    <p className="mb-1 pl-1 text-[10px] font-bold text-ink/45">{persona.name}</p>
                    <div className="whitespace-pre-wrap break-words rounded-2xl rounded-bl-md border border-ink/[0.04] bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink/80 shadow-sm">
                      {intro}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pl-11">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      onClick={() => send(starter.prompt)}
                      disabled={sending}
                      className="rounded-full border border-royal-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-royal-700 shadow-sm transition hover:border-royal-300 hover:bg-royal-50 disabled:opacity-50"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {groups.map((group) => (
              <div key={group.key} className="space-y-2.5">
                <div className="flex items-center justify-center">
                  <span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-ink/35 shadow-sm">
                    {group.label}
                  </span>
                </div>
                {group.messages.map((message) => {
                  const mine = message.role === 'user';
                  return (
                    <div
                      key={message.id}
                      className={cn('flex items-end gap-2', mine ? 'justify-end' : 'justify-start')}
                    >
                      {!mine ? <AiAvatar size="sm" online={false} className="mb-4" /> : null}
                      <div className={cn('max-w-[86%] sm:max-w-[74%]', mine ? 'items-end' : 'items-start')}>
                        {!mine ? (
                          <p className="mb-1 pl-1 text-[10px] font-bold text-ink/45">{persona.name}</p>
                        ) : null}
                        <div
                          className={cn(
                            'whitespace-pre-wrap break-words px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm',
                            mine
                              ? 'rounded-2xl rounded-br-md bg-royal-600 text-white'
                              : 'rounded-2xl rounded-bl-md border border-ink/[0.04] bg-white text-ink/80',
                            message.pending && 'opacity-70'
                          )}
                        >
                          {message.content}
                        </div>
                        <p
                          className={cn(
                            'mt-1 text-[9px] font-medium text-ink/30',
                            mine ? 'pr-1 text-right' : 'pl-1'
                          )}
                        >
                          {formatTime(message.createdAt)}
                          {message.pending ? ' · sending' : ''}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {sending ? <TypingBubble name={persona.name} /> : null}
          </div>
        )}
      </div>

      <div className="border-t border-ink/[0.06] bg-white px-3 py-3 sm:px-4">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 1000))}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            rows={1}
            maxLength={1000}
            placeholder={`Message ${persona.name}…`}
            disabled={loading || Boolean(loadError)}
            className="field max-h-32 min-h-[44px] flex-1 resize-none py-3 text-sm disabled:opacity-60"
            aria-label={`Message ${persona.name}`}
          />
          <Button
            variant="primary"
            size="icon"
            icon={Send}
            onClick={() => send()}
            loading={sending}
            disabled={!text.trim() || sending || loading || Boolean(loadError)}
            className="h-11 w-11 shrink-0"
            aria-label="Send message"
          />
        </div>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-center text-[9px] text-ink/30">
          <Sparkles size={10} className="text-royal-500" />
          {isEmpty ? 'Pick a starter above or say anything' : 'Spark is AI — playful company, not professional advice'}
        </p>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        onConfirm={clearChat}
        loading={clearing}
        title={`Clear your chat with ${persona.name}?`}
        description="This deletes the whole conversation from your account. Spark will greet you with a fresh start."
        confirmLabel="Clear conversation"
        tone="danger"
      />
    </div>
  );
}
