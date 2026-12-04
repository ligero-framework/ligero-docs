import React, {useEffect, useRef, useState} from 'react';
import {MODES, RUNS} from './data';

export default function BenchmarkRace() {
  const [run, setRun] = useState('dev');
  const [mode, setMode] = useState('startup');
  const [failed, setFailed] = useState(false);
  const host = useRef(null);
  const race = useRef(null);
  const values = useRef([]);
  const {rows} = RUNS[run];

  useEffect(() => {
    let cancelled = false;
    // Loaded on demand: three.js needs a browser and only this page uses it.
    import('./scene')
      .then(({createRace}) => {
        if (cancelled) return;
        race.current = createRace(host.current, mode, rows, rows.map(MODES[mode].seconds), (progress) =>
          progress.forEach((p, i) => {
            if (values.current[i]) values.current[i].textContent = MODES[mode].value(rows[i], p);
          }),
        );
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      race.current?.dispose();
      race.current = null;
    };
  }, [rows, mode]);

  return (
    <div className="margin-bottom--lg">
      <div className="button-group margin-bottom--sm">
        {Object.entries(MODES).map(([key, {label}]) => (
          <button
            key={key}
            type="button"
            className={`button button--sm button--${mode === key ? 'primary' : 'secondary'}`}
            onClick={() => setMode(key)}>
            {label}
          </button>
        ))}
      </div>
      <p>
        <select aria-label="Benchmark run" value={run} onChange={(e) => setRun(e.target.value)}>
          {Object.entries(RUNS).map(([key, {label}]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>{' '}
        <button type="button" className="button button--sm button--outline button--primary" onClick={() => race.current?.replay()}>
          Replay
        </button>
      </p>
      <p>{MODES[mode].note} Drag to rotate.</p>
      {failed ? <p>The 3D view needs WebGL. The numbers are listed below.</p> : <div ref={host} />}
      <ul>
        {rows.map((row, i) => (
          <li key={`${run}-${mode}-${row[0]}`}>
            {row[0]}: <strong ref={(el) => (values.current[i] = el)}>{MODES[mode].value(row, 1)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
