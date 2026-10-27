const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const root = path.join(__dirname, '..');
function loader(dependencies) {
    const cache = new Map();
    return function load(file) {
        file = path.normalize(file);
        if (cache.has(file)) return cache.get(file).exports;
        const module = { exports: {} }; cache.set(file, module);
        const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
        new Function('require', 'module', 'exports', code)(name => {
            if (name in dependencies) return dependencies[name];
            if (/\.(scss|svg)$/.test(name)) return {};
            if (name.startsWith('.')) {
                const target = path.join(path.dirname(file), name);
                return load([target + '.ts', target + '.tsx'].find(candidate => fs.existsSync(path.join(root, candidate))));
            }
            return require(name);
        }, module, module.exports);
        return module.exports;
    };
}
function find(node, predicate) {
    if (!React.isValidElement(node)) return null;
    if (predicate(node)) return node;
    for (const child of React.Children.toArray(node.props.children)) { const found = find(child, predicate); if (found) return found; }
    return null;
}
function mount(file, dependencies, initialProps = {}) {
    const states = [], previous = [], cleanups = [];
    let cursor = 0, scheduled = [], props = initialProps;
    const effect = (callback, deps) => {
        const index = cursor++;
        if (!previous[index] || deps.some((value, i) => !Object.is(value, previous[index][i]))) {
            previous[index] = deps;
            scheduled.push(() => { cleanups[index]?.(); cleanups[index] = callback(); });
        }
    };
    const Component = loader({ ...dependencies, react: { ...React, useEffect: effect, useLayoutEffect: effect,
        useState(initial) { const index = cursor++; if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial; return [states[index], value => { states[index] = typeof value === 'function' ? value(states[index]) : value; }]; },
    } })(file).default;
    const render = next => { if (next) props = next; cursor = 0; scheduled = []; return Component(props); };
    const flush = async () => { for (const run of scheduled) run(); await new Promise(setImmediate); return render(); };
    return { render, flush, async start() { render(); return flush(); }, close() { for (const cleanup of cleanups) cleanup?.(); } };
}
const base = 'components/shared/Authors/AuthorsList/';
const professions = [{ id: 1, name: 'Painter' }, { id: 3, name: 'Sculptor' }];

test('author checkboxes select multiple professions, remove one independently and reset to all', async () => {
    for (const language of ['ru', 'en', 'zh']) {
        let selected = [];
        const onChange = value => { selected = value; };
        const page = mount(base + 'components/AuthorFilter/AuthorFilter.tsx', {
            '../../../../../../hooks/useLanguage': { useLanguage: () => ({ language }) },
            '../../../../../../api/professions/main.api': { getAllProfessions: async () => professions },
        }, { activeProfessions: selected, onChange });
        let tree = await page.start();
        const input = id => find(tree, node => node.type === 'input' && node.props.id === id);
        assert.equal(input('profession-all').props.checked, true);
        input('profession-1').props.onChange({ target: { checked: true } });
        tree = page.render({ activeProfessions: selected, onChange });
        input('profession-3').props.onChange({ target: { checked: true } });
        tree = page.render({ activeProfessions: selected, onChange });
        assert.deepEqual(selected, [1, 3]);
        assert.equal(input('profession-1').props.checked, true);
        assert.equal(input('profession-3').props.checked, true);
        assert.equal(input('profession-all').props.checked, false);
        input('profession-1').props.onChange({ target: { checked: false } });
        tree = page.render({ activeProfessions: selected, onChange });
        assert.deepEqual(selected, [3]);
        input('profession-all').props.onChange();
        tree = page.render({ activeProfessions: selected, onChange });
        assert.deepEqual(selected, []);
        assert.equal(input('profession-all').props.checked, true);
        page.close();
    }
});

test('author pagination requests all selected professions on every page and cancels stale requests', async () => {
    const calls = [];
    const page = mount(base + 'AuthorsList.tsx', {
        '../../../../hooks/useLanguage': { useLanguage: () => ({ language: 'en' }) },
        './components/AuthorCard/AuthorCard': { default: () => null },
        '../../../../api/authors/main.api': { getModeratedAuthors: async (...args) => { calls.push(args); return { data: [{ id: 1 }], pagination: { totalPages: 3 } }; } },
    }, { professions: [1, 3] });
    let tree = await page.start();
    assert.deepEqual(calls[0].slice(0, 4), [1, 4, 'en', [1, 3]]);
    find(tree, node => node.type === 'button' && node.props.children === 2).props.onClick();
    page.render();
    tree = await page.flush();
    assert.deepEqual(calls[1].slice(0, 4), [2, 4, 'en', [1, 3]]);
    assert.equal(calls[0][4].aborted, true);
    page.close();
    assert.equal(calls[1][4].aborted, true);
});

test('route transitions reset scroll instantly while same-page anchors and repeated renders keep their position', async () => {
    const previousWindow = global.window;
    const calls = [];
    let location = { pathname: '/authors', search: '', hash: '' };
    global.window = { history: { scrollRestoration: 'auto' }, scrollTo: value => calls.push(value) };
    const page = mount('components/ui/ScrollToTop/ScrollToTop.tsx', { 'react-router-dom': { useLocation: () => location } });
    try {
        await page.start();
        assert.deepEqual(calls, [{ top: 0, left: 0, behavior: 'instant' }]);
        assert.equal(window.history.scrollRestoration, 'manual');
        page.render(); await page.flush();
        assert.equal(calls.length, 1);
        location = { pathname: '/profile', search: '?section=cart', hash: '' };
        page.render(); await page.flush();
        location = { ...location, search: '?section=purchases' };
        page.render(); await page.flush();
        assert.equal(calls.length, 3);
        location = { pathname: '/consultation', search: '', hash: '#consultation-request' };
        page.render(); await page.flush();
        assert.equal(calls.length, 3);
        page.close();
        assert.equal(window.history.scrollRestoration, 'auto');
    } finally { global.window = previousWindow; }
});
