import { useEffect, useState } from 'react'

const KEY = 'chkoba-state-v1'

const initial = {
  screen: 'home', // home | setup | game
  names: ['Team 1', 'Team 2'],
  target: 21,
  rounds: [], // [{ a, b }]
  history: [], // finished games: { names, totals, winner, date, rounds }
}

function load() {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return initial
  }
}

const totalsOf = (rounds) =>
  rounds.reduce((t, r) => [t[0] + r.a, t[1] + r.b], [0, 0])

// Winner: whoever reached the target with the strictly higher score.
function winnerOf(totals, target) {
  const [a, b] = totals
  if (Math.max(a, b) < target || a === b) return null
  return a > b ? 0 : 1
}

export default function App() {
  const [s, setS] = useState(load)
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(s)), [s])
  const update = (patch) => setS((prev) => ({ ...prev, ...patch }))

  if (s.screen === 'setup') return <Setup s={s} update={update} />
  if (s.screen === 'game') return <Game s={s} update={update} />
  return <Home s={s} update={update} />
}

function Home({ s, update }) {
  const inProgress = s.rounds.length > 0
  return (
    <div className="app center">
      <div className="logo">🂡</div>
      <h1>Chkoba</h1>
      <p className="muted">Score keeper</p>
      {inProgress && (
        <button className="btn primary big" onClick={() => update({ screen: 'game' })}>
          Continue game ({totalsOf(s.rounds).join(' – ')})
        </button>
      )}
      <button
        className={'btn big ' + (inProgress ? '' : 'primary')}
        onClick={() => update({ screen: 'setup' })}
      >
        Start new game
      </button>
      {s.history.length > 0 && <History history={s.history} update={update} />}
    </div>
  )
}

function Setup({ s, update }) {
  const [names, setNames] = useState(s.names)
  const [target, setTarget] = useState(s.target)
  const start = () =>
    update({
      screen: 'game',
      names: names.map((n, i) => n.trim() || `Team ${i + 1}`),
      target: Math.max(1, Number(target) || 21),
      rounds: [],
    })
  return (
    <div className="app">
      <header className="bar">
        <button className="link" onClick={() => update({ screen: 'home' })}>← Back</button>
        <h2>New game</h2>
        <span />
      </header>
      <div className="card">
        {[0, 1].map((i) => (
          <label key={i} className="field">
            <span>{i === 0 ? 'Team / Player 1' : 'Team / Player 2'}</span>
            <input
              value={names[i]}
              onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
            />
          </label>
        ))}
        <div className="field">
          <span>Play to</span>
          <div className="chips">
            {[11, 21, 31].map((t) => (
              <button
                key={t}
                className={'chip ' + (Number(target) === t ? 'on' : '')}
                onClick={() => setTarget(t)}
              >
                {t}
              </button>
            ))}
            <input
              className="small"
              type="number"
              inputMode="numeric"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          </div>
        </div>
      </div>
      <button className="btn primary big" onClick={start}>Start game</button>
    </div>
  )
}

