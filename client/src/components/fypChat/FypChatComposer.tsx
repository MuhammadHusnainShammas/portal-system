import React, { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, Lock, Paperclip, Send, Smile, X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

interface FypChatComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (payload: { body: string; files: File[] }) => Promise<void>;
  isReadOnly: boolean;
  isSending: boolean;
}

const MAX_FILES = 3;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT_REGEX = /\.(pdf|docx|pptx|txt|png|jpe?g|zip)$/i;
const QUICK_EMOJIS = ['👍', '✅', '👏', '🙌', '🚀', '📌', '📝', '💡', '📊', '🙏', '👋', '😊'];

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const FypChatComposer: React.FC<FypChatComposerProps> = ({
  draft,
  onDraftChange,
  onSend,
  isReadOnly,
  isSending,
}) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const emojiBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [draft]);

  useEffect(() => {
    if (!emojiOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (emojiBoxRef.current && !emojiBoxRef.current.contains(e.target as Node)) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [emojiOpen]);

  if (isReadOnly) {
    return (
      <div className="border-t border-border bg-card px-4 py-3 sm:px-5">
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-bg px-4 py-2.5 text-xs font-medium text-text">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          <span>This project is completed. The group conversation is read-only.</span>
        </div>
      </div>
    );
  }

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files || []);
    e.target.value = '';
    if (incoming.length === 0) return;

    const combined = [...selectedFiles];
    for (const file of incoming) {
      if (combined.length >= MAX_FILES) {
        setFileError(`You can attach up to ${MAX_FILES} files per message.`);
        break;
      }
      if (!ALLOWED_EXT_REGEX.test(file.name)) {
        setFileError(
          `Unsupported file "${file.name}". Allowed: PDF, DOCX, PPTX, TXT, PNG, JPG, ZIP.`
        );
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" exceeds the 10 MB per-file limit.`);
        continue;
      }
      setFileError(null);
      combined.push(file);
    }

    setSelectedFiles(combined);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFileError(null);
  };

  const canSend = !isSending && (draft.trim().length > 0 || selectedFiles.length > 0);

  const handleSubmit = async () => {
    if (!canSend) return;
    setEmojiOpen(false);
    setFileError(null);
    const body = draft;
    const files = selectedFiles;
    await onSend({ body, files });
    setSelectedFiles([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div className="border-t border-border bg-card px-4 py-3 sm:px-5">
      {fileError && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <span>{fileError}</span>
          <button
            type="button"
            onClick={() => setFileError(null)}
            className="shrink-0 text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {selectedFiles.length > 0 && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {selectedFiles.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center gap-2 rounded-xl border border-border bg-bg px-2.5 py-1.5 text-xs text-heading"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-main" />
              <span className="max-w-[160px] truncate font-medium">{file.name}</span>
              <span className="text-[10px] text-text">{formatBytes(file.size)}</span>
              <button
                type="button"
                onClick={() => removeFile(idx)}
                aria-label={`Remove ${file.name}`}
                className="rounded p-0.5 text-text hover:text-danger cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative flex items-end gap-2 rounded-2xl border border-border bg-bg-whole px-2.5 py-2 focus-within:border-main">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.pptx,.txt,.png,.jpg,.jpeg,.zip"
          onChange={handleFilePick}
          className="hidden"
        />

        <button
          type="button"
          disabled={isSending || selectedFiles.length >= MAX_FILES}
          onClick={() => fileInputRef.current?.click()}
          title="Attach files (PDF, DOCX, PPTX, TXT, PNG, JPG, ZIP — max 10 MB, up to 3)"
          aria-label="Attach files"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-text transition-colors hover:bg-bg hover:text-heading disabled:opacity-50 cursor-pointer"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="max-h-32 min-h-[36px] flex-1 resize-none border-0 bg-transparent py-1.5 text-sm text-heading placeholder:text-text focus:border-0 focus:outline-none"
        />

        <div ref={emojiBoxRef} className="relative flex shrink-0 items-center gap-1.5">
          {emojiOpen && (
            <div className="absolute right-0 bottom-12 z-30 grid w-56 grid-cols-6 gap-1 rounded-xl border border-border bg-card p-2 shadow-lg">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onDraftChange(`${draft}${emoji}`);
                    setEmojiOpen(false);
                    textareaRef.current?.focus();
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-bg cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setEmojiOpen((prev) => !prev)}
            title="Insert emoji"
            aria-label="Insert emoji"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-text transition-colors hover:bg-bg hover:text-heading cursor-pointer"
          >
            <Smile className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={!canSend}
            onClick={() => void handleSubmit()}
            aria-label="Send message"
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-xl bg-main text-white transition-colors hover:bg-main-hover cursor-pointer',
              'disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-neutral-800 dark:disabled:text-neutral-500'
            )}
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
