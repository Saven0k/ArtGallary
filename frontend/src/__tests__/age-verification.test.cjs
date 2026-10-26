const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const root = path.join(__dirname, '..');

function loader(language = 'ru') {
    const cache = new Map();
    return function load(file) {
        file = path.normalize(file);
        if (cache.has(file)) return cache.get(file).exports;
        const module = { exports: {} }; cache.set(file, module);
        const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
        new Function('require', 'module', 'exports', code)(name => {
            if (name.endsWith('.scss')) return {};
            if (name.endsWith('/useLanguage')) return { useLanguage: () => ({ language }) };
            if (name.startsWith('.')) {
                const target = path.join(path.dirname(file), name);
                return load([target + '.ts', target + '.tsx'].find(candidate => fs.existsSync(path.join(root, candidate))));
            }
            return require(name);
        }, module, module.exports);
        return module.exports;
    };
}
const load = loader();
const { ageInYears, canViewAdultArt } = load('utils/age.ts');
const today = new Date(2026, 9, 26, 12);

test('adult age starts on the eighteenth birthday and rejects missing, invalid and future dates', () => {
    assert.equal(ageInYears('2008-10-26', today), 18);
    assert.equal(ageInYears('2008-10-27', today), 17);
    assert.equal(ageInYears('2008-10-25T00:00:00.000Z', today), 18);
    assert.equal(ageInYears('2008-02-29', new Date(2026, 1, 28)), 17);
    assert.equal(ageInYears('2008-02-29', new Date(2026, 2, 1)), 18);
    for (const value of [null, undefined, '', 'true', '18', '2008-02-30', '1900-02-29', '2027-01-01', '1899-10-26', '2000-1-1', {}, 18]) assert.equal(ageInYears(value, today), null, String(value));
});

test('account date always overrides local guest confirmation and auth loading fails closed', () => {
    assert.equal(canViewAdultArt({ date_birthday: '2012-01-01' }, '1990-01-01', false, today), false);
    assert.equal(canViewAdultArt({}, '1990-01-01', false, today), false);
    assert.equal(canViewAdultArt({ date_birthday: '1990-01-01' }, '2012-01-01', false, today), true);
    assert.equal(canViewAdultArt(null, '1990-01-01', false, today), true);
    assert.equal(canViewAdultArt(null, '2012-01-01', false, today), false);
    assert.equal(canViewAdultArt(null, null, false, today), false);
    assert.equal(canViewAdultArt(null, '1990-01-01', true, today), false);
});

function image(state, adult = true, language = 'ru') {
    const read = loader(language);
    const ArtImage = read('components/ui/ArtImage/ArtImage.tsx').default;
    const { AgeContext } = read('context/contexts.ts');
    return renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(AgeContext.Provider, { value: { canViewAdult: false, isGuest: false, isLoading: false, requestVerification() {}, ...state } }, React.createElement(ArtImage, { src: '/api/static/adult.png', alt: 'Artwork', isAdult: adult, href: '/arts/7' }))));
}

test('restricted images never enter the DOM or download before age confirmation, including while auth loads', () => {
    for (const state of [{}, { isGuest: true }, { isGuest: true, isLoading: true }]) {
        const markup = image(state);
        assert.doesNotMatch(markup, /<img|src=|href=/);
        assert.match(markup, /18\+/);
    }
    assert.doesNotMatch(image({}), /<button/);
    assert.match(image({ isGuest: true }), /<button/);
    assert.match(image({}, false), /<img/);
});

test('verified adults keep an 18+ warning in every language and only guests send the self-declaration flag', () => {
    for (const language of ['ru', 'en', 'zh']) {
        const guest = image({ canViewAdult: true, isGuest: true }, true, language);
        assert.match(guest, /age_confirmed=1/);
        assert.match(guest, /18\+/);
        assert.match(guest, /<img/);
        const account = image({ canViewAdult: true }, true, language);
        assert.match(account, /18\+/);
        assert.doesNotMatch(account, /age_confirmed/);
    }
});
