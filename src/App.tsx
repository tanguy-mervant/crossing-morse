import { Suspense, lazy } from 'react';
import { useUiStore } from '@/store/uiStore';
import { LoadingScreen } from '@/ui/screens/LoadingScreen';
import { MainMenuScreen } from '@/ui/screens/MainMenuScreen';
import { SettingsScreen } from '@/ui/screens/SettingsScreen';
import { ProfileScreen } from '@/ui/screens/ProfileScreen';
import { LessonScreen } from '@/ui/screens/LessonScreen';
import { AllScreen } from '@/ui/screens/AllScreen';
import { CustomScreen } from '@/ui/screens/CustomScreen';

/**
 * L'écran de jeu est chargé à la demande : c'est lui qui tire Phaser, de loin
 * le plus gros morceau du bundle. L'écran de chargement le précharge.
 */
const GameScreen = lazy(() =>
  import('@/ui/screens/GameScreen').then((module) => ({ default: module.GameScreen })),
);

export function App(): React.ReactElement {
  const screen = useUiStore((state) => state.screen);

  switch (screen) {
    case 'loading':
      return <LoadingScreen />;
    case 'menu':
      return <MainMenuScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'profile':
      return <ProfileScreen />;
    case 'new-lesson':
      return <LessonScreen />;
    case 'new-all':
      return <AllScreen />;
    case 'new-custom':
      return <CustomScreen />;
    case 'game':
      return (
        <Suspense fallback={<div className="loading" />}>
          <GameScreen />
        </Suspense>
      );
  }
}
