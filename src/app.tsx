import { useEffect, useRef, useState } from 'preact/hooks';
import { HomeScreen } from './screens/Home';
import { GameScreen } from './screens/Game';
import { GamesScreen } from './screens/Games';
import { ReviewScreen } from './screens/Review';
import { AnalyzeScreen } from './screens/Analyze';
import { SettingsScreen } from './screens/Settings';
import { LadderScreen } from './screens/Ladder';
import { GauntletScreen } from './screens/Gauntlet';
import { PuzzlesHome, PuzzleScreen } from './screens/Puzzles';
import { Icon } from './ui/common';
import { onBackButton } from './lib/platform';
import type { GameRecord } from './lib/storage';

export type Route =
  | { name: 'home' }
  | { name: 'game' }
  | { name: 'games' }
  | { name: 'review'; id: string; autostart?: boolean; scratch?: GameRecord }
  | { name: 'analyze' }
  | { name: 'settings' }
  | { name: 'ladder' }
  | { name: 'gauntlet' }
  | { name: 'puzzles' }
  | { name: 'puzzle'; mode: 'rated' | 'climb' };

export type Nav = {
  go: (r: Route) => void;
  /** replace the current screen (e.g. finished game -> review) */
  replace: (r: Route) => void;
  back: () => void;
};

const TABS: { name: Route['name']; label: string; icon: string }[] = [
  { name: 'home', label: 'Play', icon: 'play' },
  { name: 'puzzles', label: 'Puzzles', icon: 'puzzle' },
  { name: 'games', label: 'Games', icon: 'list' },
  { name: 'analyze', label: 'Analyze', icon: 'chart' },
  { name: 'settings', label: 'Settings', icon: 'gear' },
];

export function App() {
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const stackRef = useRef(stack);
  stackRef.current = stack;

  const nav: Nav = {
    go: (r) =>
      setStack((s) => {
        // tab roots replace the whole stack
        if (TABS.some((t) => t.name === r.name)) return [r];
        return [...s, r];
      }),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: 'home' }])),
  };

  // Android hardware back button
  useEffect(
    () =>
      onBackButton(() => {
        const s = stackRef.current;
        // let open modals handle back first
        const modal = document.querySelector('.modal-backdrop');
        if (modal) {
          (modal as HTMLElement).click();
          return true;
        }
        if (s.length > 1) {
          setStack(s.slice(0, -1));
          return true;
        }
        if (s[0].name !== 'home') {
          setStack([{ name: 'home' }]);
          return true;
        }
        return false;
      }),
    [],
  );

  const showTabs = TABS.some((t) => t.name === route.name);

  return (
    <div class="app">
      <main class={`screen ${showTabs ? 'with-tabs' : ''}`}>
        {route.name === 'home' && <HomeScreen nav={nav} />}
        {route.name === 'game' && <GameScreen nav={nav} />}
        {route.name === 'games' && <GamesScreen nav={nav} />}
        {route.name === 'review' && <ReviewScreen key={route.id} nav={nav} id={route.id} autostart={route.autostart} scratch={route.scratch} />}
        {route.name === 'analyze' && <AnalyzeScreen nav={nav} />}
        {route.name === 'settings' && <SettingsScreen />}
        {route.name === 'ladder' && <LadderScreen nav={nav} />}
        {route.name === 'gauntlet' && <GauntletScreen nav={nav} />}
        {route.name === 'puzzles' && <PuzzlesHome nav={nav} />}
        {route.name === 'puzzle' && <PuzzleScreen key={route.mode} nav={nav} mode={route.mode} />}
      </main>
      {showTabs && (
        <nav class="tabbar">
          {TABS.map((t) => (
            <button class={`tab ${route.name === t.name ? 'active' : ''}`} onClick={() => nav.go({ name: t.name } as Route)}>
              <Icon name={t.icon} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
