import { useState } from 'react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { setValue, type HomebrewData } from '../../systems/homebrew/sheet';
import type { HbGauge } from '../../systems/homebrew/types';
import { GaugeTrack, MiniNum } from './ui';

/**
 * Jauge du système sur la fiche (en-tête ou accueil) : compteur ou cases ;
 * toucher son nom permet de changer le maximum.
 */
export function HomebrewGauge({ data, gauge, onChange }: { data: HomebrewData; gauge: HbGauge; onChange: (next: HomebrewData) => void }) {
  const t = useThemeClasses();
  const [editing, setEditing] = useState(false);
  const v = data.values.gauges[gauge.id] ?? { current: gauge.defaultMax, max: gauge.defaultMax };

  return (
    <div className="space-y-1">
      <GaugeTrack
        label={gauge.name}
        current={v.current}
        max={v.max}
        display={gauge.display ?? 'counter'}
        onSetCurrent={current => onChange(setValue(data, 'gauges', gauge.id, { ...v, current }))}
        onLabelClick={() => setEditing(e => !e)}
      />
      {editing && (
        <div className={`flex items-center justify-between gap-2 px-3 text-[10px] ${t.textMuted}`}>
          <span>Maximum de {gauge.name}</span>
          <span className="flex items-center gap-2">
            <MiniNum
              label={`Maximum ${gauge.name}`}
              min={0}
              max={99}
              value={v.max}
              // Baisser le maximum ramène la valeur actuelle dessous.
              onChange={max => onChange(setValue(data, 'gauges', gauge.id, { max, current: Math.min(v.current, max) }))}
            />
            <button type="button" onClick={() => setEditing(false)} className={`font-semibold ${t.accent}`}>OK</button>
          </span>
        </div>
      )}
    </div>
  );
}
