/**
 * TabBar — barra inferior customizada, idêntica ao protótipo do Figma:
 *
 *   Início · Explorar · [ + ] · Listas · Perfil
 *
 *  - Aba ativa: ícone e rótulo claros, rótulo em negrito e um pequeno traço
 *    acima do ícone. Abas inativas: cinza.
 *  - Botão central "+": quadrado arredondado claro com "+" escuro. Não troca
 *    de aba — abre o modal "Registrar jogo" (rota LogGame do Stack raiz).
 *
 * É passada ao navegador via `tabBar={(props) => <TabBar {...props} />}`.
 */
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { CommonActions } from '@react-navigation/native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MainTabParamList } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import { Feather, ICON_SIZE, type FeatherName } from './icons';

/** Rótulo e ícone de cada aba (trocar aqui reflete no app inteiro). */
const TAB_CONFIG: Record<keyof MainTabParamList, { label: string; icon: FeatherName }> = {
  Home: { label: 'Início', icon: 'home' },
  Explore: { label: 'Explorar', icon: 'search' },
  NewLog: { label: 'Registrar jogo', icon: 'plus' },
  Lists: { label: 'Listas', icon: 'layers' },
  Profile: { label: 'Perfil', icon: 'user' },
};

/** Rota que vira o botão "+" central. */
const ACTION_ROUTE: keyof MainTabParamList = 'NewLog';

export default function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      {state.routes.map((route, index) => {
        const name = route.name as keyof MainTabParamList;
        const config = TAB_CONFIG[name];
        const focused = state.index === index;

        // ---- Botão central "+" ----
        if (name === ACTION_ROUTE) {
          return (
            <View key={route.key} style={styles.item}>
              <Pressable
                onPress={() => navigation.navigate('LogGame')}
                accessibilityRole="button"
                accessibilityLabel={config.label}
                style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
              >
                <Feather name="plus" size={ICON_SIZE.xl} color={colors.onPrimary} />
              </Pressable>
            </View>
          );
        }

        // ---- Abas comuns ----
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.dispatch({
              ...CommonActions.navigate(route),
              target: state.key,
            });
          }
        };

        const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

        const tint = focused ? colors.textPrimary : colors.iconMuted;

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={onLongPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={config.label}
            style={styles.item}
          >
            {/* Traço indicador da aba ativa */}
            <View style={[styles.indicator, focused && styles.indicatorActive]} />
            <Feather name={config.icon} size={ICON_SIZE.lg} color={tint} />
            <Text style={focused ? textVariants.tabActive : textVariants.tab} numberOfLines={1}>
              {config.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.tabBar,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderStrong,
    paddingTop: spacing.xs,
    minHeight: layout.tabBarHeight,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: layout.touchTarget,
  },
  indicator: {
    width: layout.tabBarIndicatorWidth,
    height: layout.tabBarIndicatorHeight,
    borderRadius: radius.pill,
    marginBottom: spacing.xxs,
    backgroundColor: colors.transparent,
  },
  indicatorActive: {
    backgroundColor: colors.textPrimary,
  },
  action: {
    width: layout.tabBarActionSize,
    height: layout.tabBarActionSize,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPressed: {
    backgroundColor: colors.primaryPressed,
  },
});
