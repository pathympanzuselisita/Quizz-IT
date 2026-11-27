import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { colors, scaledStyles } from '../theme';
import { rankFromRp } from '../ranked';
import { BigButton } from '../components/ui';
import { Avatar } from '../components/Avatar';
import { PlayerSheet } from '../components/PlayerSheet';
import { FadeIn, stagger } from '../components/anim';
import { useSocial } from '../online/SocialContext';
import { acceptFriend, declineFriend, removeFriend, sendFriendRequest } from '../online/social';

/** Amis : ajouter par pseudo, accepter les demandes, voir qui est en ligne. */
export function FriendsScreen({ onBack, onCreatePrivate }: { onBack: () => void; onCreatePrivate: () => void }) {
  const social = useSocial();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);

  if (!social.enabled) {
    return (
      <View style={[styles.container, { flex: 1, justifyContent: 'center' }]}>
        <Text style={styles.h1}>Amis</Text>
        <Text style={styles.dim}>Connexion internet et compte requis pour ajouter des amis.</Text>
        <BigButton label="Retour" onPress={onBack} style={{ marginTop: 20 }} />
      </View>
    );
  }

  const add = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await sendFriendRequest(social.myName, name);
      setMsg({ text: `Demande envoyée à ${name.trim()} ✓`, ok: true });
      setName('');
    } catch (e: any) {
      setMsg({ text: e?.message ?? 'Erreur', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const online = social.friends.filter((f) => f.online).length;

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.back} onPress={onBack}>‹ Retour</Text>
      <Text style={styles.h1}>Amis</Text>

      <Text style={styles.label}>Ajouter un ami</Text>
      <View style={styles.addRow}>
        <TextInput
          value={name}
          onChangeText={(t) => setName(t.replace(/\s/g, ''))}
          placeholder="Pseudo de ton ami"
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
          maxLength={16}
          onSubmitEditing={add}
        />
        <Pressable style={[styles.addBtn, (busy || name.length < 3) && { backgroundColor: colors.card }]} disabled={busy || name.length < 3} onPress={add}>
          <Text style={styles.addBtnText}>Ajouter</Text>
        </Pressable>
      </View>
      {msg ? <Text style={[styles.msg, { color: msg.ok ? colors.good : colors.bad }]}>{msg.text}</Text> : null}

      {social.requests.length ? (
        <>
          <Text style={styles.label}>Demandes reçues ({social.requests.length})</Text>
          {social.requests.map((r, i) => (
            <FadeIn key={r.from} delay={stagger(i)}>
              <View style={styles.row}>
                <Pressable onPress={() => setSheet(r.from)}><Avatar uid={r.from} name={r.name} size={44} /></Pressable>
                <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
                <Pressable style={[styles.smallBtn, { backgroundColor: colors.good }]} onPress={() => acceptFriend(r.from)}>
                  <Text style={styles.smallBtnText}>Accepter</Text>
                </Pressable>
                <Pressable style={[styles.smallBtn, { backgroundColor: colors.card }]} onPress={() => declineFriend(r.from)}>
                  <Text style={[styles.smallBtnText, { color: colors.text }]}>✕</Text>
                </Pressable>
              </View>
            </FadeIn>
          ))}
        </>
      ) : null}

      <Text style={styles.label}>
        Mes amis ({social.friends.length}){online ? ` · ${online} en ligne` : ''}
      </Text>
      {social.friends.length === 0 ? (
        <Text style={styles.dim}>Ajoute tes amis avec leur pseudo pour les inviter dans tes parties privées.</Text>
      ) : (
        social.friends.map((f, i) => {
          const rank = rankFromRp(f.rp);
          return (
            <FadeIn key={f.uid} delay={stagger(i)}>
              <Pressable style={styles.row} onPress={() => setSheet(f.uid)}>
                <Avatar uid={f.uid} name={f.name} size={44} online={f.online} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.nameInline} numberOfLines={1}>{f.name}</Text>
                  <Text style={[styles.small, { color: rank.tier.color }]}>{rank.tier.emoji} {rank.label} · {f.online ? 'en ligne' : 'hors ligne'}</Text>
                </View>
                <Text style={styles.remove} onPress={() => removeFriend(f.uid)}>Retirer</Text>
              </Pressable>
            </FadeIn>
          );
        })
      )}

      <BigButton label="🔒  Créer une partie privée et inviter" onPress={onCreatePrivate} style={{ marginTop: 20 }} />

      <PlayerSheet
        uid={sheet}
        myUid={social.myUid}
        myName={social.myName}
        isFriend={!!sheet && social.friends.some((f) => f.uid === sheet)}
        blocked={!!sheet && social.blocked.has(sheet)}
        onClose={() => setSheet(null)}
      />
    </ScrollView>
  );
}

const styles = scaledStyles({
  container: { padding: 16, paddingBottom: 40 },
  back: { color: colors.textDim, fontSize: 16, paddingVertical: 8 },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', marginBottom: 8 },
  label: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 22, marginBottom: 8 },
  dim: { color: colors.textDim, fontSize: 14, lineHeight: 20 },
  addRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  addBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, marginLeft: 8 },
  addBtnText: { color: colors.bg, fontWeight: '900', fontSize: 15 },
  msg: { fontWeight: '700', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 14, padding: 10, marginVertical: 4 },
  name: { color: colors.text, fontSize: 16, fontWeight: '800', flex: 1, marginLeft: 12 },
  nameInline: { color: colors.text, fontSize: 16, fontWeight: '800' },
  small: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  smallBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 6 },
  smallBtnText: { color: colors.bg, fontWeight: '900', fontSize: 13 },
  remove: { color: colors.textDim, fontSize: 13, padding: 6 },
});
