'use client';

/* eslint-disable @next/next/no-img-element */

import { useCallback, useState } from 'react';
import type { Reward } from '@/lib/gamification';
import { RewardArt } from './reward-art';

/** Foto do prêmio; sem foto, ou se o arquivo não abrir mais, mostra a arte gerada. */
export function RewardPhoto({
  reward,
  src,
  onBroken,
}: {
  reward: Pick<Reward, 'slug' | 'title' | 'costPoints'>;
  src?: string;
  onBroken?: (src: string) => void;
}) {
  const [broken, setBroken] = useState<string | null>(null);

  const fail = useCallback(
    (url: string) => {
      setBroken(url);
      onBroken?.(url);
    },
    [onBroken],
  );
  // a imagem pode falhar antes da hidratação, quando o onError ainda não existe
  const check = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth === 0 && src) fail(src);
    },
    [fail, src],
  );

  if (!src || broken === src) {
    return <RewardArt slug={reward.slug} cost={reward.costPoints} className="h-full w-full" />;
  }
  return <img ref={check} src={src} alt={reward.title} onError={() => fail(src)} className="h-full w-full object-cover" />;
}
