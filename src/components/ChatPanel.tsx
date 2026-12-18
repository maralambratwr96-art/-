import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, MessageSquare, Send } from 'lucide-react';
import { ChatMessage, QUICK_CHAT_CHIPS } from '../data/worldData';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  unreadCount: number;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  isOpen,
  onToggleOpen,
  unreadCount,
}) => {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInput('');
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex items-center gap-2 rounded-xl border border-[#f3efe6]/18 bg-[#0e131b]/90 px-4 py-2.5 text-sm font-semibold text-[#f3efe6] shadow-lg transition-colors hover:border-[#d97736]/60 hover:bg-[#17202d] cursor-pointer"
      >
        <MessageSquare className="h-4 w-4 text-[#e9a967]" />
        <span className="whitespace-nowrap">شات الساحة</span>
        {unreadCount > 0 && (
          <span className="rounded-md bg-[#d97736] px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      aria-label="شات ساحة مدينة الأمل"
      className="flex w-[min(320px,calc(100vw-150px))] flex-col overflow-hidden rounded-xl border border-[#f3efe6]/15 bg-[#0e131b]/92 shadow-2xl sm:w-[340px]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#f3efe6]/10 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#e9a967]" />
          <h2 className="text-xs font-bold text-[#f3efe6]">شات الساحة</h2>
          <span className="text-[11px] text-[#a79f90]">·</span>
          <span className="text-[11px] text-[#a79f90] tabular-nums">{messages.length} رسالة</span>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-label="تصغير الشات"
          className="rounded-md p-1 text-[#a79f90] transition-colors hover:bg-[#f3efe6]/10 hover:text-[#f3efe6] cursor-pointer"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div
        ref={listRef}
        className="subtle-scroll flex h-[156px] flex-col gap-2 overflow-y-auto px-3 py-2.5"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-lg px-2.5 py-1.5 text-xs leading-relaxed ${
              m.isSelf
                ? 'self-end border border-[#2a9d8f]/35 bg-[#2a9d8f]/20 text-[#f3efe6]'
                : m.isSystem
                ? 'border border-[#f3efe6]/8 bg-[#f3efe6]/6 text-[#cfc7b8]'
                : 'self-start border border-[#f3efe6]/10 bg-[#1a222e] text-[#f3efe6]'
            }`}
          >
            <div className="mb-0.5 flex items-center gap-1.5 text-[11px]">
              <span
                className={`font-bold ${
                  m.isSelf
                    ? 'text-[#66cfc2]'
                    : m.isSystem
                    ? 'text-[#e9a967]'
                    : 'text-[#f4a261]'
                }`}
              >
                {m.sender}
              </span>
              <span className="text-[10px] text-[#8d8578]">{m.timestamp}</span>
            </div>
            <p className="break-words">{m.text}</p>
          </div>
        ))}
      </div>

      {/* Quick greeting buttons */}
      <div className="subtle-scroll flex gap-1.5 overflow-x-auto border-t border-[#f3efe6]/8 px-2.5 py-2">
        {QUICK_CHAT_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onSendMessage(chip)}
            className="whitespace-nowrap shrink-0 rounded-md border border-[#f3efe6]/12 bg-[#1a222e] px-2.5 py-1 text-[11px] font-medium text-[#dfd8ca] transition-colors hover:border-[#e9a967]/50 hover:text-white cursor-pointer"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-[#f3efe6]/10 p-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="اكتب رسالة لمن حولك..."
          maxLength={180}
          className="min-w-0 flex-1 rounded-lg border border-[#f3efe6]/12 bg-[#18202c] px-3 py-2 text-xs text-[#f3efe6] placeholder-[#8f877b] outline-none focus:border-[#d97736]"
        />
        <button
          type="submit"
          aria-label="إرسال الرسالة"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d97736] text-white transition-colors hover:bg-[#e58442] cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
};
