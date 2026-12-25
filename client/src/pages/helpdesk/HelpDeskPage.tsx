import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { helpdeskService } from '../../services/helpdeskService.js';
import { cn } from '../../utils/cn.js';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  category?: string;
  confidence?: number;
  relatedQuestions?: string[];
  timestamp: string;
}

const QUICK_PROMPTS = [
  'How do I pay my fee challan?',
  'How do I submit an FYP proposal?',
  'How can I enroll in courses?',
  'Where can I track my CGPA?',
];

export const HelpDeskPage: React.FC = () => {
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: 'Hello! I am your SmartUni AI Assistant. Ask me questions about courses, FYP proposals, academic deadlines, CGPA tracking, or general university procedures.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    try {
      const response = await helpdeskService.sendChatMessage(text);
      window.setTimeout(() => {
        const aiMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: response.answer,
          category: response.category,
          confidence: response.confidence,
          relatedQuestions: response.relatedQuestions,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, aiMsg]);
        setIsTyping(false);
      }, 300);
    } catch {
      window.setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-error-${Date.now()}`,
            sender: 'assistant',
            text: 'I encountered an issue connecting to the knowledge base. Please try again shortly.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
        setIsTyping(false);
      }, 300);
    }
  };

  return (
    <div className="max-w-4xl mx-auto w-full space-y-5 pb-8">
      {/* Clean Page Heading */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-heading">AI University Chatbot</h1>
        <p className="mt-1 text-sm text-text">
          Get instant answers on academic workflows, FYP milestones, courses, and portal policies.
        </p>
      </div>

      {/* Centered Chatbot Workspace Card */}
      <div className="bg-card border-2 border-border rounded-xl shadow-xs flex flex-col h-[640px] overflow-hidden">
        {/* Card Header */}
        <div className="flex items-center justify-between border-b border-border bg-bg/40 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-main text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-heading">
                <span>SmartUni AI Assistant</span>
                <span className="h-2 w-2 rounded-full bg-success" />
              </h2>
              <p className="text-[11px] text-text">Institutional Knowledge Base</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-main/20 bg-main/10 px-2.5 py-1 text-[11px] font-semibold text-main">
            <Bot className="h-3.5 w-3.5" />
            <span>Online</span>
          </span>
        </div>

        {/* Quick Prompts Bar */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-border bg-card px-4 py-2.5">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-text">
            Suggestions:
          </span>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSendMessage(prompt)}
              className="shrink-0 rounded-full border border-border bg-bg/60 px-3 py-1 text-[11px] font-medium text-heading transition-colors hover:border-main/40 hover:bg-main/10 hover:text-main cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Messages Log */}
        <div ref={chatScrollRef} className="flex-1 space-y-4 overflow-y-auto bg-bg-whole/60 p-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex gap-3',
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              {msg.sender === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-main text-xs font-bold text-white shadow-xs">
                  AI
                </div>
              )}

              <div
                className={cn(
                  'max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed space-y-2',
                  msg.sender === 'user'
                    ? 'rounded-br-none bg-main text-white shadow-xs'
                    : 'rounded-bl-none border border-border bg-card text-heading shadow-xs'
                )}
              >
                <p className="whitespace-pre-line">{msg.text}</p>

                {msg.sender === 'assistant' && msg.category && (
                  <div className="flex items-center gap-2 border-t border-border pt-1.5 text-[10px] text-text">
                    <span className="font-semibold uppercase text-heading">{msg.category}</span>
                    {msg.confidence && <span>&bull; {msg.confidence}% match confidence</span>}
                  </div>
                )}

                {msg.relatedQuestions && msg.relatedQuestions.length > 0 && (
                  <div className="space-y-1 border-t border-border pt-2">
                    <span className="block text-[10px] font-bold uppercase text-text">
                      Related Topics
                    </span>
                    <div className="flex flex-col gap-1">
                      {msg.relatedQuestions.map((rq) => (
                        <button
                          key={rq}
                          type="button"
                          onClick={() => handleSendMessage(rq)}
                          className="text-left text-[11px] font-medium text-main hover:underline cursor-pointer"
                        >
                          &bull; {rq}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <span
                  className={cn(
                    'block text-right text-[10px]',
                    msg.sender === 'user' ? 'text-white/80' : 'text-text'
                  )}
                >
                  {msg.timestamp}
                </span>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center justify-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-main text-xs font-bold text-white shadow-xs">
                AI
              </div>
              <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-none border border-border bg-card px-4 py-2.5 shadow-xs">
                <span className="h-2 w-2 animate-bounce rounded-full bg-main" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-main [animation-delay:0.2s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-main [animation-delay:0.4s]" />
                <span className="ml-1 text-[11px] font-medium text-text">
                  AI Assistant is thinking...
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Chat Input Bar */}
        <div className="border-t border-border bg-card p-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2.5"
          >
            <input
              type="text"
              placeholder="Ask about FYP proposals, courses, deadlines, or CGPA tracking..."
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={isTyping}
              className="h-10 flex-1 rounded-xl border border-border bg-bg/40 px-3.5 text-xs sm:text-sm text-heading"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isTyping}
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-main px-4 text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