function Game({ s, update }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [editing, setEditing] = useState(null) // round index
  const totals = totalsOf(s.rounds)
  const winner = winnerOf(totals, s.target)

  const submit = (e) => {
    e.preventDefault()
    if (a === '' && b === '') return
    const round = { a: Number(a) || 0, b: Number(b) || 0 }
    const rounds =
      editing === null
        ? [...s.rounds, round]
        : s.rounds.map((r, i) => (i === editing ? round : r))
    update({ rounds })
    setA('')
    setB('')
    setEditing(null)
  }

  const edit = (i) => {
    setEditing(i)
    setA(String(s.rounds[i].a))
    setB(String(s.rounds[i].b))
  }

  const remove = (i) => {
    if (!confirm(`Delete round ${i + 1}?`)) return
    update({ rounds: s.rounds.filter((_, j) => j !== i) })
    if (editing === i) {
      setEditing(null)
      setA('')
      setB('')
    }
  }

  const finish = () => {
    const entry = {
      names: s.names,
      totals,
      winner,
      target: s.target,
      rounds: s.rounds.length,
      date: new Date().toISOString(),
    }
    update({ history: [entry, ...s.history].slice(0, 50), rounds: [], screen: 'home' })
  }

  const quit = () => {
    if (s.rounds.length && !confirm('Abandon this game? Scores will be lost.')) return
    update({ rounds: [], screen: 'home' })
  }

  let running = [0, 0]

  return (
    <div className="app">
      <header className="bar">
        <button className="link" onClick={() => update({ screen: 'home' })}>← Home</button>
        <h2>Play to {s.target}</h2>
        <button className="link danger" onClick={quit}>Quit</button>
      </header>

      <div className="score">
        {[0, 1].map((i) => (
          <div key={i} className={'team ' + (winner === i ? 'win' : '') + (totals[i] > totals[1 - i] ? ' lead' : '')}>
            <div className="name">{s.names[i]}</div>
            <div className="total">{totals[i]}</div>
            <div className="progress">
              <div style={{ width: Math.min(100, (totals[i] / s.target) * 100) + '%' }} />
            </div>
          </div>
        ))}
      </div>

      {winner !== null ? (
        <div className="winner">
          🏆 <b>{s.names[winner]}</b> wins {totals[winner]} – {totals[1 - winner]}!
          <button className="btn primary" onClick={finish}>Save & finish</button>
        </div>
      ) : (
        <form className="card entry" onSubmit={submit}>
          <div className="entry-title">
            {editing === null ? `Round ${s.rounds.length + 1}` : `Editing round ${editing + 1}`}
          </div>
          <div className="entry-row">
            {[[a, setA], [b, setB]].map(([v, set], i) => (
              <label key={i}>
                <span>{s.names[i]}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="0"
                  value={v}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
            ))}
          </div>
          <div className="entry-actions">
            {editing !== null && (
              <button type="button" className="btn" onClick={() => { setEditing(null); setA(''); setB('') }}>
                Cancel
              </button>
            )}
            <button className="btn primary">{editing === null ? 'Add round' : 'Save'}</button>
          </div>
        </form>
      )}

      {s.rounds.length > 0 && (
        <table className="rounds">
          <thead>
            <tr>
              <th>#</th>
              <th>{s.names[0]}</th>
              <th>{s.names[1]}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {s.rounds.map((r, i) => {
              running = [running[0] + r.a, running[1] + r.b]
              return (
                <tr key={i} className={editing === i ? 'editing' : ''}>
                  <td>{i + 1}</td>
                  <td>+{r.a} <small>({running[0]})</small></td>
                  <td>+{r.b} <small>({running[1]})</small></td>
                  <td className="actions">
                    <button className="icon" onClick={() => edit(i)} title="Edit">✎</button>
                    <button className="icon" onClick={() => remove(i)} title="Delete">✕</button>
                  </td>
                </tr>
              )
            }).reverse()}
          </tbody>
        </table>
      )}
    </div>
  )
}

function History({ history, update }) {
  const clear = () => confirm('Clear all game history?') && update({ history: [] })
  const wins = {}
  history.forEach((g) => {
    if (g.winner !== null) wins[g.names[g.winner]] = (wins[g.names[g.winner]] || 0) + 1
  })
  return (
    <div className="history">
      <div className="history-head">
        <h3>Past games</h3>
        <button className="link danger" onClick={clear}>Clear</button>
      </div>
      <div className="wins">
        {Object.entries(wins).map(([n, w]) => (
          <span key={n} className="chip on">{n}: {w} win{w > 1 ? 's' : ''}</span>
        ))}
      </div>
      {history.map((g, i) => (
        <div key={i} className="hist-row">
          <span className={g.winner === 0 ? 'b' : ''}>{g.names[0]}</span>
          <span className="hs">{g.totals[0]} – {g.totals[1]}</span>
          <span className={g.winner === 1 ? 'b' : ''}>{g.names[1]}</span>
          <small>{new Date(g.date).toLocaleDateString()} · {g.rounds} rds</small>
        </div>
      ))}
    </div>
  )
}
