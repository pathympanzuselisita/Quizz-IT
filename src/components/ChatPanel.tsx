import React, { useEffect, useRef, useState } from 'react';
import { play } from '../audio/sound';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, Text, TextInput, View } from 'react-native';
import { colors, scaledStyles, sz } from '../theme';
import { ChatMessage, sendChat, subscribeChat } from '../online/social';
import { CHAT_MAX } from '../online/moderation';
import { useSocial } from '../online/SocialContext';
import { PlayerSheet } from './PlayerSheet';
import { FadeIn } from './anim';

const QUICK = ['👋 Salut !', '🔥 Trop fort', '😂', 'GG !', '😮 Pas facile', 'Revanche ?'];

/**
 * Chat écrit d'une partie en ligne.
 * - mode "inline" : intégré à l'écran (salle d'attente, podium)
 * - mode "floating" : bouton 💬 avec pastille de messages non lus (pendant les questions)
 * Les messages des joueurs bloqués sont masqués ; toucher un pseudo ouvre sa fiche (signaler, bloquer…).
 */
export function ChatPanel({ code, mode = 'inline' }: { code: string; mode?: 'inline' | 'floating' }) {
  const social = useSocial();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const [sheet, setSheet] = useState<{ uid: string; text: string } | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);

  // Au premier chargement, les messages déjà présents (ex. lus dans la salle d'attente) ne comptent pas comme non lus
  const firstLoad = useRef(true);
  useEffect(
    () =>
      subscribeChat(code, (list) => {
        setMsgs((prev) => {
          const last = list[list.length - 1];
          if (!firstLoad.current && list.length > prev.length && last && last.uid !== social.myUid && !social.blocked.has(last.uid)) play('message');
          return list;
        });
        if (firstLoad.current) {
          firstLoad.current = false;
          setSeen(list.filter((m) => !social.blocked.has(m.uid)).length);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [code],
  );
  const visible = msgs.filter((m) => !social.blocked.has(m.uid));
  useEffect(() => {
    if (mode === 'inline' || open) setSeen(visible.length);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [visible.length, open, mode]);

  const send = async (t: string) => {
    setError(null);
    try {
      await sendChat(code, social.myName, t);
      setText('');
    } catch (e: any) {
      setError(e?.message ?? 'Message non envoyé');
    }
  };

  const panel = (
    <View style={[styles.panel, mode === 'floating' && styles.floatingPanel]}>
      <ScrollView ref={scroll} style={{ maxHeight: sz(mode === 'floating' ? 260 : 150) }} contentContainerStyle={{ paddingVertical: 4 }}>
        {visible.length === 0 ? <Text style={styles.empty}>Aucun message. Dis bonjour 👋</Text> : null}
        {visible.map((m) => {
          const mine = m.uid === social.myUid;
          return (
            <FadeIn key={m.id} from={mine ? 'right' : 'left'} distance={12}>
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                {!mine ? (
                  <Text style={styles.author} onPress={() => setSheet({ uid: m.uid, text: m.text })}>{m.name}</Text>
                ) : null}
                <Text style={[styles.text, mine && { color: colors.bg }]}>{m.text}</Text>
              </View>
            </FadeIn>
          );
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }} keyboardShouldPersistTaps="handled">
        {QUICK.map((q) => (
          <Pressable key={q} style={styles.quick} onPress={() => send(q)}>
            <Text style={styles.quickText}>{q}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Écrire un message…"
          placeholderTextColor={colors.textDim}
          style={styles.input}
          maxLength={CHAT_MAX}
          onSubmitEditing={() => send(text)}
          returnKeyType="send"
        />
        <Pressable style={[styles.send, !text.trim() && { backgroundColor: colors.card }]} disabled={!text.trim()} onPress={() => send(text)}>
          <Text style={styles.sendText}>➤</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );

  const sheetEl = (
    <PlayerSheet
      uid={sheet?.uid ?? null}
      myUid={social.myUid}
      myName={social.myName}
      isFriend={!!sheet && social.friends.some((f) => f.uid === sheet.uid)}
      blocked={!!sheet && social.blocked.has(sheet.uid)}
      context={sheet?.text}
      onClose={() => setSheet(null)}
    />
  );

  if (mode === 'inline') return (
    <>
      {panel}
      {sheetEl}
    </>
  );

  const unread = Math.max(0, visible.length - seen);
  return (
    <>
      {sheetEl}
      {open ? (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay} pointerEvents="box-none">
          <Pressable style={styles.overlayBg} onPress={() => setOpen(false)} />
          {panel}
        </KeyboardAvoidingView>
      ) : null}
      <Pressable style={styles.fab} onPress={() => setOpen((o) => !o)} accessibilityLabel="Ouvrir le chat">
        <Text style={styles.fabText}>{open ? '✕' : '💬'}</Text>
        {!open && unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>
    </>
  );
}

const styles = scaledStyles({
  panel: { backgroundColor: colors.bgSoft, borderRadius: 16, padding: 10 },
  floatingPanel: { position: 'absolute', left: 12, right: 12, bottom: 86, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, elevation: 12 },
  empty: { color: colors.textDim, textAlign: 'center', marginVertical: 8 },
  bubble: { maxWidth: '82%', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginVertical: 3 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card },
  author: { color: colors.accents[3], fontWeight: '800', fontSize: 12, marginBottom: 1 },
  text: { color: colors.text, fontSize: 15 },
  quick: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, marginRight: 6 },
  quickText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  send: { backgroundColor: colors.primary, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  sendText: { color: colors.bg, fontSize: 18, fontWeight: '900' },
  error: { color: colors.bad, fontSize: 12, marginTop: 4, textAlign: 'center' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  overlayBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000066' },
  fab: { position: 'absolute', right: 16, bottom: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accents[0], alignItems: 'center', justifyContent: 'center', elevation: 8, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8 },
  fabText: { fontSize: 24 },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: colors.accents[1], borderRadius: 11, minWidth: 22, height: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: colors.bg, fontWeight: '900', fontSize: 12 },
});
