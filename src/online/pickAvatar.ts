import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Ouvre la galerie, laisse le joueur recadrer en carré, puis réduit la photo
 * à 160 × 160 px en JPEG (~10 Ko) pour la stocker dans la base.
 * Renvoie un data URI, ou null si le joueur a annulé.
 */
export async function pickAvatar(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  // Recadrage carré centré (au cas où l'éditeur n'est pas disponible, ex. sur le web)
  const w = asset.width || 0;
  const h = asset.height || 0;
  let ctx = ImageManipulator.manipulate(asset.uri);
  if (w && h && w !== h) {
    const side = Math.min(w, h);
    ctx = ctx.crop({ originX: Math.round((w - side) / 2), originY: Math.round((h - side) / 2), width: side, height: side });
  }
  const image = await ctx.resize({ width: 160, height: 160 }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!saved.base64) return null;
  return `data:image/jpeg;base64,${saved.base64}`;
}
