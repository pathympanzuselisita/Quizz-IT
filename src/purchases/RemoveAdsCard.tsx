import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { BigButton } from '../components/ui';
import { colors, scaledStyles } from '../theme';
import { buyRemoveAds, restoreRemoveAds, usePurchases } from './purchases';

/**
 * Carte « Supprimer les pubs » : achat unique au prix fixé dans Google Play / App Store,
 * plus le lien « Restaurer mes achats » demandé par Apple.
 * - variant="full" : dans le profil (toujours visible sur téléphone, même après l'achat)
 * - variant="compact" : sur l'accueil, seulement tant que les pubs sont actives
 * Rien ne s'affiche sur le web ni si la boutique ne connaît pas encore le produit.
 */
export function RemoveAdsCard({ variant = 'full' }: { variant?: 'full' | 'compact' }) {
  const { available, price, adsRemoved, pending } = usePurchases();
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  if (variant === 'compact' && (adsRemoved || !available)) return null;
  if (variant === 'full' && !available && !adsRemoved) return null;

  const buy = async () => {
    setBusy('buy');
    setMsg(null);
    const r = await buyRemoveAds();
    setBusy(null);
    if (r === 'purchased') setMsg({ text: 'Merci ! Les pubs sont supprimées.', ok: true });
    else if (r === 'pending') setMsg({ text: 'Paiement en attente : les pubs disparaîtront dès sa validation.', ok: true });
    else if (r === 'unavailable') setMsg({ text: 'Boutique indisponible pour le moment.', ok: false });
    else if (typeof r === 'object') setMsg({ text: r.error, ok: false });
  };

  const restore = async () => {
    setBusy('restore');
    setMsg(null);
    const ok = await restoreRemoveAds();
    setBusy(null);
    setMsg(ok ? { text: 'Achat restauré : plus de pubs ✓', ok: true } : { text: 'Aucun achat à restaurer sur ce compte.', ok: false });
  };

  if (variant === 'compact') {
    return (
      <BigButton
        label={busy === 'buy' ? '…' : `🚫  Supprimer les pubs · ${price}`}
        color={colors.bgSoft}
        textColor={colors.text}
        disabled={!!busy || pending}
        onPress={buy}
      />
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{adsRemoved ? '✓ Pubs supprimées' : '🚫 Supprimer les pubs'}</Text>
      <Text style={styles.text}>
        {adsRemoved
          ? 'Merci pour ton soutien ! Plus aucune pub entre les parties, et le bonus d’XP est offert sans vidéo.'
          : 'Un achat unique, valable à vie sur ce compte Google Play ou Apple : plus de pubs entre les parties, et le bonus d’XP offert sans vidéo.'}
      </Text>
      {!adsRemoved ? (
        <BigButton
          label={busy === 'buy' ? '…' : pending ? 'Paiement en attente…' : `Supprimer les pubs · ${price}`}
          disabled={!!busy || pending}
          onPress={buy}
        />
      ) : null}
      {busy === 'restore' ? (
        <ActivityIndicator color={colors.primary} style={styles.spinner} />
      ) : (
        <Text style={styles.link} onPress={restore}>Restaurer mes achats</Text>
      )}
      {msg ? <Text style={[styles.msg, { color: msg.ok ? colors.good : colors.bad }]}>{msg.text}</Text> : null}
    </View>
  );
}

const styles = scaledStyles({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginTop: 16 },
  title: { color: colors.text, fontSize: 20, fontWeight: '900', marginBottom: 6 },
  text: { color: colors.textDim, fontSize: 14, lineHeight: 20, marginBottom: 8 },
  link: { color: colors.primary, textAlign: 'center', fontWeight: '700', padding: 8, marginTop: 4 },
  spinner: { marginTop: 10 },
  msg: { textAlign: 'center', fontWeight: '700', marginTop: 6 },
});
