import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  Copy,
  Lightbulb,
  Trash2,
} from 'lucide-react';
import { helpdeskService } from '../../services/helpdeskService.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { ChatHistoryItem } from '../../types/helpdesk.js';
import { FeedbackBanner } from '../../components/shared/FeedbackBanner.js';
import { UserAvatar } from '../../components/shared/UserAvatar.js';
import { RiphahLogo } from '../../components/common/RiphahLogo.js';
import { cn } from '../../utils/cn.js';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  category?: string;
  confidence?: number;
  provider?: 'gemini' | 'mock';
  relatedQuestions?: string[];
  isErrorFallback?: boolean;
  timestamp: string;
}

const QUICK_PROMPTS = [
  {
    title: 'How do 1–3 proposal batches work?',
    hint: 'Proposal wizard, team approval & teacher review',
  },
  {
    title: 'Help me brainstorm an FYP idea',
    hint: 'Explore trending topics in AI, Web, or Cybersecurity',
  },
  {
    title: 'Explain CGPA calculation',
    hint: 'Grade points, quality points & recording semesters',
  },
  {
    title: 'How to track project milestones?',
    hint: 'Milestones, Kanban tasks & calendar view',
  },
];

const DISABLED_SEND_CLASSES =
  'disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500';

const isSafeHref = (href: string): boolean => {
  try {
    const url = new URL(href);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Renders inline Markdown spans (bold, italic, inline code, safe links) using React elements.
 */
const renderInlineMarkdown = (text: string, keyPrefix: string): React.ReactNode[] => {
  const tokens: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={key} className="font-semibold text-heading">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={key}
          className="rounded border border-border/80 bg-bg px-1.5 py-0.5 font-mono text-[0.85em] text-heading"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        tokens.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-main underline-offset-2 hover:underline"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(linkMatch ? linkMatch[1] : token);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      tokens.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
};

const CodeBlock: React.FC<{ language?: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-border bg-zinc-900 text-zinc-100 dark:bg-[#0b0b0b]">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-3.5 py-1.5 text-[11px] text-zinc-300">
        <span className="font-mono lowercase">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const MarkdownContent: React.FC<{ content: string }> = ({ content }) => {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-heading/90 break-words">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language =
            firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : '';
          const code =
            firstNewline !== -1 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner;
          return <CodeBlock key={`code-${segIdx}`} language={language} code={code} />;
        }

        const lines = segment.split('\n');
        const nodes: React.ReactNode[] = [];
        let listItems: { ordered: boolean; items: string[] } | null = null;

        const flushList = (keySuffix: number) => {
          if (!listItems) return;
          if (listItems.ordered) {
            nodes.push(
              <ol
                key={`ol-${segIdx}-${keySuffix}`}
                className="list-decimal space-y-1.5 pl-5 text-heading/90"
              >
                {listItems.items.map((item, idx) => (
                  <li key={idx}>{renderInlineMarkdown(item, `oli-${segIdx}-${idx}`)}</li>
                ))}
              </ol>
            );
          } else {
            nodes.push(
              <ul
                key={`ul-${segIdx}-${keySuffix}`}
                className="list-disc space-y-1.5 pl-5 text-heading/90"
              >
                {listItems.items.map((item, idx) => (
                  <li key={idx}>{renderInlineMarkdown(item, `uli-${segIdx}-${idx}`)}</li>
                ))}
              </ul>
            );
          }
          listItems = null;
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trimEnd();
          const trimmed = line.trim();

          if (!trimmed) {
            flushList(lineIdx);
            return;
          }

          const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
          if (headingMatch) {
            flushList(lineIdx);
            const level = headingMatch[1].length;
            const cls =
              level === 1
                ? 'text-base font-bold text-heading pt-1'
                : level === 2
                  ? 'text-[15px] font-bold text-heading pt-1'
                  : 'text-sm font-bold text-heading pt-0.5';
            nodes.push(
              <p key={`h-${segIdx}-${lineIdx}`} className={cls}>
                {renderInlineMarkdown(headingMatch[2], `h-${segIdx}-${lineIdx}`)}
              </p>
            );
            return;
          }

          const bulletMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
          if (bulletMatch) {
            if (!listItems || listItems.ordered) {
              flushList(lineIdx);
              listItems = { ordered: false, items: [] };
            }
            listItems.items.push(bulletMatch[1]);
            return;
          }

          const orderedMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
          if (orderedMatch) {
            if (!listItems || !listItems.ordered) {
              flushList(lineIdx);
              listItems = { ordered: true, items: [] };
            }
            listItems.items.push(orderedMatch[1]);
            return;
          }

          flushList(lineIdx);
          nodes.push(
            <p key={`p-${segIdx}-${lineIdx}`}>
              {renderInlineMarkdown(trimmed, `p-${segIdx}-${lineIdx}`)}
            </p>
          );
        });

        flushList(lines.length);
        return <React.Fragment key={`seg-${segIdx}`}>{nodes}</React.Fragment>;
      })}
    </div>
  );
};

