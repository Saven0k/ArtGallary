const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const root = path.join(__dirname, '..');

function loader(dependencies = {}) {
    const cache = new Map();
    return function load(file) {
        if (cache.has(file)) return cache.get(file).exports;
        const module = { exports: {} }; cache.set(file, module);
        const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
        new Function('require', 'module', 'exports', code)(name => {
            if (name in dependencies) return dependencies[name];
            if (name.endsWith('.scss')) return {};
            if (name.startsWith('.')) {
                const target = path.join(path.dirname(file), name);
                return load([target + '.ts', target + '.tsx'].find(candidate => fs.existsSync(path.join(root, candidate))));
            }
            return require(name);
        }, module, module.exports);
        return module.exports;
    };
}
const apiFile = 'api/announcements/main.api.ts';
const text = value => ({ ru: value, en: `English ${value}`, zh: `中文 ${value}` });
const payload = { title: text('Title'), body: text('Body'), buttonLabel: text('Go'), imageUrl: '', actionUrl: '/arts', fields: [{ id: 'field_name', type: 'text', required: true, label: text('Name'), options: [] }, { id: 'field_number', type: 'number', required: false, label: text('Number'), options: [] }, { id: 'field_choice', type: 'radio', required: true, label: text('Choice'), options: [{ value: 'option_yes', label: text('Yes') }, { value: 'option_no', label: text('No') }] }] };
const item = { id: 12, kind: 'form', payload, expiresAt: '2099-01-01T00:00:00.000Z' };
const html = tree => renderToStaticMarkup(React.createElement(MemoryRouter, null, tree));
function find(node, predicate) {
    if (!React.isValidElement(node)) return null;
    if (predicate(node)) return node;
    for (const child of React.Children.toArray(node.props.children)) { const found = find(child, predicate); if (found) return found; }
    return null;
}
function screen(api, props = {}) {
    const states = []; let cursor = 0;
    const load = loader({ '../../../api/announcements/main.api': api, react: { ...React, useEffect() {}, useRef(initial) { const key = cursor++; states[key] ??= { current: initial }; return states[key]; }, useState(initial) { const key = cursor++; if (!(key in states)) states[key] = initial; return [states[key], value => { states[key] = typeof value === 'function' ? value(states[key]) : value; }]; } } });
    const Card = load('components/shared/Announcements/AnnouncementCard.tsx').default;
    return () => { cursor = 0; return Card({ announcement: item, language: 'en', ...props }); };
}

test('announcement APIs preserve editorial translations, cancellation and server-derived recipient identity', async () => {
    const calls = [];
    const load = loader({ '../main.api': { BASE_URL_API: 'https://gallery.test/api' }, '../request': { apiFetch: async (url, init) => { calls.push({ url, init }); return new Response('null'); } } });
    const api = load(apiFile);
    const signal = new AbortController().signal;
    await api.claimAnnouncement(signal);
    await api.respondToAnnouncement(12, 'submitted', { field_name: 'Anna' }, signal);
    assert.match(calls[0].url, /\/announcements\/next\?original=true$/);
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.signal, signal);
    assert.deepEqual(JSON.parse(calls[1].init.body), { status: 'submitted', answers: { field_name: 'Anna' } });
    assert.equal(calls[1].init.signal, signal);
    await api.getAnnouncementResponses(12, 2, signal);
    assert.match(calls[2].url, /\/12\/responses\?page=2&limit=20&original=true$/);
    await api.createAnnouncement('form', 24, payload);
    assert.ok(calls[3].init.body instanceof FormData);
    assert.deepEqual(JSON.parse(calls[3].init.body.get('payload')), payload);
});

test('announcement links reject script, protocol-relative and control-character URLs', () => {
    const { isAnnouncementUrl } = loader({ '../main.api': {}, '../request': {} })(apiFile);
    for (const value of ['javascript:alert(1)', 'data:text/html,test', '//evil.test', '/\\evil.test', '/a\u0000b', 'https://user:pass@example.com', 'http://example.com']) assert.equal(isAnnouncementUrl(value), false, value);
    for (const value of ['/arts', '/profile?section=personal', 'https://example.com/art']) assert.equal(isAnnouncementUrl(value), true, value);
});

test('cards render translated accessible fields, escape administrator text and keep participation optional', () => {
    const load = loader({ '../main.api': {}, '../request': {} });
    const api = load(apiFile);
    for (const language of ['ru', 'en', 'zh']) {
        const render = screen(api, { language, announcement: { ...item, payload: { ...payload, title: text('<script>alert(1)</script>'), actionUrl: 'javascript:alert(1)' } } });
        const markup = html(render());
        const t = load('components/shared/Announcements/lang.ts').announcementTranslations[language];
        assert.ok(markup.includes(t.skip));
        assert.ok(markup.includes(t.optional));
        assert.match(markup, /type="radio"/);
        assert.match(markup, /type="number"/);
        assert.match(markup, /&lt;script&gt;/);
        assert.doesNotMatch(markup, /href="javascript:/);
        assert.match(markup, /required=""/);
    }
});

test('sending normalizes numbers, prevents duplicate clicks and closes a saved response without dismissing it', async () => {
    let finish; const calls = [], closed = [];
    const api = loader({ '../main.api': {}, '../request': {} })(apiFile);
    const render = screen({ ...api, respondToAnnouncement: (...args) => { calls.push(args); return new Promise(resolve => { finish = resolve; }); } }, { onClose: saved => closed.push(saved) });
    let tree = render();
    for (const [name, value] of [['field_name', ' Anna '], ['field_number', '0']]) { find(tree, node => node.type === 'input' && node.props.name === name).props.onChange({ target: { value } }); tree = render(); }
    find(tree, node => node.type === 'input' && node.props.value === 'option_yes').props.onChange(); tree = render();
    const event = { preventDefault() {} };
    find(tree, node => node.type === 'form').props.onSubmit(event);
    tree = render(); find(tree, node => node.type === 'form').props.onSubmit(event);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].slice(0, 3), [12, 'submitted', { field_name: 'Anna', field_number: 0, field_choice: 'option_yes' }]);
    finish({ status: 'submitted' }); await new Promise(setImmediate); tree = render();
    assert.match(html(tree), /Your response has been saved/);
    find(tree, node => node.type === 'button' && node.props.children === 'Got it').props.onClick();
    assert.deepEqual(closed, [true]);
});

test('submission failure preserves answers and preview never sends data', async () => {
    const api = loader({ '../main.api': {}, '../request': {} })(apiFile);
    let calls = 0;
    const render = screen({ ...api, respondToAnnouncement: () => { calls++; return Promise.reject(new api.AnnouncementError(500)); } });
    let tree = render(); find(tree, node => node.type === 'input' && node.props.name === 'field_name').props.onChange({ target: { value: 'Anna' } }); tree = render();
    find(tree, node => node.type === 'form').props.onSubmit({ preventDefault() {} }); await new Promise(setImmediate); tree = render();
    assert.match(html(tree), /Could not save/);
    assert.equal(find(tree, node => node.type === 'input' && node.props.name === 'field_name').props.value, 'Anna');
    const preview = screen({ ...api, respondToAnnouncement: () => { calls++; } }, { preview: true });
    find(preview(), node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(calls, 1);
});

test('announcement administration is hidden from every non-administrator role', () => {
    const { ADMIN_SECTIONS } = loader()('pages/admin/lang.ts');
    assert.deepEqual(ADMIN_SECTIONS.find(section => section.id === 'announcements').roles, ['admin']);
});
