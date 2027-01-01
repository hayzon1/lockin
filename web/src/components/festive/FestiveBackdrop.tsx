import { useState } from 'react';
import FestiveSky from './FestiveSky';
import FestiveLights from './FestiveLights';
import FestiveFireworks from './FestiveFireworks';
import { newYearSeason } from './season';

// The New Year decorations without the personal greeting, for pages before sign in.
// The parent needs `isolate` and its own background so the sky sits just behind the content.
export default function FestiveBackdrop() {
  const [year] = useState(() => newYearSeason());
  if (!year) return null;
  return (
    <>
      <FestiveSky />
      <FestiveLights />
      <FestiveFireworks />
    </>
  );
}
