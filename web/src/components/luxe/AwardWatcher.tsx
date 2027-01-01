import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Award from './Award';
import type { RunAward } from '../../types';

// Plays the award show once for each trophy earned, on any device, whichever page is open.
// If the morning or night screen (or another show) is up, it waits until that closes.

const dayAfter = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function AwardWatcher() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [show, setShow] = useState<RunAward | null>(null);
  const { data: runs } = useQuery({ queryKey: ['awards'], queryFn: api.getAwards, enabled: !!user });

  // The newest earned trophy not seen yet.
  const next = runs?.find((r) => r.earned && !r.seen && r.tier) ?? null;

  useEffect(() => {
    if (!next || show) return;
    const tryShow = () => {
      if (document.querySelector('.lk-ritual, .lk-award, [role=dialog]')) return false;
      setShow(next);
      api
        .markAwardSeen(next.periodId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['awards'] }))
        .catch(() => {});
      return true;
    };
    if (tryShow()) return;
    const t = window.setInterval(() => tryShow() && window.clearInterval(t), 1500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next?.periodId, show]);

  if (!show || !show.tier) return null;
  return (
    <Award
      name={user?.fullName?.trim().split(/\s+/)[0] ?? ''}
      days={show.tier}
      todayIso={dayAfter(show.endDate)}
      runName={show.periodName}
      score={show.score}
      onClose={() => setShow(null)}
    />
  );
}
