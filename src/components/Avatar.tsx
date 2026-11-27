import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { colors, sz } from '../theme';
import { isConfigured } from '../online/firebaseConfig';
import { getAvatar, onAvatarChange } from '../online/social';

const PALETTE = [colors.primary, ...colors.accents];
const colorFor = (name: string) => PALETTE[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];

/**
 * Photo de profil ronde. Sans photo : l'initiale du pseudo sur une couleur fixe.
 * Un petit point vert indique si le joueur est en ligne.
 */
export function Avatar({ uid, name, size = 44, online }: { uid?: string; name: string; size?: number; online?: boolean }) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    if (!uid || !isConfigured) return;
    let alive = true;
    getAvatar(uid).then((v) => alive && setUri(v)).catch(() => {});
    const off = onAvatarChange(uid, (v) => alive && setUri(v));
    return () => {
      alive = false;
      off();
    };
  }, [uid]);
  const s = sz(size);
  return (
    <View style={{ width: s, height: s }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: colors.bgSoft }} accessibilityLabel={`Photo de ${name}`} />
      ) : (
        <View style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: colorFor(name), alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.bg, fontWeight: '900', fontSize: s * 0.45 }}>{name.charAt(0).toUpperCase()}</Text>
        </View>
      )}
      {online !== undefined ? (
        <View
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: s * 0.3,
            height: s * 0.3,
            borderRadius: s * 0.15,
            backgroundColor: online ? colors.good : colors.textDim,
            borderWidth: 2,
            borderColor: colors.bg,
          }}
        />
      ) : null}
    </View>
  );
}
