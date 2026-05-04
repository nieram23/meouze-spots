import React, { useEffect, useMemo, useState } from 'react';
import { CloudSun, Layers, Map, RefreshCw, Target, Wind, Thermometer, Gauge, Cloud, ChevronDown, ChevronUp, Crosshair } from 'lucide-react';

const POND = {
  name: 'Étang de Méouze',
  latitude: 45.7419020125184,
  longitude: 2.3379230681409933,
};

const BASES = {
  satellite: '/layers/Vue Satelitte.png',
  fonds: '/layers/Carte des fonds.png',
};

const ZONES = [
  { id: 'yellow', name: 'Bois mort nord', longName: 'Bois mort nord / ancienne forêt', img: '/layers/Jaune.png', color: '#fff200', type: 'bois mort', desc: 'Troncs, ancienne forêt immergée, postes d’affût très forts.' },
  { id: 'white', name: 'Herbier nord', longName: 'Herbier semi-immergé nord', img: '/layers/Gris.png', color: '#b9b9b9', type: 'herbier', desc: 'Herbier peu profond en queue nord.' },
  { id: 'black', name: 'Herbier est', longName: 'Herbier bordure est', img: '/layers/Noir.png', color: '#111111', type: 'herbier + sable', desc: 'Bordure sombre, herbiers de rive, zone de passage.' },
  { id: 'brown', name: 'Andains bois mort', longName: 'Sable + andains de bois mort', img: '/layers/Marron.png', color: '#b77a36', type: 'bois + sable', desc: 'Zone de chasse avec lignes de bois immergé.' },
  { id: 'pink', name: 'Plage sable', longName: 'Plage sable', img: '/layers/Rose.png', color: '#ffb6c8', type: 'plage', desc: 'Plage, sable, intéressant en faible lumière ou vent dessus.' },
  { id: 'blue', name: 'Digue', longName: 'Digue', img: '/layers/Bleu.png', color: '#1717ff', type: 'digue', desc: 'Cailloux et vase, cassure du bord, tenue possible par temps dur.' },
  { id: 'cyan', name: 'Souches sud', longName: 'Souches immergées sud', img: '/layers/Cyan.png', color: '#00f1f2', type: 'souches', desc: 'Souches partout, excellente zone de tenue et d’embuscade.' },
  { id: 'green', name: 'Sable sud', longName: 'Sable sud', img: '/layers/Vert.png', color: '#078b09', type: 'sable', desc: 'Zone plus simple, plutôt secteur de transition.' },
  { id: 'orange', name: 'Sable / cailloux ouest', longName: 'Sable et petits cailloux ouest', img: '/layers/Orange.png', color: '#ffa500', type: 'sable + cailloux', desc: 'Plateau et bordure, utile avec vent ou activité.' },
  { id: 'red', name: 'Herbier ouest', longName: 'Herbier semi-immergé ouest', img: '/layers/Rouge.png', color: '#ff1515', type: 'herbier', desc: 'Herbier de queue, bon en chasse, surtout couvert ou venté.' },
];

