import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const api = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const today = () => new Date().toISOString().slice(0, 10);

const blank = () => ({
    title: '',
    type: 'expense',
    category: 'Food',
    amount: '',
    date: today()
});

const money = n => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
}).format(n);

const colors = [
    '#c99ab9',
    '#947baf',
    '#e1b7b0',
    '#797fba',
    '#b8a5d1',
    '#886b80',
    '#d9c9df'
];

function ThemeToggle({ theme, onToggle }) {
    const light = theme === 'light';
    const label = light ? 'Switch to dark mode' : 'Switch to light mode';
    return (
        <button type="button" className="theme-toggle" onClick={onToggle}
            aria-label={label} title={label}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {light ? <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z" /> : <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                </>}
            </svg>
        </button>
    );
}

function App() {
    const [theme, setTheme] = useState(() =>
        localStorage.getItem('finora-theme') === 'light' ? 'light' : 'dark'
    );
    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        localStorage.setItem('finora-theme', theme);
    }, [theme]);
    const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');
    const [token, T] = useState(localStorage.getItem('token') || '');
    const [name, N] = useState(localStorage.getItem('name') || '');
    const [signup, S] = useState(false);
    const [auth, A] = useState({
        name: '',
        email: '',
        password: ''
    });

    const [error, E] = useState('');
    const [rows, R] = useState([]);
    const [budgets, B] = useState([]);
    const [month, M] = useState(today().slice(0, 7));
    const [budget, U] = useState('');
    const [form, F] = useState(blank);
    const [edit, I] = useState(null);
    const [search, Q] = useState('');
    const [modal, setModal] = useState(false);
    const [active, setActive] = useState('overview');
    const [calendarOpen, setCalendarOpen] = useState(false);
const [calendarYear, setCalendarYear] = useState(
    Number(today().slice(0, 4))
);

