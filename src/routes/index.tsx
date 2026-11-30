/**
 * routes/index.tsx — Sistema de navegação do GameDex.
 *
 * Estrutura:
 *  - NavigationContainer: guarda o estado de navegação e aplica o tema.
 *  - RootStack (native-stack): decide entre Login e o app autenticado, e
 *    empilha as telas internas POR CIMA da barra inferior (a tab bar some
 *    nelas): Detalhes do Jogo, Detalhes da Lista e os modais.
 *  - MainTabs (bottom-tabs): Início · Explorar · [+] · Listas · Perfil, com a
 *    barra inferior customizada do protótipo (components/TabBar.tsx).
 *
 * Autenticação ("auth flow" recomendado pelo React Navigation): as telas são
 * renderizadas condicionalmente com base em `isAuthenticated`. Ao entrar, o
 * Stack troca sozinho de Login → MainTabs; ao sair, volta para Login e o
 * histórico autenticado é descartado. A tela de Login NÃO chama navigate.
 *
 * Ao abrir o app, enquanto o Contexto confere o token salvo e carrega os
 * dados da API (`isRestoringSession`), mostramos só o fundo escuro com um
 * indicador — assim quem já estava logado não vê a tela de Login "piscar".
 *
 * Todas as telas desenham o próprio cabeçalho (título grande + subtítulo,
 * como no Figma), então `headerShown: false` é o padrão.
 */
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import TabBar from '../components/TabBar';
import { useGameDex } from '../context/GameDexContext';
import ExploreScreen from '../screens/ExploreScreen';
import GameDetailsScreen from '../screens/GameDetailsScreen';
import HomeScreen from '../screens/HomeScreen';
import ListDetailsScreen from '../screens/ListDetailsScreen';
import ListFormScreen from '../screens/ListFormScreen';
import ListsScreen from '../screens/ListsScreen';
import LogGameScreen from '../screens/LogGameScreen';
import LoginScreen from '../screens/LoginScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SelectGameScreen from '../screens/SelectGameScreen';
import { colors } from '../theme';
import { navigationTheme } from './navigationTheme';
import type { MainTabParamList, RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

/** A aba "+" nunca é exibida: o TabBar intercepta o toque e abre o modal. */
function NewLogPlaceholder() {
  return null;
}

// ===========================================================================
// Bottom Tabs
// ===========================================================================

function MainTabs() {
  return (
    <Tab.Navigator
      initialRouteName="Home"
      // Barra inferior própria: indicador acima do ícone ativo + botão "+".
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'Início' }} />
      <Tab.Screen name="Explore" component={ExploreScreen} options={{ title: 'Explorar' }} />
      <Tab.Screen name="NewLog" component={NewLogPlaceholder} options={{ title: 'Registrar jogo' }} />
      <Tab.Screen name="Lists" component={ListsScreen} options={{ title: 'Listas' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Perfil' }} />
    </Tab.Navigator>
  );
}

// ===========================================================================
// Root Stack
// ===========================================================================

export default function Routes() {
  const { isAuthenticated, isRestoringSession } = useGameDex();

  if (isRestoringSession) {
    return (
      <View style={styles.restoring} accessibilityLabel="Carregando">
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {isAuthenticated ? (
          <>
            {/* ---------- Telas em pilha (push) ---------- */}
            <Stack.Group>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              <Stack.Screen name="GameDetails" component={GameDetailsScreen} />
              <Stack.Screen name="ListDetails" component={ListDetailsScreen} />
            </Stack.Group>

            {/* ---------- Modais ---------- */}
            <Stack.Group
              screenOptions={{
                // Tela cheia, como o frame "Registrar jogo" do protótipo; o
                // botão "X" da própria tela fecha o modal.
                presentation: 'fullScreenModal',
                animation: 'slide_from_bottom',
              }}
            >
              <Stack.Screen name="LogGame" component={LogGameScreen} />
              <Stack.Screen name="ListForm" component={ListFormScreen} />
            </Stack.Group>

            {/* Seletor de jogo: abre por cima do "Registrar jogo" (como folha). */}
            <Stack.Screen
              name="SelectGame"
              component={SelectGameScreen}
              options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
            />
          </>
        ) : (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            // Ao sair da conta, anima como "voltar" em vez de "avançar".
            options={{ animationTypeForReplace: 'pop' }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  restoring: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