function scoreZone(zone, weather) {
  const t = weather?.temperature ?? 14;
  const wind = weather?.wind ?? 8;
  const pressure = weather?.pressure ?? 1015;
  const cloud = weather?.cloud ?? 50;

  let score = 40;
  const reasons = [];

  const cold = t < 8;
  const cool = t >= 8 && t < 14;
  const mild = t >= 14 && t <= 22;
  const hot = t > 22;
  const calm = wind < 8;
  const windy = wind >= 15;
  const veryWindy = wind >= 28;
  const bright = cloud < 25;
  const covered = cloud > 60;
  const highPressure = pressure >= 1020;
  const lowPressure = pressure <= 1008;

  if (zone.id === 'yellow') {
    score += 22; reasons.push('bois mort fort');
    if (bright || highPressure) { score += 14; reasons.push('ombre / abri'); }
    if (cold || cool) { score += 10; reasons.push('eau froide'); }
    if (veryWindy) { score -= 8; reasons.push('contrôle difficile'); }
  }

  if (zone.id === 'cyan') {
    score += 20; reasons.push('souches');
    if (bright || highPressure) { score += 12; reasons.push('poissons calés'); }
    if (mild) { score += 8; reasons.push('activité correcte'); }
    if (veryWindy) { score -= 6; reasons.push('accroches'); }
  }

  if (['red', 'white', 'black'].includes(zone.id)) {
    score += 14; reasons.push('herbier');
    if (covered) { score += 12; reasons.push('faible lumière'); }
    if (windy && !veryWindy) { score += 12; reasons.push('bordure vivante'); }
    if (bright && calm) { score -= 6; reasons.push('soleil calme'); }
    if (hot) { score += 8; reasons.push('oxygène / ombre'); }
  }

  if (zone.id === 'brown') {
    score += 13; reasons.push('bois + sable');
    if (windy && !veryWindy) { score += 14; reasons.push('fourrage poussé'); }
    if (covered || lowPressure) { score += 8; reasons.push('activité probable'); }
  }

  if (zone.id === 'orange') {
    score += 8; reasons.push('transition');
    if (windy && !veryWindy) { score += 13; reasons.push('plateau battu'); }
    if (covered) { score += 7; reasons.push('bordure exploitable'); }
    if (bright && calm) { score -= 10; reasons.push('zone nue'); }
  }

  if (zone.id === 'blue') {
    score += 10; reasons.push('digue / cassure');
    if (cold || veryWindy || highPressure) { score += 12; reasons.push('poissons calés'); }
    if (covered && mild) { score -= 3; reasons.push('bordures meilleures'); }
  }

  if (zone.id === 'pink') {
    score += 3; reasons.push('plage');
    if (covered && wind >= 10 && wind < 25) { score += 14; reasons.push('vent + faible lumière'); }
    if (bright && calm) { score -= 14; reasons.push('trop exposé'); }
  }

  if (zone.id === 'green') {
    score += 1; reasons.push('sable simple');
    if (covered && wind >= 10) { score += 6; reasons.push('passage possible'); }
    if (bright || calm) { score -= 8; reasons.push('peu de tenue'); }
  }

  score = Math.max(5, Math.min(98, Math.round(score)));
  return { ...zone, score, reasons: reasons.slice(0, 3) };
}

function lureAdvice(weather) {
  const t = weather?.temperature ?? 14;
  const wind = weather?.wind ?? 8;
  const cloud = weather?.cloud ?? 50;
  const pressure = weather?.pressure ?? 1015;

  if (t < 8) return 'Lent et près du fond. Gros shad, jerk suspending, pauses longues. Insister sur bois mort, souches et digue.';
  if (cloud < 25 && wind < 8 && pressure >= 1020) return 'Pêche précise. Passer près des obstacles, pas en plein milieu. Leurres naturels, pauses, angles rasants.';
  if (wind >= 15 && cloud > 45) return 'Pêche de réaction. Spinnerbait, chatterbait, jerkbait, shad vibrant sur bordures battues et herbiers.';
  if (t > 22) return 'Chercher ombre, herbiers et obstacles. Tôt ou tard, animations courtes, éviter de s’acharner en pleine eau chaude.';
  return 'Approche mixte. Commencer par les structures fortes, puis tester les bordures ventées et les herbiers actifs.';
}

