import { useMemo, useState } from 'preact/hooks';
import type { Nav } from '../app';
import { getBot } from '../bots/personalities';
import { Avatar, Icon, Modal } from '../ui/common';
import { tap } from '../lib/platform';
import { loadBeaten, loadCurrent } from '../lib/storage';
import { createGame, startGame } from '../lib/newGame';
import { CHAPTERS, EPILOGUE, LEVELS, PROLOGUE, STAR_RULES, loadLadder, unlockedUpTo } from '../modes/ladder';

export function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span class="stars" style={{ fontSize: `${size}px` }}>
      {[0, 1, 2].map((i) => (
        <i class={i < n ? 'on' : ''}>★</i>
      ))}
    </span>
  );
}

export function LadderScreen({ nav }: { nav: Nav }) {
  const progress = useMemo(() => loadLadder(), []);
  const beaten = useMemo(() => loadBeaten(), []);
  const open = unlockedUpTo(progress);
  const done = progress.stars[LEVELS.length - 1] > 0;
  const [sel, setSel] = useState<number | null>(null);
  const current = loadCurrent();
  const total = progress.stars.reduce((a, b) => a + b, 0);

  const startLevel = (i: number) => {
    const lv = LEVELS[i];
    const bot = getBot(lv.botId);
    tap(true);
    startGame(createGame({ botId: bot.id, botName: bot.name, elo: lv.elo, color: lv.color, mode: { kind: 'ladder', level: i } }));
    nav.go({ name: 'game' });
  };

  return (
    <div class="ladder">
      <div class="topbar">
        <button class="icon-btn" onClick={() => nav.back()} aria-label="Back">
          <Icon name="back" />
        </button>
        <div class="topbar-title">
          <span>Rivals Tower</span>
          <small>
            ★ {total}/{LEVELS.length * 3} · floor {done ? LEVELS.length : open + 1}/{LEVELS.length}
          </small>
        </div>
        <span style={{ width: '40px' }} />
      </div>

      <div class="ladder-body">
        <div class="story-card">
          <span class="story-ico">🗼</span>
          <p>{PROLOGUE}</p>
        </div>

        {CHAPTERS.map((ch, ci) => {
          const levels = LEVELS.map((l, i) => ({ l, i })).filter((x) => x.l.chapter === ci);
          const chapterOpen = levels[0].i <= open;
          return (
            <section class={`chapter ${chapterOpen ? '' : 'locked'}`}>
              <div class="chapter-head">
                <small>{ch.title}</small>
                <h3>{ch.place}</h3>
                {chapterOpen && <p>{ch.intro}</p>}
              </div>
              {levels.map(({ l, i }) => {
                const bot = getBot(l.botId);
                const locked = i > open;
                const stars = progress.stars[i];
                const isNext = i === open && !stars;
                return (
                  <button
                    class={`level ${locked ? 'locked' : ''} ${isNext ? 'next' : ''} ${stars ? 'cleared' : ''}`}
                    style={{ '--c': bot.color }}
                    disabled={locked}
                    onClick={() => { tap(); setSel(i); }}
                  >
                    <span class="floor-no">{i + 1}</span>
                    {locked ? <div class="avatar locked-avatar" style={{ width: '44px', height: '44px' }}>🔒</div> : <Avatar bot={bot} size={44} />}
                    <div class="level-text">
                      <strong>{locked ? '???' : bot.name}</strong>
                      <span>
                        {l.elo} · you play {l.color === 'w' ? 'White' : 'Black'}
                      </span>
                    </div>
                    {stars ? <Stars n={stars} /> : isNext ? <span class="chip">Next</span> : null}
                  </button>
                );
              })}
            </section>
          );
        })}

        {done && (
          <div class="story-card finale">
            <span class="story-ico">🏆</span>
            <p>{EPILOGUE}</p>
          </div>
        )}
      </div>

      {sel !== null && (
        <LevelSheet
          index={sel}
          stars={progress.stars[sel]}
          record={beaten[LEVELS[sel].botId]?.elo}
          warn={!!current && current.result === '*' && !(current.mode?.kind === 'ladder' && current.mode.level === sel)}
          gauntletWarn={current?.mode?.kind === 'gauntlet' && current.result === '*'}
          resume={current?.mode?.kind === 'ladder' && current.mode.level === sel && current.result === '*'}
          onClose={() => setSel(null)}
          onStart={() => startLevel(sel)}
          onResume={() => nav.go({ name: 'game' })}
        />
      )}
    </div>
  );
}

function LevelSheet(p: {
  index: number;
  stars: number;
  record?: number;
  warn: boolean;
  gauntletWarn: boolean;
  resume: boolean;
  onClose: () => void;
  onStart: () => void;
  onResume: () => void;
}) {
  const lv = LEVELS[p.index];
  const bot = getBot(lv.botId);
  return (
    <Modal onClose={p.onClose} sheet>
      <div class="sheet-handle" />
      <div class="bot-sheet level-sheet" style={{ '--c': bot.color }}>
        <div class="floor-label">
          Floor {p.index + 1} · {CHAPTERS[lv.chapter].place}
        </div>
        <div class="bot-sheet-head">
          <Avatar bot={bot} size={72} />
          <div>
            <h2>{bot.name}</h2>
            <div class="bot-title">
              {bot.title} · {lv.elo}
            </div>
            <Stars n={p.stars} size={18} />
          </div>
        </div>
        <p class="story-line">{lv.story}</p>
        <ul class="star-rules">
          {STAR_RULES.map((r, i) => (
            <li class={i < p.stars ? 'done' : ''}>
              <i>★</i> {r}
            </li>
          ))}
        </ul>
        <p class="muted small">
          You play {lv.color === 'w' ? 'White' : 'Black'}.{p.record ? ` Your best win vs ${bot.name}: ${p.record}.` : ''}
        </p>
        {p.warn && (
          <p class="warn">{p.gauntletWarn ? 'Your unfinished Gauntlet game will count as a loss (−1 life).' : 'Your unfinished game will be abandoned.'}</p>
        )}
        {p.resume ? (
          <button class="btn primary big" onClick={p.onResume}>
            Continue game
          </button>
        ) : (
          <button class="btn primary big" onClick={p.onStart}>
            {p.stars ? 'Play again' : `Challenge ${bot.name}`}
          </button>
        )}
      </div>
    </Modal>
  );
}
