import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { APP_SIZE, colors, scaledStyles } from '../theme';
import { rankFromRp } from '../ranked';
import { Avatar } from './Avatar';
import { BigButton } from './ui';
import { FadeIn } from './anim';
import {
  blockUser,
  getPublicProfile,
  PublicProfile,
  REPORT_REASONS,
  reportUser,
  sendFriendRequest,
  unblockUser,
} from '../online/social';

/**
 * Fiche d'un joueur : photo, pseudo, rang, bio, et actions Ajouter en ami / Bloquer / Signaler.
 * S'ouvre en touchant un joueur (classement, salon, chat, liste d'amis).
 */
export function PlayerSheet({
  uid,
  myUid,
  myName,
  isFriend,
  blocked,
  context,
  onClose,
}: {
  uid: string | null;
  myUid?: string;
  myName: string;
  isFriend?: boolean;
  blocked?: boolean;
  /** Texte signalé (ex. le message du chat), joint au signalement. */
  context?: string;
  onClose: () => void;
}) {
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  const [step, setStep] = useState<'main' | 'report'>('main');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setP(undefined);
    setStep('main');
    setMsg(null);
    if (uid) getPublicProfile(uid).then(setP).catch(() => setP(null));
  }, [uid]);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ text: ok, ok: true });
    } catch (e: any) {
      setMsg({ text: e?.message ?? 'Erreur', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const me = uid === myUid;
  const rank = p ? rankFromRp(p.rp) : null;

  return (
    <Modal visible={!!uid} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { width: '100%', maxWidth: Math.min(APP_SIZE.width - 40, 480), alignSelf: 'center' }]} onPress={() => {}}>
          <FadeIn from="scale">
            {p === undefined ? (
              <ActivityIndicator color={colors.primary} size="large" style={{ margin: 40 }} />
            ) : p === null ? (
              <Text style={styles.dim}>Ce joueur n’existe plus.</Text>
            ) : step === 'report' ? (
              <ScrollView>
                <Text style={styles.title}>Signaler {p.name}</Text>
                <Text style={styles.dim}>Pourquoi ? Le signalement est envoyé à l’équipe de modération.</Text>
                {REPORT_REASONS.map((r) => (
                  <BigButton
                    key={r}
                    label={r}
                    color={colors.bgSoft}
                    textColor={colors.text}
                    disabled={busy}
                    onPress={() =>
                      run(async () => {
                        await reportUser(p.uid, r, context);
                        setStep('main');
                      }, 'Merci, ton signalement a été envoyé.')
                    }
                  />
                ))}
                <Text style={styles.link} onPress={() => setStep('main')}>Annuler</Text>
              </ScrollView>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Avatar uid={p.uid} name={p.name} size={92} online={p.online} />
                <Text style={styles.name}>{p.name}</Text>
                {rank ? <Text style={[styles.rank, { color: rank.tier.color }]}>{rank.tier.emoji} {rank.label} · {p.rp} PC</Text> : null}
                {p.bio ? <Text style={styles.bio}>« {p.bio} »</Text> : <Text style={styles.dim}>Pas encore de bio.</Text>}
                <Text style={styles.dim}>{p.wins} victoires · {p.losses} défaites en classé</Text>

                {!me ? (
                  <View style={{ alignSelf: 'stretch', marginTop: 14 }}>
                    {!isFriend && !blocked ? (
                      <BigButton
                        label="➕  Ajouter en ami"
                        disabled={busy}
                        onPress={() => run(() => sendFriendRequest(myName, p.name), 'Demande d’ami envoyée ✓')}
                      />
                    ) : null}
                    {isFriend ? <Text style={[styles.dim, { textAlign: 'center' }]}>✓ Vous êtes amis</Text> : null}
                    <View style={styles.row}>
                      <Text
                        style={[styles.action, { color: colors.bad }]}
                        onPress={() =>
                          run(
                            () => (blocked ? unblockUser(p.uid) : blockUser(p.uid)),
                            blocked ? 'Joueur débloqué.' : 'Joueur bloqué : tu ne verras plus ses messages.',
                          )
                        }
                      >
                        {blocked ? 'Débloquer' : '🚫 Bloquer'}
                      </Text>
                      <Text style={[styles.action, { color: colors.bad }]} onPress={() => setStep('report')}>
                        ⚑ Signaler
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            )}
            {msg ? <Text style={[styles.msg, { color: msg.ok ? colors.good : colors.bad }]}>{msg.text}</Text> : null}
            <BigButton label="Fermer" onPress={onClose} color={colors.card} textColor={colors.text} style={{ marginTop: 12 }} />
          </FadeIn>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = scaledStyles({
  backdrop: { flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: colors.bgSoft, borderRadius: 22, padding: 20, maxHeight: '90%' },
  title: { color: colors.text, fontSize: 22, fontWeight: '900', marginBottom: 6 },
  name: { color: colors.text, fontSize: 24, fontWeight: '900', marginTop: 10 },
  rank: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  bio: { color: colors.text, fontSize: 16, fontStyle: 'italic', textAlign: 'center', marginVertical: 10 },
  dim: { color: colors.textDim, fontSize: 14, marginVertical: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 },
  action: { fontWeight: '800', fontSize: 15, padding: 8 },
  link: { color: colors.primary, textAlign: 'center', fontWeight: '700', padding: 10 },
  msg: { textAlign: 'center', fontWeight: '700', marginTop: 10 },
});
