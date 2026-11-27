import React, { useState } from 'react';
import { Text } from 'react-native';
import { BigButton } from '../components/ui';
import { colors, sz } from '../theme';
import { showRewarded, useAdsState } from './ads';

/**
 * Bouton facultatif « regarder une pub pour doubler l'XP ».
 * N'apparaît que si une pub récompensée est prête (jamais sur le web).
 */
export function RewardButton({ xp, onReward }: { xp: number; onReward: (bonusXp: number) => void }) {
  const { rewardedReady } = useAdsState();
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');

  if (state === 'done') {
    return <Text style={{ color: colors.good, textAlign: 'center', fontWeight: '800', fontSize: sz(16), marginVertical: sz(8) }}>+{xp} XP bonus gagnés ✓</Text>;
  }
  if (!rewardedReady || xp <= 0) return null;

  return (
    <BigButton
      label={state === 'busy' ? '…' : `🎬  Regarder une pub : +${xp} XP`}
      color={colors.accents[0]}
      textColor={colors.bg}
      disabled={state === 'busy'}
      onPress={async () => {
        setState('busy');
        const earned = await showRewarded();
        if (earned) {
          onReward(xp);
          setState('done');
        } else {
          setState('idle');
        }
      }}
    />
  );
}
