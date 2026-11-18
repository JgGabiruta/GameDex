/**
 * Componentes de MÍDIA do protótipo:
 *  - CoverImage: capa/banner de jogo. Enquanto carrega (ou se falhar) mostra
 *    o placeholder do Figma: caixa cinza com o ícone de imagem.
 *  - Avatar: foto circular; sem foto, ícone de pessoa (como no protótipo).
 *  - CoverStack: miniaturas lado a lado dos cards de lista.
 */
import { useState } from 'react';
import { Image, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout, radius, spacing } from '../theme';
import { Feather } from './icons';

// ---------------------------------------------------------------------------
// CoverImage
// ---------------------------------------------------------------------------

export function CoverImage({
  uri,
  width,
  height,
  aspectRatio,
  borderRadius = radius.md,
  iconSize = 20,
  style,
  accessibilityLabel,
}: {
  uri?: string | null;
  /** Informe largura/altura fixas OU `width`/`aspectRatio` (ou só aspectRatio + flex). */
  width?: number | `${number}%`;
  height?: number;
  aspectRatio?: number;
  borderRadius?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  // Estado guardado POR URI: se a capa mudar (ex.: trocar o jogo no modal),
  // o placeholder volta até a nova imagem carregar e falhas antigas não valem.
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const loaded = !!uri && loadedUri === uri;
  const showImage = !!uri && failedUri !== uri;

  return (
    <View
      style={[styles.cover, { width, height, aspectRatio, borderRadius }, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {/* Placeholder do protótipo: fica por baixo até a imagem carregar. */}
      {!loaded ? <Feather name="image" size={iconSize} color={colors.placeholderIcon} /> : null}
      {showImage ? (
        <Image
          source={{ uri }}
          style={[StyleSheet.absoluteFill, { borderRadius } as ImageStyle]}
          resizeMode="cover"
          onLoad={() => setLoadedUri(uri ?? null)}
          onError={() => setFailedUri(uri ?? null)}
        />
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Avatar
// ---------------------------------------------------------------------------

export function Avatar({
  uri,
  size = layout.avatarMd,
  style,
}: {
  uri?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    >
      {uri && failedUri !== uri ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailedUri(uri)}
        />
      ) : (
        <Feather name="user" size={Math.round(size * 0.45)} color={colors.textSecondary} />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// CoverStack — miniaturas dos cards de lista (até 3)
// ---------------------------------------------------------------------------

export function CoverStack({ uris, max = 3 }: { uris: string[]; max?: number }) {
  // Sempre desenha `max` miniaturas: as que faltam ficam como placeholder.
  const slots = Array.from({ length: max }, (_, i) => uris[i] ?? null);
  return (
    <View style={styles.stack}>
      {slots.map((uri, i) => (
        <CoverImage
          key={i}
          uri={uri}
          width={layout.coverThumb.width}
          height={layout.coverThumb.height}
          borderRadius={radius.sm}
          iconSize={14}
          style={styles.stackItem}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatar: {
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  stack: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  stackItem: {
    borderColor: colors.borderStrong,
  },
});
