import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import RankUp from './RankUp';

// Plays the rank-up show once for each new rank, on any device. Waits for any other show to close.
export default function RankWatcher() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [show, setShow] = useState<{ rank: number; xp: number } | null>(null);
  const { data } = useQuery({ queryKey: ['rank'], queryFn: api.getRank, enabled: !!user, meta: { silent: true } });

  const pending = data && data.rank > data.seenRank && data.rank > 0 ? data.rank : null;

  useEffect(() => {
    if (pending === null || !data || show) return;
    const tryShow = () => {
      if (document.querySelector('.lk-ritual, .lk-award, [role=dialog]')) return false;
      setShow({ rank: data.rank, xp: data.xp });
      api
        .markRankSeen(data.rank)
        .then(() => queryClient.invalidateQueries({ queryKey: ['rank'] }))
        .catch(() => {});
      return true;
    };
    if (tryShow()) return;
    const t = window.setInterval(() => tryShow() && window.clearInterval(t), 1500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, show]);

  if (!show) return null;
  return <RankUp name={user?.fullName?.trim().split(/\s+/)[0] ?? ''} rank={show.rank} xp={show.xp} onClose={() => setShow(null)} />;
}
