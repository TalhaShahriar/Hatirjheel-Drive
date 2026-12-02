import { applyQualityPreset, config, type CarColorName, type QualityPresetName } from '../core/config';
import type { GameContext, System } from '../core/types';
import { getLang, setLang, t } from './i18n';
import './menus.css';

const SETTINGS_KEY = 'hatirjheel-settings';

interface CreditsData {
  sections: { title: string; items: string[] }[];
}

/** DOM menus for Title, Settings, Pause (Esc), and Credits. */
export class MenusSystem implements System {
  readonly name = 'menus';

  private ctx: GameContext | null = null;
  private overlay: HTMLDivElement | null = null;
  private card: HTMLDivElement | null = null;
  private screen: 'none' | 'title' | 'pause' | 'settings' | 'credits' = 'none';
  private returnTo: 'title' | 'pause' = 'title';
  private onKey: ((e: KeyboardEvent) => void) | null = null;
  private readonly onRestartLap: () => void;

  constructor(onRestartLap: () => void) {
    this.onRestartLap = onRestartLap;
  }

  init(ctx: GameContext): void {
    this.ctx = ctx;
    this.loadSettings();

    const overlay = document.createElement('div');
    overlay.className = 'hd-menu-overlay';
    const card = document.createElement('div');
    card.className = 'hd-menu-card';
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.card = card;

    this.onKey = (e: KeyboardEvent): void => {
      if (e.code === 'Escape' && !e.repeat) {
        if (this.screen === 'none') this.show('pause');
        else if (this.screen === 'pause') this.show('none');
        else if (this.screen === 'settings' || this.screen === 'credits') this.show(this.returnTo);
      }
    };
    window.addEventListener('keydown', this.onKey);

    if (ctx.params.menutest) {
      this.show('pause');
    } else if (ctx.params.smoke) {
      this.show('none');
    } else {
      this.show('title');
    }
  }

  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return;
      const s = JSON.parse(raw) as Partial<{
        quality: QualityPresetName;
        renderScale: number;
        wetness: number;
        master: number;
        sfx: number;
        ambience: number;
        lang: 'bn' | 'en';
      }>;
      if (s.quality && !this.ctx?.params.quality) applyQualityPreset(s.quality);
      if (typeof s.renderScale === 'number') config.render.renderScale = s.renderScale;
      if (typeof s.wetness === 'number') config.lighting.wetness = s.wetness;
      if (typeof s.master === 'number') config.audio.master = s.master;
      if (typeof s.sfx === 'number') config.audio.sfx = s.sfx;
      if (typeof s.ambience === 'number') config.audio.ambience = s.ambience;
      if (s.lang) setLang(s.lang);
    } catch {
      // ignore storage errors
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          quality: config.quality.preset,
          renderScale: config.render.renderScale,
          wetness: config.lighting.wetness,
          master: config.audio.master,
          sfx: config.audio.sfx,
          ambience: config.audio.ambience,
          lang: getLang(),
        }),
      );
    } catch {
      // ignore
    }
  }

  private show(next: typeof this.screen): void {
    this.screen = next;
    if (!this.overlay || !this.card) return;
    this.overlay.style.display = next === 'none' ? 'none' : 'flex';
    this.card.innerHTML = '';
    if (next === 'title') this.renderTitle();
    else if (next === 'pause') this.renderPause();
    else if (next === 'settings') this.renderSettings();
    else if (next === 'credits') void this.renderCredits();
  }

  private addBtn(label: string, onClick: () => void): void {
    if (!this.card) return;
    const btn = document.createElement('button');
    btn.className = 'hd-menu-btn';
    btn.textContent = label;
    btn.onclick = onClick;
    this.card.appendChild(btn);
  }

  private renderTitle(): void {
    if (!this.card) return;
    const h1 = document.createElement('h1');
    h1.className = 'hd-menu-title';
    h1.textContent = t('title');
    const sub = document.createElement('p');
    sub.className = 'hd-menu-sub';
    sub.textContent = `${t('subtitle')} v0.0.1`;
    this.card.append(h1, sub);
    this.addBtn(t('play'), () => this.show('none'));
    this.addBtn(t('settings'), () => {
      this.returnTo = 'title';
      this.show('settings');
    });
    this.addBtn(t('credits'), () => {
      this.returnTo = 'title';
      this.show('credits');
    });
  }

  private renderPause(): void {
    if (!this.card) return;
    const h = document.createElement('h2');
    h.className = 'hd-menu-title';
    h.style.fontSize = '26px';
    h.textContent = t('subtitle');
    this.card.appendChild(h);
    this.addBtn(t('resume'), () => this.show('none'));
    this.addBtn(t('restartLap'), () => {
      this.onRestartLap();
      this.show('none');
    });
    this.addBtn(t('resetCar'), () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
      this.show('none');
    });

    const swatchRow = document.createElement('div');
    swatchRow.className = 'hd-swatch-row';
    for (const [name, hex] of Object.entries(config.car.palette)) {
      const sw = document.createElement('button');
      sw.className = 'hd-swatch';
      sw.style.background = `#${hex.toString(16).padStart(6, '0')}`;
      sw.title = name;
      sw.onclick = (): void => {
        config.car.colorName = name as CarColorName;
      };
      swatchRow.appendChild(sw);
    }
    this.card.appendChild(swatchRow);

    this.addBtn(t('settings'), () => {
      this.returnTo = 'pause';
      this.show('settings');
    });
    this.addBtn(t('quitTitle'), () => this.show('title'));
  }

  private renderSettings(): void {
    if (!this.card) return;
    const addSlider = (label: string, min: number, max: number, step: number, val: number, onChange: (v: number) => void): void => {
      const row = document.createElement('label');
      row.className = 'hd-menu-row';
      row.textContent = label;
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(val);
      inp.oninput = (): void => {
        onChange(Number(inp.value));
        this.saveSettings();
      };
      row.appendChild(inp);
      this.card!.appendChild(row);
    };

    addSlider(t('renderScale'), 0.5, 1.0, 0.05, config.render.renderScale, (v) => {
      config.render.renderScale = v;
    });
    addSlider(t('wetness'), 0, 1, 0.05, config.lighting.wetness, (v) => {
      config.lighting.wetness = v;
    });
    addSlider(t('masterVol'), 0, 1, 0.05, config.audio.master, (v) => {
      config.audio.master = v;
    });
    addSlider(t('sfxVol'), 0, 1, 0.05, config.audio.sfx, (v) => {
      config.audio.sfx = v;
    });
    addSlider(t('ambVol'), 0, 1, 0.05, config.audio.ambience, (v) => {
      config.audio.ambience = v;
    });

    this.addBtn(`${t('language')}: ${getLang().toUpperCase()}`, () => {
      setLang(getLang() === 'bn' ? 'en' : 'bn');
      this.saveSettings();
      this.show('settings');
    });
    this.addBtn(t('resetDefaults'), () => {
      applyQualityPreset('medium');
      config.audio.master = 0.8;
      config.audio.sfx = 0.9;
      config.audio.ambience = 0.5;
      this.saveSettings();
      this.show('settings');
    });
    this.addBtn(t('back'), () => this.show(this.returnTo));
  }

  private async renderCredits(): Promise<void> {
    if (!this.card) return;
    try {
      const base = import.meta.env.BASE_URL ?? '/';
      const res = await fetch(`${base.endsWith('/') ? base : `${base}/`}data/credits.json`);
      if (res.ok) {
        const data = (await res.json()) as CreditsData;
        for (const sec of data.sections) {
          const h = document.createElement('strong');
          h.textContent = sec.title;
          this.card.appendChild(h);
          for (const item of sec.items) {
            const p = document.createElement('div');
            p.style.fontSize = '14px';
            p.style.color = '#cbd5e1';
            p.textContent = item;
            this.card.appendChild(p);
          }
        }
      }
    } catch {
      // ignore
    }
    this.addBtn(t('back'), () => this.show(this.returnTo));
  }

  dispose(): void {
    if (this.onKey) window.removeEventListener('keydown', this.onKey);
    this.overlay?.remove();
    this.overlay = null;
    this.ctx = null;
  }
}
