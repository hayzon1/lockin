import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Download, Loader2, RefreshCw, Share2 } from 'lucide-react';
import * as api from '../../services/api';
import { renderStoryCard } from './storyCard';

function errorText(err: unknown): string {
  const e = err as { response?: { data?: { message?: string } }; message?: string };
  return e?.response?.data?.message || 'Could not make the story. Please try again.';
}

export default function DayStory({ date, autoStart = false }: { date: string; autoStart?: boolean }) {
  const queryClient = useQueryClient();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const { data: story, isLoading } = useQuery({
    queryKey: ['dayStory', date],
    queryFn: () => api.getDailyStory(date),
  });

  const create = useMutation({
    mutationFn: () => api.createDailyStory(date),
    onSuccess: (s) => queryClient.setQueryData(['dayStory', date], s),
  });

  // Used by the evening nudge: start writing as soon as the panel opens.
  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !isLoading && !story && !started.current) {
      started.current = true;
      create.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, isLoading, story]);

  // Draw the card whenever the story changes.
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    setImageUrl(null);
    setBlob(null);
    if (!story) return;
    renderStoryCard(story)
      .then((b) => {
        if (cancelled) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setImageUrl(url);
      })
      .catch(() => setNote('Could not draw the card on this device.'));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [story]);

  const fileName = `lockin-${date}.png`;

  const download = () => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const share = async () => {
    if (!blob) return;
    setNote(null);
    const file = new File([blob], fileName, { type: 'image/png' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'My day on LOCKIN' });
      } else {
        download();
        setNote('Saved to your device. Share it from your gallery.');
      }
    } catch (err) {
      // The person closing the share sheet is not an error.
      if ((err as Error)?.name !== 'AbortError') {
        download();
        setNote('Saved to your device. Share it from your gallery.');
      }
    }
  };

  return (
    <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
      <div className="flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Story of the day</h3>
      </div>

      {isLoading ? (
        <p className="py-4 text-center text-xs text-zinc-500">Loading...</p>
      ) : !story ? (
        <div className="space-y-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Turn this day's habits and tasks into a short story you can share.
          </p>
          <button
            onClick={() => create.mutate()}
            disabled={create.isPending}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 text-sm font-semibold py-2.5 transition-colors"
          >
            {create.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            {create.isPending ? 'Writing your story...' : 'Tell my day'}
          </button>
          {create.isError && <p className="text-xs text-rose-500">{errorText(create.error)}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`Story card for ${date}`}
              className="w-full max-w-[260px] mx-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-lg"
            />
          ) : (
            <div className="w-full max-w-[260px] mx-auto aspect-[9/16] rounded-2xl bg-zinc-100 dark:bg-zinc-950/60 animate-pulse" />
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={share}
              disabled={!blob}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 text-sm font-semibold py-2.5 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              Share
            </button>
            <button
              onClick={download}
              disabled={!blob}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-sm font-medium py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 disabled:opacity-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              Save
            </button>
          </div>
          <button
            onClick={() => create.mutate()}
            disabled={create.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 py-1"
          >
            {create.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {create.isPending ? 'Writing...' : 'Write it again'}
          </button>
          {create.isError && <p className="text-xs text-rose-500">{errorText(create.error)}</p>}
          {note && <p className="text-xs text-zinc-500">{note}</p>}
        </div>
      )}
    </div>
  );
}
