import React from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/** Halo diffus : cercles concentriques très transparents (effet « dégradé radial »). */
function Glow({ color, size, style }: { color: string; size: number; style: object }) {
  const rings = 22;
  return (
    <View style={[{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      {Array.from({ length: rings }, (_, i) => {
        const s = size * (1 - i / rings);
        return <View key={i} style={{ position: 'absolute', width: s, height: s, borderRadius: s / 2, backgroundColor: color, opacity: 0.014 }} />;
      })}
    </View>
  );
}

/**
 * Fond de l'app : dégradé bleu nuit et deux halos de lumière (or et turquoise)
 * pour donner de la profondeur derrière les cartes.
 */
export function Background() {
  const { width, height } = Dimensions.get('window');
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <LinearGradient colors={['#182F68', '#0E1B3D', '#0A1229']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <Glow color="#FFC93C" size={width * 1.3} style={{ top: -width * 0.65, right: -width * 0.55 }} />
      <Glow color="#2EC4B6" size={width * 1.4} style={{ top: height - width * 0.7, left: -width * 0.75 }} />
    </View>
  );
}
