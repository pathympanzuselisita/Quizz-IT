import React, { useEffect } from 'react';
import { play } from '../audio/sound';
import { Pressable, Text, View } from 'react-native';
import { colors, scaledStyles } from '../theme';
import { Avatar } from './Avatar';
import { FadeIn } from './anim';
import { useSocial } from '../online/SocialContext';
import { dismissInvite, Invite } from '../online/social';

/** Bandeau « X t'invite à jouer » en bas de l'écran, avec Rejoindre / ✕. */
export function InviteBanner({ onJoin }: { onJoin: (invite: Invite) => void }) {
  const { invites } = useSocial();
  const inv = invites[0];
  useEffect(() => {
    if (inv) play('message');
  }, [inv?.from, inv?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!inv) return null;
  return (
    <FadeIn key={inv.from + inv.at} from="bottom" distance={40} style={styles.wrap}>
      <View style={styles.banner}>
        <Avatar uid={inv.from} name={inv.name} size={38} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.title} numberOfLines={1}>📩 {inv.name} t’invite à jouer</Text>
          <Text style={styles.sub}>Partie privée · code {inv.code}</Text>
        </View>
        <Pressable
          style={styles.join}
          onPress={() => {
            dismissInvite(inv.from).catch(() => {});
            onJoin(inv);
          }}
        >
          <Text style={styles.joinText}>Rejoindre</Text>
        </Pressable>
        <Text style={styles.close} onPress={() => dismissInvite(inv.from).catch(() => {})}>✕</Text>
      </View>
    </FadeIn>
  );
}

const styles = scaledStyles({
  wrap: { position: 'absolute', bottom: 12, left: 10, right: 10, zIndex: 50 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 10,
    borderWidth: 2,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 10,
  },
  title: { color: colors.text, fontWeight: '900', fontSize: 15 },
  sub: { color: colors.textDim, fontSize: 12, marginTop: 2 },
  join: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 6 },
  joinText: { color: colors.bg, fontWeight: '900' },
  close: { color: colors.textDim, fontSize: 18, paddingHorizontal: 8, paddingVertical: 4 },
});
