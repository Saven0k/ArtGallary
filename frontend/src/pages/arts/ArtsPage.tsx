import { commonTranslations } from '../../lang';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getGalleryGenres, getModeratedArts, searchArts, type ArtsResponse } from '../../api/arts/main.api';
import type { GalleryGenre } from '../../api/arts/publication.types';
import ArtsList from '../../components/shared/Arts/ArtsList/ArtsList';
import Navigation from '../../components/layout/Navigation/Navigation';
import { useLanguage } from '../../hooks/useLanguage';
import { useAuth } from '../../hooks/useAuth';
import './ArtsPages.scss';

const genreCopy = {
    ru: { title: 'Жанры', more: 'Ещё', less: 'Свернуть', reset: 'Сбросить жанр', error: 'Не удалось загрузить жанры' },
    en: { title: 'Genres', more: 'More', less: 'Show less', reset: 'Clear genre', error: 'Could not load genres' },
    zh: { title: '题材', more: '更多', less: '收起', reset: '清除题材', error: '无法加载题材' },
};

const ArtsPage = () => {
    const { language } = useLanguage();
    const { user } = useAuth();
    const [page, setPage] = useState(1);
    const [query, setQuery] = useState('');
    const [search, setSearch] = useState('');
    const [genres, setGenres] = useState<GalleryGenre[]>([]);
    const [genre, setGenre] = useState('');
    const [expandedGenres, setExpandedGenres] = useState(false);
    const [genresError, setGenresError] = useState(false);
    const [data, setData] = useState<ArtsResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const copy = genreCopy[language];
    useEffect(() => {
        const request = new AbortController();
        getGalleryGenres(request.signal).then(setGenres).catch(() => {
            if (!request.signal.aborted) setGenresError(true);
        });
        return () => request.abort();
    }, []);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(false);
        (search ? searchArts(search, page, 12, language, genre) : getModeratedArts(page, 12, language, genre)).then((result) => {
            if (active) { setData(result); setError(!result); setLoading(false); }
        });
        return () => { active = false; };
    }, [page, language, search, genre]);
    return <main className="page gallery-page"><Navigation /><div className="gallery-page__container">
        <div className="gallery-page__header">
            <h1>{language === 'ru' ? 'Галерея' : language === 'zh' ? '画廊' : 'Gallery'}</h1>
            {(user?.role === 'author' || user?.role === 'admin') && <Link className="gallery-page__create" to="/arts/new">{language === 'ru' ? 'Добавить работу' : language === 'zh' ? '添加作品' : 'Add artwork'}</Link>}
        </div>
        <form className="gallery-page__search" onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}><input aria-label={language === 'ru' ? 'Поиск работ' : language === 'zh' ? '搜索作品' : 'Search artworks'} placeholder={language === 'ru' ? 'Название работы' : language === 'zh' ? '作品名称' : 'Artwork title'} type="search" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="submit">{language === 'ru' ? 'Найти' : language === 'zh' ? '搜索' : 'Search'}</button></form>
        {genresError && <p role="status">{copy.error}</p>}
        {!!genres.length && <fieldset className="gallery-page__genres">
            <legend>{copy.title}</legend>
            <div className="gallery-page__genre-list">
                {genres.slice(0, 6).map((item) => <button key={item.id} type="button" aria-pressed={genre === item.id}
                    onClick={() => { setGenre(genre === item.id ? '' : item.id); setPage(1); }}>{item.label[language === 'zh' ? 'ch' : language]}</button>)}
                <div id="gallery-more-genres" className="gallery-page__genre-list" hidden={!expandedGenres}>
                    {genres.slice(6).map((item) => <button key={item.id} type="button" aria-pressed={genre === item.id}
                        onClick={() => { setGenre(genre === item.id ? '' : item.id); setPage(1); }}>{item.label[language === 'zh' ? 'ch' : language]}</button>)}
                </div>
                {genres.length > 6 && <button type="button" aria-controls="gallery-more-genres" aria-expanded={expandedGenres}
                    onClick={() => setExpandedGenres(!expandedGenres)}>{expandedGenres ? copy.less : copy.more}</button>}
                {genre && <button type="button" onClick={() => { setGenre(''); setPage(1); }}>{copy.reset}</button>}
            </div>
        </fieldset>}
        {loading ? <p>…</p> : error ? <p role="alert">{language === 'ru' ? 'Не удалось загрузить работы' : language === 'zh' ? '无法加载作品' : 'Failed to load artworks'}</p> : <ArtsList data={data ?? { arts: [] }} />}
        {data?.pagination && data.pagination.totalPages > 1 && <nav className="gallery-page__pagination" aria-label={commonTranslations[language].pagination}><button aria-label={language === 'ru' ? 'Предыдущая страница' : language === 'zh' ? '上一页' : 'Previous page'} disabled={loading || !data.pagination.hasPreviousPage} onClick={() => setPage((value) => value - 1)}>←</button><span>{page} / {data.pagination.totalPages}</span><button aria-label={language === 'ru' ? 'Следующая страница' : language === 'zh' ? '下一页' : 'Next page'} disabled={loading || !data.pagination.hasNextPage} onClick={() => setPage((value) => value + 1)}>→</button></nav>}
        </div>
    </main>;
};
export default ArtsPage;