const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr',
    'May', 'Jun', 'Jul', 'Aug',
    'Sep', 'Oct', 'Nov', 'Dec'
];

    async function call(path, method = 'GET', body) {
        const response = await fetch(api + path, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + token
            },
            ...(body ? {
                body: JSON.stringify(body)
            } : {})
        });

        const data = await response.json();

        if (!response.ok) {
            throw Error(data.message || 'Request failed');
        }

        return data;
    }

    async function run(fn) {
        E('');

        try {
            await fn();
        } catch (e) {
            E(e.message);
        }
    }

    async function load() {
        const [r, b] = await Promise.all([
            call('/transactions'),
            call('/budgets')
        ]);

        R(r);
        B(b);
    }

    useEffect(() => {
        if (token) run(load);
    }, [token]);

    function logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('name');

        T('');
        N('');
        R([]);
        B([]);
        F(blank());
        I(null);
        E('');
        Q('');
        U('');
        A({ name: '', email: '', password: '' });
        setModal(false);
        setActive('overview');
    }

    const current = rows.filter(r =>
        r.date.startsWith(month)
    );

    const income = current
        .filter(r => r.type === 'income')
        .reduce((s, r) => s + Number(r.amount), 0);

    const expense = current
        .filter(r => r.type === 'expense')
        .reduce((s, r) => s + Number(r.amount), 0);

    const balance = income - expense;

    const limit = budgets.find(
        b => b.month === month
    )?.amount;

    const groups = {};

    current
        .filter(r => r.type === 'expense')
        .forEach(r => {
            groups[r.category] =
                (groups[r.category] || 0) + Number(r.amount);
        });

    const categories = Object.entries(groups);

    const shown = current.filter(r =>
        (r.title + ' ' + r.category + ' ' + r.type)
            .toLowerCase()
            .includes(search.toLowerCase())
    );

    const budgetPercent = limit > 0
        ? Math.round(expense / limit * 100)
        : 0;

    let offset = 0;

    const donut = categories.map(([key, value], index) => {
        const start = offset;

        offset += expense > 0
            ? value / expense * 100
            : 0;

        return `${colors[index % colors.length]} ${start}% ${offset}%`;
    }).join(', ');

    const [year, monthNumber] = month.split('-').map(Number);

    const days = new Date(year, monthNumber, 0).getDate();

    let runningBalance = 0;

    const daily = Array.from({ length: days }, (_, index) => {
        const date = month + '-' +
            String(index + 1).padStart(2, '0');

        current
            .filter(r => r.date.slice(0, 10) === date)
            .forEach(r => {
                runningBalance += r.type === 'income'
                    ? Number(r.amount)
                    : -Number(r.amount);
            });

        return runningBalance;
    });

    const chartMax = Math.max(0, ...daily);
    const chartMin = Math.min(0, ...daily);
    const chartRange = chartMax - chartMin || 1;

    const points = daily.map((value, index) => {
        const x = 35 + index / Math.max(days - 1, 1) * 630;

        const y = 175 -
            (value - chartMin) / chartRange * 145;

        return `${x},${y}`;
    }).join(' ');

    function csv() {
        const cell = value =>
            '"' + String(value)
                .replace(/^[=+@-]/, "'$&")
                .replaceAll('"', '""') + '"';

        const data = [
            ['Title', 'Type', 'Category', 'Amount', 'Date'],
            ...shown.map(r => [
                r.title,
                r.type,
                r.category,
                r.amount,
                r.date
            ])
        ].map(r => r.map(cell).join(',')).join('\n');

        const url = URL.createObjectURL(
            new Blob([data], { type: 'text/csv' })
        );

        const a = document.createElement('a');

        a.href = url;
        a.download = 'finora-' + month + '.csv';
        a.click();

        URL.revokeObjectURL(url);
    }

    function navigate(id) {
        setActive(id);

        document.getElementById(id)?.scrollIntoView({
            behavior: 'smooth'
        });
    }

    function openTransaction() {
        I(null);
        F(blank());
        E('');
        setModal(true);
    }

    function closeTransaction() {
        setModal(false);
        I(null);
        F(blank());
        E('');
    }

    if (!token) return (
        <main className="auth">

            <div className="auth-decoration"></div>

            <section className="auth-card">
                <ThemeToggle theme={theme} onToggle={toggleTheme} />

                <div className="brand">
                    <span className="brand-icon">✳</span>
                    finora.
                </div>

                <div className="eyebrow">
                    PERSONAL FINANCE, REDEFINED
                </div>

                <h1>
                    {signup ? 'Create your account.' : 'Welcome back.'}
                </h1>

                <p>
                    A little clarity goes a long way.
                </p>

                <form onSubmit={e => {
                    e.preventDefault();

                    run(async () => {
                        const d = await call(
                            signup ? '/signup' : '/login',
                            'POST',
                            auth
                        );

                        if (signup) {
                            S(false);
                            return;
                        }

                        localStorage.setItem('token', d.token);
                        localStorage.setItem('name', d.name);

                        T(d.token);
                        N(d.name);
                    });
                }}>

                    {signup && (
                        <input
                            required
                            placeholder="Full name"
                            value={auth.name}
                            onChange={e => A({
                                ...auth,
                                name: e.target.value
                            })}
                        />
                    )}

                    <input
                        type="email"
                        required
                        placeholder="Email address"
                        value={auth.email}
                        onChange={e => A({
                            ...auth,
                            email: e.target.value
                        })}
                    />

                    <input
                        type="password"
                        required
                        minLength={8}
                        placeholder="Password"
                        value={auth.password}
                        onChange={e => A({
                            ...auth,
                            password: e.target.value
                        })}
                    />

                    <button className="primary">
                        {signup ? 'Create account' : 'Sign in'} →
                    </button>

                </form>

                {error && <p className="error">{error}</p>}

                <button
                    className="text-button"
                    onClick={() => {
                        S(!signup);
                        E('');
                    }}
                >
                    {signup
                        ? 'Already registered? Sign in'
                        : 'New to Finora? Create an account'}
                </button>

            </section>

        </main>
    );

    return (
        <div className="app-layout">

            <aside className="sidebar">

                <div className="brand">
                    <span className="brand-icon">✳</span>
                    finora.
                </div>

                <div className="workspace">
                    PERSONAL WORKSPACE
                </div>

                <nav>

                    <button
                        className={active === 'overview' ? 'active' : ''}
                        onClick={() => navigate('overview')}
                    >
                        <span>◈</span> Dashboard
                    </button>

                    <button
                        className={active === 'transactions' ? 'active' : ''}
                        onClick={() => navigate('transactions')}
                    >
                        <span>⇄</span> Transactions
                    </button>

                    <button
                        className={active === 'analytics' ? 'active' : ''}
                        onClick={() => navigate('analytics')}
                    >
                        <span>◎</span> Analytics
                    </button>

                    <button
                        className={active === 'budget' ? 'active' : ''}
                        onClick={() => navigate('budget')}
                    >
                        <span>▤</span> Monthly budget
                    </button>

                    <button onClick={csv}>
                        <span>↓</span> Export report
                    </button>

                </nav>

                <div className="sidebar-bottom">

                    <div className="sidebar-note">
                        <span>✳</span>
                        <h4>Money, in focus.</h4>
                        <p>Build better financial habits, one day at a time.</p>
                    </div>

                    <button
                        className="logout"
                        onClick={logout}
                    >
                        ↪ &nbsp; Log out
                    </button>

                </div>

            </aside>

            <main className="dashboard" id="overview">

                <header className="topbar">

                    <div>
                        <div className="eyebrow">
                            YOUR FINANCIAL SPACE
                        </div>

                        <h1>
                            Welcome, <span>{name.split(' ')[0]}.</span>
                        </h1>

                        <p>Here's what's happening with your money.</p>
                    </div>

                    <div className="profile">
                        <ThemeToggle theme={theme} onToggle={toggleTheme} />
                        <div className="avatar">
                            {name.charAt(0).toUpperCase()}
                        </div>

                        <div>
                            <strong>{name}</strong>
                            <small>Personal account</small>
                        </div>
                    </div>

                </header>

                <div className="actionbar">

                    <div className="overview-label">
                        Financial overview
                    </div>

                    <div className="actions">

                        <div className="month-picker">

    <button
        type="button"
        className="month-trigger"
        aria-expanded={calendarOpen}
        onClick={() => {
            setCalendarYear(Number(month.slice(0, 4)));
            setCalendarOpen(!calendarOpen);
        }}
    >
        <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
        >
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>

        {new Date(month + '-01T00:00:00').toLocaleDateString(
            'en-US',
            { month: 'long', year: 'numeric' }
        )}

        <span className="month-chevron">⌄</span>
    </button>

    {calendarOpen && (
        <>
            <div
                className="calendar-backdrop"
                onClick={() => setCalendarOpen(false)}
            />

            <div className="calendar-popup">

                <div className="calendar-caption">
                    REPORT PERIOD
                </div>

                <div className="calendar-header">

                    <button
                        type="button"
                        aria-label="Previous year"
                        onClick={() => setCalendarYear(y => y - 1)}
                    >
                        ‹
                    </button>

                    <strong>{calendarYear}</strong>

                    <button
                        type="button"
                        aria-label="Next year"
                        onClick={() => setCalendarYear(y => y + 1)}
                    >
                        ›
                    </button>

                </div>

                <div className="calendar-months">

                    {monthNames.map((label, index) => {
                        const value = calendarYear + '-' +
                            String(index + 1).padStart(2, '0');

                        return (
                            <button
                                type="button"
                                key={label}
                                className={
                                    month === value ? 'selected' : ''
                                }
                                onClick={() => {
                                    M(value);
                                    setCalendarOpen(false);
                                }}
                            >
                                {label}
                            </button>
                        );
                    })}

                </div>

                <div className="calendar-footer">

                    <button
                        type="button"
                        onClick={() => setCalendarOpen(false)}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="current-month"
                        onClick={() => {
                            M(today().slice(0, 7));
                            setCalendarOpen(false);
                        }}
                    >
                        This month
                    </button>

                </div>

            </div>
        </>
    )}

</div>

                        <button
                            className="primary"
                            onClick={openTransaction}
                        >
                            + New transaction
                        </button>

                    </div>

                </div>

                {error && !modal && (
                    <p className="error">{error}</p>
                )}

                <div className="stats-grid">

                    <section className="card balance-card">

                        <div className="card-top">
                            <span>Total balance</span>
                            <span className="mini-icon">◈</span>
                        </div>

                        <h2>{money(balance)}</h2>

                        <div className="balance-bottom">
                            <span>FINORA PERSONAL</span>
                            <span>✳</span>
                        </div>

                    </section>

                    <section className="card stat-card">

                        <div className="card-top">
                            <span>Total income</span>
                            <span className="mini-icon">↗</span>
                        </div>

                        <h2>{money(income)}</h2>

                        <div className="stat-caption">
                            {current.filter(r => r.type === 'income').length}
                            {' income transactions'}
                        </div>

                        <div className="stat-track">
                            <div style={{
                                width: `${income + expense > 0
                                    ? income / (income + expense) * 100
                                    : 0}%`
                            }} />
                        </div>

                    </section>

                    <section className="card stat-card">

                        <div className="card-top">
                            <span>Total expenses</span>
                            <span className="mini-icon">↘</span>
                        </div>

                        <h2>{money(expense)}</h2>

                        <div className="stat-caption">
                            {current.filter(r => r.type === 'expense').length}
                            {' expense transactions'}
                        </div>

                        <div className="stat-track expense-track">
                            <div style={{
                                width: `${income + expense > 0
                                    ? expense / (income + expense) * 100
                                    : 0}%`
                            }} />
                        </div>

                    </section>

                </div>

                <div className="analytics-grid" id="analytics">

                    <section className="card chart-card">

                        <div className="section-heading">
                            <div>
                                <h3>Financial performance</h3>
                                <p>Your cumulative monthly balance</p>
                            </div>

                            <span className="pill">This month</span>
                        </div>

                        <div className="chart-summary">
                            {money(balance)}
                        </div>

                        <svg
                            viewBox="0 0 700 210"
                            className="area-chart"
                            role="img"
                            aria-label="Daily cumulative balance chart"
                        >

                            <defs>
                                <linearGradient
                                    id="chartFill"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="0%"
                                        stopColor="var(--chart-line)"
                                        stopOpacity=".38"
                                    />
                                    <stop
                                        offset="100%"
                                        stopColor="var(--chart-line)"
                                        stopOpacity="0"
                                    />
                                </linearGradient>
                            </defs>

                            {[30, 65, 100, 135, 175].map(y => (
                                <line
                                    key={y}
                                    x1="35"
                                    y1={y}
                                    x2="665"
                                    y2={y}
                                    stroke="var(--chart-grid)"
                                    strokeDasharray="4 5"
                                />
                            ))}

                            <polygon
                                points={`35,175 ${points} 665,175`}
                                fill="url(#chartFill)"
                            />

                            <polyline
                                points={points}
                                fill="none"
                                stroke="var(--chart-line)"
                                strokeWidth="2.5"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />

                            {[1, 5, 10, 15, 20, 25, days].map(
                                (day, index) => (
                                    <text
                                        key={index}
                                        x={35 + (day - 1) / (days - 1) * 630}
                                        y="201"
                                        textAnchor="middle"
                                        fill="var(--chart-label)"
                                        fontSize="10"
                                    >
                                        {day}
                                    </text>
                                )
                            )}

                        </svg>

                    </section>

                    <section className="card spending-card">

                        <div className="section-heading">
                            <div>
                                <h3>Spending breakdown</h3>
                                <p>Expenses by category</p>
                            </div>
                        </div>

                        <div
                            className="donut"
                            style={{
                                background: expense > 0
                                    ? `conic-gradient(${donut})`
                                    : 'var(--donut-empty)'
                            }}
                        >

                            <div className="donut-center">
                                <small>Total spent</small>
                                <strong>{money(expense)}</strong>
                            </div>

                        </div>

                        <div className="legend">

                            {categories.length ? (
                                categories.map(([key, value], index) => (
                                    <div
                                        className="legend-row"
                                        key={key}
                                    >

                                        <span>
                                            <i style={{
                                                background: colors[
                                                    index % colors.length
                                                ]
                                            }} />
                                            {key}
                                        </span>

                                        <strong>
                                            {Math.round(value / expense * 100)}%
                                        </strong>

                                    </div>
                                ))
                            ) : (
                                <p>No expenses recorded.</p>
                            )}

                        </div>

                    </section>

                </div>

                <div className="bottom-grid">

                    <section
                        className="card budget-card"
                        id="budget"
                    >

                        <div className="section-heading">
                            <div>
                                <h3>Monthly budget</h3>
                                <p>Stay in control of your spending.</p>
                            </div>

                            <span className="mini-icon">▤</span>
                        </div>

                        <div className="budget-value">
                            {limit === undefined
                                ? 'Not set'
                                : money(limit)}
                        </div>

                        <div className="budget-info">
                            <span>{money(expense)} spent</span>
                            <span>{budgetPercent}%</span>
                        </div>

                        <progress
                            max={limit || 1}
                            value={Math.min(expense, limit || 1)}
                        />

                        {limit !== undefined && (
                            <p className="remaining">
                                {money(limit - expense)} remaining
                            </p>
                        )}

                        {limit !== undefined && expense >= limit && (
                            <p className="error">
                                Budget limit reached or exceeded.
                            </p>
                        )}

                        <form onSubmit={e => {
                            e.preventDefault();

                            run(async () => {
                                await call(
                                    '/budgets/' + month,
                                    'PUT',
                                    { amount: Number(budget) }
                                );

                                U('');
                                await load();
                            });
                        }}>

                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                placeholder="Set monthly budget"
                                value={budget}
                                onChange={e => U(e.target.value)}
                            />

                            <button className="primary">
                                Save budget
                            </button>

                        </form>

                    </section>

                    <section
                        className="card transactions-card"
                        id="transactions"
                    >

                        <div className="section-heading">

                            <div>
                                <h3>Recent transactions</h3>
                                <p>{shown.length} transactions this month</p>
                            </div>

                            <button
                                className="secondary"
                                onClick={csv}
                            >
                                ↓ Export
                            </button>

                        </div>

                        <input
                            className="search"
                            placeholder="⌕  Search transactions"
                            value={search}
                            onChange={e => Q(e.target.value)}
                        />

                        <div className="table-wrapper">

                            <table>

                                <thead>
                                    <tr>
                                        <th>Transaction</th>
                                        <th>Category</th>
                                        <th>Date</th>
                                        <th>Amount</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {shown.map(r => (
                                        <tr key={r._id}>

                                            <td>
                                                <div className="transaction-name">

                                                    <span className="transaction-icon">
                                                        {r.type === 'income'
                                                            ? '↗'
                                                            : '↘'}
                                                    </span>

                                                    <strong>{r.title}</strong>

                                                </div>
                                            </td>

                                            <td>{r.category}</td>
                                            <td>{r.date.slice(0, 10)}</td>

                                            <td className={
                                                r.type === 'income'
                                                    ? 'income-text'
                                                    : 'expense-text'
                                            }>
                                                {r.type === 'income' ? '+' : '−'}
                                                {money(r.amount)}
                                            </td>

                                            <td>

                                                <div className="row-actions">

                                                    <button
                                                        className="icon-button"
                                                        title="Edit"
                                                        aria-label="Edit transaction"
                                                        onClick={() => {
                                                            I(r._id);
                                                            F({
                                                                ...r,
                                                                date: r.date.slice(0, 10)
                                                            });
                                                            E('');
                                                            setModal(true);
                                                        }}
                                                    >
                                                        ✎
                                                    </button>

                                                    <button
                                                        className="icon-button delete"
                                                        title="Delete"
                                                        aria-label="Delete transaction"
                                                        onClick={() => {
                                                            if (confirm('Delete transaction?')) {
                                                                run(async () => {
                                                                    await call(
                                                                        '/transactions/' + r._id,
                                                                        'DELETE'
                                                                    );

                                                                    await load();
                                                                });
                                                            }
                                                        }}
                                                    >
                                                        ×
                                                    </button>

                                                </div>

                                            </td>

                                        </tr>
                                    ))}

                                </tbody>

                            </table>

                            {!shown.length && (
                                <div className="empty">
                                    <span>◎</span>
                                    <p>No transactions found.</p>

                                    <button
                                        className="secondary"
                                        onClick={openTransaction}
                                    >
                                        Add a transaction
                                    </button>
                                </div>
                            )}

                        </div>

                    </section>

                </div>

                <footer>
                    finora. — A clearer view of your finances.
                </footer>

            </main>

            {modal && (

                <div
                    className="modal-overlay"
                    onClick={closeTransaction}
                >

                    <section
                        className="modal"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Transaction form"
                        onClick={e => e.stopPropagation()}
                    >

                        <div className="section-heading">

                            <div>
                                <h2>
                                    {edit
                                        ? 'Edit transaction'
                                        : 'New transaction'}
                                </h2>

                                <p>Keep track of your money.</p>
                            </div>

                            <button
                                className="icon-button"
                                onClick={closeTransaction}
                            >
                                ×
                            </button>

                        </div>

                        {error && (
                            <p className="error">{error}</p>
                        )}

                        <form onSubmit={e => {
                            e.preventDefault();

                            run(async () => {
                                await call(
                                    '/transactions' + (edit ? '/' + edit : ''),
                                    edit ? 'PUT' : 'POST',
                                    form
                                );

                                await load();
                                closeTransaction();
                            });
                        }}>

                            <label>Description</label>

                            <input
                                required
                                placeholder="e.g. Monthly salary"
                                value={form.title}
                                onChange={e => F({
                                    ...form,
                                    title: e.target.value
                                })}
                            />

                            <label>Transaction type</label>

                            <select
                                value={form.type}
                                onChange={e => F({
                                    ...form,
                                    type: e.target.value,
                                    category: e.target.value === 'income'
                                        ? 'Salary'
                                        : 'Food'
                                })}
                            >
                                <option value="expense">Expense</option>
                                <option value="income">Income</option>
                            </select>

                            <label>Category</label>

                            <select
                                value={form.category}
                                onChange={e => F({
                                    ...form,
                                    category: e.target.value
                                })}
                            >
                                {(form.type === 'income'
                                    ? ['Salary', 'Freelance', 'Gift', 'Other']
                                    : [
                                        'Food',
                                        'Travel',
                                        'Shopping',
                                        'Bills',
                                        'Education',
                                        'Health',
                                        'Other'
                                    ]
                                ).map(c => (
                                    <option key={c}>{c}</option>
                                ))}
                            </select>

                            <label>Amount (₹)</label>

                            <input
                                required
                                type="number"
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                value={form.amount}
                                onChange={e => F({
                                    ...form,
                                    amount: e.target.value
                                })}
                            />

                            <label>Date</label>

                            <input
                                required
                                type="date"
                                value={form.date}
                                onChange={e => F({
                                    ...form,
                                    date: e.target.value
                                })}
                            />

                            <button className="primary">
                                {edit
                                    ? 'Save changes'
                                    : 'Add transaction'}
                            </button>

                        </form>

                    </section>

                </div>

            )}

        </div>
    );
}

createRoot(document.getElementById('root')).render(<App />);
