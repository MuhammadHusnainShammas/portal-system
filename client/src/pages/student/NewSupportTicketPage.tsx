import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ImagePlus,
  Send,
  Trash2,
} from 'lucide-react';
import { ticketService } from '../../services/ticketService.js';
import {
  SUPPORT_TICKET_CATEGORIES,
  SupportTicketCategory,
} from '../../types/ticket.js';
import { cn } from '../../utils/cn.js';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];

export const NewSupportTicketPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const queryCategory = searchParams.get('category') || '';
  const initialCategory: SupportTicketCategory = (
    SUPPORT_TICKET_CATEGORIES as readonly string[]
  ).includes(queryCategory)
    ? (queryCategory as SupportTicketCategory)
    : 'General';

  const [title, setTitle] = useState(
    initialCategory === 'Profile Update' ? 'Request to Update Locked Profile Information' : ''
  );
  const [category, setCategory] = useState<SupportTicketCategory>(initialCategory);
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const paramCat = searchParams.get('category') || '';
    if ((SUPPORT_TICKET_CATEGORIES as readonly string[]).includes(paramCat)) {
      setCategory(paramCat as SupportTicketCategory);
    }
  }, [searchParams]);

  const createMutation = useMutation({
    mutationFn: () =>
      ticketService.createTicket({
        title: title.trim(),
        category,
        body: body.trim(),
        image,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mySupportTickets'] });
      navigate('/student/support');
    },
    onError: (err: any) => {
      setErrorMsg(
        err?.response?.data?.message || err?.message || 'Failed to submit support ticket.'
      );
    },
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMsg('Attachment must be a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg('Attached image must be 2 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Failed to read the selected image.');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < 3) {
      setErrorMsg('Ticket title must be at least 3 characters.');
      return;
    }
    if (body.trim().length < 5) {
      setErrorMsg('Description / Message must be at least 5 characters.');
      return;
    }

    createMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      <Link
        to="/student/support"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-text transition-colors hover:text-heading"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Support</span>
      </Link>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-2 border-border bg-card p-6 shadow-xs space-y-5"
      >
        <div className="border-b border-border pb-4">
          <h1 className="text-xl font-bold text-heading">Open New Support Ticket</h1>
          <p className="mt-1 text-xs text-text">
            Describe your request clearly. Use &ldquo;Profile Update&rdquo; when asking an
            administrator to change your locked Name, Roll Number, Department, or Program.
          </p>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-heading">Title *</label>
            <span className="text-[11px] text-text">{title.length} / 160</span>
          </div>
          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Brief summary of your request or issue..."
            className="h-10 w-full rounded-lg border border-border px-3 text-sm text-heading"
          />
        </div>

        {/* Category / Flair */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-heading">Category / Flair *</label>
          <div className="flex flex-wrap gap-2">
            {SUPPORT_TICKET_CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  category === item
                    ? 'border-main bg-main text-white shadow-xs'
                    : 'border-border bg-bg text-text hover:border-main/40 hover:text-heading'
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {/* Description / Message */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-heading">Description / Message *</label>
            <span className="text-[11px] text-text">{body.length} / 5000</span>
          </div>
          <textarea
            rows={5}
            maxLength={5000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              category === 'Profile Update'
                ? 'Specify the exact fields you need updated (e.g., correct spelling of Name, Roll Number, Department, or Degree Program) and reason...'
                : 'Explain the issue or question in detail...'
            }
            className="w-full rounded-lg border border-border p-3 text-sm text-heading"
          />
        </div>

        {/* Optional Image Attachment */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-heading">
            Attach Issue Image <span className="font-normal text-text">(optional, max 2 MB)</span>
          </label>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleImageChange}
            className="hidden"
          />

          {image ? (
            <div className="rounded-xl border border-border bg-bg/40 p-3 space-y-2">
              <img
                src={image}
                alt="Ticket issue preview"
                className="max-h-56 w-full rounded-lg object-contain bg-card"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-main" />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImage('')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/30 bg-card px-3 text-xs font-semibold text-danger hover:bg-danger/10 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-bg/40 px-4 py-6 text-xs font-semibold text-text transition-colors hover:border-main/50 hover:text-heading cursor-pointer"
            >
              <ImagePlus className="h-4 w-4 text-main" />
              <span>Click to attach a screenshot or supporting document image</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => navigate('/student/support')}
            className="h-10 rounded-lg border border-border bg-card px-4 text-xs font-semibold text-heading hover:bg-bg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-main px-5 text-xs font-semibold text-white transition-colors hover:bg-main-hover cursor-pointer disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-gray-200 disabled:text-gray-400 disabled:border-gray-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{createMutation.isPending ? 'Submitting...' : 'Submit Ticket'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