function useWeather() {
  const [weather, setWeather] = useState(null);
  const [status, setStatus] = useState('loading');

  async function load() {
    setStatus('loading');
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${POND.latitude}&longitude=${POND.longitude}&current=temperature_2m,wind_speed_10m,surface_pressure,cloud_cover&wind_speed_unit=kmh&timezone=Europe%2FParis`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Météo indisponible');
      const data = await res.json();
      const c = data.current;
      setWeather({
        temperature: c.temperature_2m,
        wind: c.wind_speed_10m,
        pressure: c.surface_pressure,
        cloud: c.cloud_cover,
        time: c.time,
      });
      setStatus('ok');
    } catch (e) {
      setWeather({ temperature: 15, wind: 10, pressure: 1015, cloud: 50, time: 'mode secours' });
      setStatus('fallback');
    }
  }

  useEffect(() => { load(); }, []);
  return { weather, status, load };
}

function Metric({ icon, label, value }) {
  return (
    <div className="metric">
      <div className="metric-top"><span>{label}</span>{React.cloneElement(icon, { size: 16 })}</div>
      <strong>{value}</strong>
    </div>
  );
}

function PillButton({ active, onClick, children }) {
  return <button onClick={onClick} className={`pill ${active ? 'active' : ''}`}>{children}</button>;
}

function ZoneDot({ color }) {
  return <span className="zone-dot" style={{ background: color }} />;
}

export default function App() {
  const { weather, status, load } = useWeather();
  const [base, setBase] = useState('satellite');
  const [view, setView] = useState('spots');
  const [manual, setManual] = useState(Object.fromEntries(ZONES.map(z => [z.id, false])));
  const [opacity, setOpacity] = useState(0.7);
  const [zoom, setZoom] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showTools, setShowTools] = useState(false);

  const ranked = useMemo(() => ZONES.map(z => scoreZone(z, weather)).sort((a, b) => b.score - a.score), [weather]);
  const top = ranked.slice(0, 4);
  const topZone = ranked[0];
  const visibleZones = view === 'spots' ? top : ZONES.filter(z => manual[z.id]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mini">
          <Target size={21} />
          <div>
            <h1>Méouze Spot Finder</h1>
            <p>Brochet · météo · zones auto</p>
          </div>
        </div>
        <button className="refresh-mini" onClick={load} aria-label="Actualiser la météo">
          <RefreshCw size={16} />
          <span>Météo</span>
        </button>
      </header>

      <main className="layout">
        <section className="map-section">
          <article className="best-card">
            <div>
              <span className="eyebrow">Meilleur spot maintenant</span>
              <h2>{topZone?.longName ?? 'Analyse en cours'}</h2>
              <p>{topZone ? `${topZone.score}/100 · ${topZone.reasons.join(' · ')}` : ''}</p>
            </div>
            <ZoneDot color={topZone?.color ?? '#d9f99d'} />
          </article>

          <div className="map-card">
            <div className="map-strip">
              <span>{view === 'spots' ? 'Zones auto météo' : 'Couches libres'}</span>
              <span>{POND.latitude.toFixed(5)}, {POND.longitude.toFixed(5)}</span>
            </div>
            <div className="map-scroll">
              <div className="map-inner" style={{ transform: `scale(${zoom})` }}>
                <img className="base" src={BASES[base]} alt="fond de carte" />
                {visibleZones.map((z, idx) => (
                  <img
                    key={z.id}
                    className="overlay"
                    src={z.img}
                    alt={z.longName}
                    style={{
                      opacity: view === 'spots' ? Math.min(0.92, opacity + (0.18 - idx * 0.04)) : opacity,
                      filter: view === 'spots' && idx === 0 ? 'drop-shadow(0 0 14px white)' : 'none',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        <aside className="side-panel">
          <section className="card weather-card">
            <div className="card-title"><CloudSun size={18} /> Météo du plan d’eau</div>
            <div className="weather-grid">
              <Metric icon={<Thermometer />} label="Température" value={`${weather?.temperature ?? '—'} °C`} />
              <Metric icon={<Wind />} label="Vent" value={`${weather?.wind ?? '—'} km/h`} />
              <Metric icon={<Gauge />} label="Pression" value={`${weather?.pressure ?? '—'} hPa`} />
              <Metric icon={<Cloud />} label="Nuages" value={`${weather?.cloud ?? '—'} %`} />
            </div>
            <p className="muted">{status === 'fallback' ? 'API indisponible, calcul avec météo neutre.' : `Relevé ${weather?.time ?? ''}`}</p>
          </section>

          <section className="card controls-card">
            <div className="card-title"><Map size={18} /> Affichage</div>
            <div className="button-grid">
              <PillButton active={base === 'satellite'} onClick={() => setBase('satellite')}>Satellite</PillButton>
              <PillButton active={base === 'fonds'} onClick={() => setBase('fonds')}>Fonds</PillButton>
              <PillButton active={view === 'spots'} onClick={() => setView('spots')}>Spots auto</PillButton>
              <PillButton active={view === 'manual'} onClick={() => setView('manual')}>Couches</PillButton>
            </div>
            <label className="range-label">Opacité
              <input type="range" min="0.25" max="0.95" step="0.05" value={opacity} onChange={e => setOpacity(Number(e.target.value))} />
            </label>
            <label className="range-label">Zoom
              <input type="range" min="1" max="2.2" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} />
            </label>
          </section>

          {view === 'manual' && (
            <section className="card layers-card">
              <div className="card-title"><Layers size={18} /> Couches libres</div>
              <div className="layer-list">
                {ZONES.map(z => (
                  <label key={z.id} className="check-row">
                    <input type="checkbox" checked={manual[z.id]} onChange={e => setManual(m => ({ ...m, [z.id]: e.target.checked }))} />
                    <ZoneDot color={z.color} />
                    <span>{z.longName}</span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <section className="card advice-card">
            <div className="card-title"><Crosshair size={18} /> Conseil maintenant</div>
            <p>{lureAdvice(weather)}</p>
          </section>

          <section className="card rank-card desktop-rank">
            <div className="card-title"><Target size={18} /> Classement</div>
            {ranked.slice(0, 7).map((z, i) => (
              <div className="rank-row" key={z.id}>
                <b>{i + 1}</b>
                <ZoneDot color={z.color} />
                <div>
                  <strong>{z.longName}</strong>
                  <small>{z.score}/100 · {z.reasons.join(' · ')}</small>
                </div>
              </div>
            ))}
          </section>
        </aside>
      </main>

      <nav className="mobile-nav">
        <button className={base === 'satellite' ? 'active' : ''} onClick={() => setBase('satellite')}>Sat</button>
        <button className={base === 'fonds' ? 'active' : ''} onClick={() => setBase('fonds')}>Fonds</button>
        <button className={view === 'spots' ? 'active' : ''} onClick={() => setView('spots')}>Auto</button>
        <button className={view === 'manual' ? 'active' : ''} onClick={() => { setView('manual'); setShowTools(true); }}>Layers</button>
        <button onClick={() => setDrawerOpen(v => !v)}>{drawerOpen ? 'Fermer' : 'Score'}</button>
      </nav>

      <div className={`mobile-drawer ${drawerOpen ? 'open' : ''}`}>
        <button className="drawer-head" onClick={() => setDrawerOpen(v => !v)}>
          <div>
            <span className="eyebrow">Conseil</span>
            <strong>{topZone?.longName ?? 'Analyse en cours'}</strong>
          </div>
          {drawerOpen ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
        </button>
        <p className="drawer-advice">{lureAdvice(weather)}</p>
        <div className="mobile-rank-list">
          {ranked.slice(0, 6).map((z, i) => (
            <div className="mobile-rank" key={z.id}>
              <b>{i + 1}</b>
              <ZoneDot color={z.color} />
              <span>{z.name}</span>
              <em>{z.score}</em>
            </div>
          ))}
        </div>
      </div>

      <div className={`mobile-tools ${showTools ? 'open' : ''}`}>
        <button className="tools-head" onClick={() => setShowTools(false)}>Réglages <ChevronDown size={18} /></button>
        <div className="tool-row">
          <label>Opacité <input type="range" min="0.25" max="0.95" step="0.05" value={opacity} onChange={e => setOpacity(Number(e.target.value))} /></label>
          <label>Zoom <input type="range" min="1" max="2.2" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
        </div>
        {view === 'manual' && <div className="mobile-layer-list">
          {ZONES.map(z => (
            <label key={z.id}>
              <input type="checkbox" checked={manual[z.id]} onChange={e => setManual(m => ({ ...m, [z.id]: e.target.checked }))} />
              <ZoneDot color={z.color} />
              <span>{z.name}</span>
            </label>
          ))}
        </div>}
      </div>
    </div>
  );
}
