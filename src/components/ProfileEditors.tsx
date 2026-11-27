import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { colors, scaledStyles } from '../theme';
import { Avatar } from './Avatar';
import { BigButton } from './ui';
import { pickAvatar } from '../online/pickAvatar';
import { getAvatar, setMyAvatar, setMyBio } from '../online/social';
import { BIO_MAX } from '../online/moderation';

/** Photo de profil avec « Choisir une photo » / « Retirer ». */
export function AvatarEditor({ uid, name, size = 110 }: { uid: string; name: string; size?: number }) {
  const [has, setHas] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getAvatar(uid).then((v) => setHas(!!v)).catch(() => {});
  }, [uid]);

  const choose = async () => {
    setError(null);
    setBusy(true);
    try {
      const uri = await pickAvatar();
      if (uri) {
        await setMyAvatar(uri);
        setHas(true);
      }
    } catch {
      setError('Impossible d’utiliser cette photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.avatarBox}>
      <Pressable onPress={choose} accessibilityLabel="Changer la photo de profil">
        <Avatar uid={uid} name={name} size={size} />
        <View style={styles.camera}>
          {busy ? <ActivityIndicator color={colors.bg} size="small" /> : <Text style={styles.cameraText}>📷</Text>}
        </View>
      </Pressable>
      <View style={styles.avatarLinks}>
        <Text style={styles.link} onPress={choose}>{has ? 'Changer la photo' : 'Choisir une photo'}</Text>
        {has ? (
          <Text
            style={[styles.link, { color: colors.textDim }]}
            onPress={() => setMyAvatar(null).then(() => setHas(false)).catch(() => {})}
          >
            Retirer
          </Text>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** Bio courte avec compteur de caractères et filtre de mots. */
export function BioEditor({ initial, onSaved, autoSave }: { initial: string; onSaved?: () => void; autoSave?: boolean }) {
  const [bio, setBio] = useState(initial);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setBio(initial), [initial]);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await setMyBio(bio);
      setMsg({ text: 'Bio enregistrée ✓', ok: true });
      onSaved?.();
    } catch (e: any) {
      setMsg({ text: e?.message ?? 'Erreur', ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text style={styles.label}>Bio</Text>
      <TextInput
        value={bio}
        onChangeText={setBio}
        placeholder="Ex. : Fan de cinéma, imbattable en géo 🌍"
        placeholderTextColor={colors.textDim}
        style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
        maxLength={BIO_MAX}
        multiline
        onBlur={autoSave && bio !== initial ? save : undefined}
      />
      <Text style={styles.counter}>{bio.length}/{BIO_MAX}</Text>
      {!autoSave ? <BigButton label={busy ? '…' : 'Enregistrer la bio'} disabled={busy || bio === initial} onPress={save} /> : null}
      {msg ? <Text style={[styles.msg, { color: msg.ok ? colors.good : colors.bad }]}>{msg.text}</Text> : null}
    </View>
  );
}

/** Étape juste après le choix du pseudo : photo et bio (facultatives). */
export function ProfileSetup({ uid, name, onDone }: { uid: string; name: string; onDone: () => void }) {
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);
  const finish = async () => {
    setError(null);
    try {
      if (bio.trim()) await setMyBio(bio);
      onDone();
    } catch (e: any) {
      setError(e?.message ?? 'Erreur');
    }
  };
  return (
    <View style={styles.setup}>
      <Text style={styles.h1}>Bienvenue {name} !</Text>
      <Text style={styles.dim}>Personnalise ton profil : les autres joueurs le verront dans les parties et le classement.</Text>
      <AvatarEditor uid={uid} name={name} />
      <Text style={styles.label}>Bio (facultative)</Text>
      <TextInput
        value={bio}
        onChangeText={setBio}
        placeholder="Ex. : Fan de cinéma, imbattable en géo 🌍"
        placeholderTextColor={colors.textDim}
        style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
        maxLength={BIO_MAX}
        multiline
      />
      <Text style={styles.counter}>{bio.length}/{BIO_MAX}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <BigButton label="C'est parti !" onPress={finish} />
      <Text style={[styles.link, { textAlign: 'center' }]} onPress={onDone}>Plus tard</Text>
    </View>
  );
}

const styles = scaledStyles({
  setup: { padding: 16, flex: 1, justifyContent: 'center' },
  h1: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  dim: { color: colors.textDim, fontSize: 14, textAlign: 'center', marginVertical: 8, lineHeight: 20 },
  avatarBox: { alignItems: 'center', marginVertical: 14 },
  camera: { position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.primary, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  cameraText: { fontSize: 16 },
  avatarLinks: { flexDirection: 'row', gap: 18, marginTop: 8 },
  link: { color: colors.primary, fontWeight: '800', fontSize: 15, padding: 6 },
  label: { color: colors.textDim, marginTop: 10, marginBottom: 6 },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  counter: { color: colors.textDim, fontSize: 12, textAlign: 'right', marginTop: 4, marginBottom: 6 },
  msg: { textAlign: 'center', fontWeight: '700', marginTop: 6 },
  error: { color: colors.bad, textAlign: 'center', fontWeight: '700', marginTop: 6 },
});