export const HelpDeskPage: React.FC = () => {
  const { user: currentUser } = useAuthStore();
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [chatError, setChatError] = useState<{
    type: 'warning' | 'error';
    message: string;
  } | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [inputMessage]);

  const handleClearChat = () => {
    if (isTyping) return;
    setChatError(null);
    setMessages([]);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(id);
      window.setTimeout(() => setCopiedMsgId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputMessage).trim();
    if (!text || isTyping) return;

    setChatError(null);

    const recentHistory: ChatHistoryItem[] = messages
      .filter((m) => !m.isErrorFallback && m.text.trim().length > 0)
      .slice(-12)
      .map((m) => ({
        role: m.sender,
        text: m.text.slice(0, 4000),
      }));

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) {
      setInputMessage('');
    }
    setIsTyping(true);

    try {
      const response = await helpdeskService.sendChatMessage(text, recentHistory);
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: response.answer,
        category: response.category,
        confidence: response.confidence,
        provider: response.provider,
        relatedQuestions: response.relatedQuestions,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const status = err?.response?.status;
      const serverMsg = err?.response?.data?.message;
      const isRateLimit = status === 429;

      const friendlyBannerMsg = isRateLimit
        ? serverMsg || 'AI assistant is temporarily busy (rate limit reached). Please wait a moment and try again.'
        : serverMsg || 'Unable to reach the AI service right now. Please try again shortly.';

      // Remove failed turn and restore prompt so history stays clean and error displays once
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInputMessage(text);
      setChatError({
        type: isRateLimit ? 'warning' : 'error',
        message: friendlyBannerMsg,
      });
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-6.25rem)] w-full max-w-4xl flex-col sm:h-[calc(100dvh-8.25rem)]">
      {/* Minimal Top Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <RiphahLogo variant="icon" size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-heading sm:text-base">
                SmartUni Assistant
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                <span>Online</span>
              </span>
            </div>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            disabled={isTyping}
            onClick={handleClearChat}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading transition-colors hover:bg-bg cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5 text-text" />
            <span>Clear Chat</span>
          </button>
        )}
      </div>

      {/* Scrollable Message Area / Empty State */}
      <div
        ref={chatScrollRef}
        className="flex-1 overflow-y-auto py-6 pr-1 space-y-6"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-2 py-6 text-center">
            <RiphahLogo variant="icon" size="lg" />

            <h2 className="mt-4 text-xl font-bold tracking-tight text-heading sm:text-2xl">
              How can I help you today?
            </h2>
            <p className="mt-1.5 max-w-md text-xs text-text sm:text-sm">
              Ask about coursework, coding, FYP proposals, milestones, CGPA tracking, or portal navigation.
            </p>

            <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip.title}
                  type="button"
                  disabled={isTyping}
                  onClick={() => handleSendMessage(chip.title)}
                  className="group flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:border-main/50 hover:bg-bg/50 cursor-pointer"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-main/10 text-main">
                    <Lightbulb className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-heading group-hover:text-main sm:text-sm">
                      {chip.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text line-clamp-1">
                      {chip.hint}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {messages.map((msg) =>
              msg.sender === 'user' ? (
                <div key={msg.id} className="flex items-end justify-end gap-2.5">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-main px-4 py-2.5 text-xs leading-relaxed text-white shadow-xs sm:max-w-[75%] sm:text-sm">
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                  <UserAvatar
                    src={currentUser?.avatarUrl}
                    firstName={currentUser?.firstName}
                    lastName={currentUser?.lastName}
                    fallbackInitials="ME"
                    size="xs"
                  />
                </div>
              ) : (
                <div key={msg.id} className="group flex items-start gap-3">
                  <div
                    aria-hidden="true"
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-main/25 bg-main/10 text-[10px] font-bold tracking-tight text-main"
                  >
                    SU
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 rounded-2xl bg-card/60 px-3.5 py-2.5 sm:px-4">
                    <MarkdownContent content={msg.text} />

                    {msg.relatedQuestions && msg.relatedQuestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.relatedQuestions.map((rq) => (
                          <button
                            key={rq}
                            type="button"
                            onClick={() => handleSendMessage(rq)}
                            className="rounded-full border border-border bg-bg px-2.5 py-1 text-[11px] font-medium text-main transition-colors hover:border-main/50 cursor-pointer"
                          >
                            {rq}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-0.5 text-[11px] text-text">
                      <div className="flex items-center gap-2">
                        <span>{msg.timestamp}</span>
                        {msg.provider === 'mock' && msg.category && (
                          <span className="rounded bg-bg px-1.5 py-0.5 text-[10px] font-semibold uppercase text-text">
                            {msg.category}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyMessage(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-text opacity-100 transition-opacity hover:bg-bg hover:text-heading sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                        aria-label="Copy message"
                      >
                        {copiedMsgId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-success" />
                            <span className="text-success">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )
            )}

            {isTyping && (
              <div className="flex items-start gap-3">
                <div
                  aria-hidden="true"
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-main/25 bg-main/10 text-[10px] font-bold tracking-tight text-main"
                >
                  SU
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-2xl bg-card/70 px-4 py-3">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-main" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-main [animation-delay:0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-main [animation-delay:0.3s]" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sticky Bottom Composer */}
      <div className="shrink-0 space-y-2.5 pt-2">
        {chatError && (
          <FeedbackBanner
            type={chatError.type}
            message={chatError.message}
            onDismiss={() => setChatError(null)}
          />
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-end gap-2 rounded-2xl border border-border bg-card px-3.5 py-2.5 shadow-xs transition-colors focus-within:border-main"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            placeholder="Message SmartUni Assistant..."
            className="max-h-36 flex-1 resize-none border-0 bg-transparent py-1 text-sm text-heading placeholder:text-text/70 shadow-none focus:border-0 focus:shadow-none focus:outline-none focus:ring-0"
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || isTyping}
            aria-label="Send message"
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-main text-white transition-colors hover:bg-main-hover cursor-pointer',
              DISABLED_SEND_CLASSES
            )}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>

        <p className="text-center text-[11px] text-text">
          SmartUni Assistant can make mistakes. Verify portal records on their respective pages.
        </p>
      </div>
    </div>
  );
};
