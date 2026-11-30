/**
 * App.tsx — ponto de entrada visual do GameDex.
 *
 * 1. Carrega a fonte Inter (a do protótipo). Enquanto carrega, mostra só o
 *    fundo escuro no lugar das rotas, para não "piscar" com a fonte do sistema.
 * 2. Providers (de fora para dentro):
 *    - SafeAreaProvider → insets (notch, barra de gestos) para toda a árvore.
 *    - GameDexProvider  → estado global (usuário, jogos, diário, listas...),
 *                         carregado da API REST do GameDex (pasta server/).
 *    - Routes           → NavigationContainer + Stack + Bottom Tabs.
 *
 * O GameDexProvider fica ACIMA das rotas porque a navegação depende dele
 * (decide entre a tela de Login e o app autenticado). Ele já começa a
 * restaurar a sessão salva (token no SecureStore) enquanto a fonte carrega.
 */
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GameDexProvider } from './src/context/GameDexContext';
import Routes from './src/routes';
import { colors } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Se a fonte falhar (ex.: sem internet no primeiro uso), segue com a do sistema.
  const fontsReady = fontsLoaded || fontError != null;

  return (
    <SafeAreaProvider>
      <GameDexProvider>
        <StatusBar style="light" />
        {fontsReady ? <Routes /> : <View style={{ flex: 1, backgroundColor: colors.background }} />}
      </GameDexProvider>
    </SafeAreaProvider>
  );
}
