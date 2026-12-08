import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ART_STATUS, parseArtModeration, type Art } from '../../api/arts/main.api';
import { getArtsByAuthor } from '../../api/authors/main.api';
import Navigation from '../../components/layout/Navigation/Navigation';
import ArtImage from '../../components/ui/ArtImage/ArtImage';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { commonTranslations } from '../../lang';
import { formatArtPrice } from '../../utils/art-price';
import '../../components/shared/Arts/ArtsList/ArtsList.scss';
import './ArtsPages.scss';

const translations = {
    ru: {
        title: 'Мои работы', add: 'Добавить работу', edit: 'Редактировать', retry: 'Повторить',
        empty: 'У вас пока нет работ.', error: 'Не удалось загрузить ваши работы.',
        status: { pending: 'На модерации', rejected: 'Отклонена', on_sale: 'Опубликована', sold: 'Продана', for_rent: 'В прокате', archived: 'В архиве' },
    },
    en: {
        title: 'My artworks', add: 'Add artwork', edit: 'Edit', retry: 'Try again',
        empty: 'You haven’t added any artworks yet.', error: 'Could not load your artworks.',
        status: { pending: 'In review', rejected: 'Rejected', on_sale: 'Published', sold: 'Sold', for_rent: 'For rent', archived: 'Archived' },
    },
    zh: {
        title: '我的作品', add: '添加作品', edit: '编辑', retry: '重试',
        empty: '你还没有添加作品。', error: '无法加载你的作品。',
        status: { pending: '审核中', rejected: '审核未通过', on_sale: '已发布', sold: '已售出', for_rent: '可租赁', archived: '已归档' },
    },
};

const MyArtsPage = () => {
    const { user } = useAuth();
    const { language } = useLanguage();
    const t = translations[language];
    const authorId = user?.id;
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState<{ authorId: number; language: typeof language; arts: Art[] | null }>();

    useEffect(() => {
        if (!authorId) return;
        const request = new AbortController();
        getArtsByAuthor(authorId, request.signal).then((arts) => {
            if (!request.signal.aborted) setResult({ authorId, language, arts });
        });
        return () => request.abort();
    }, [authorId, language, attempt]);

    const arts = result?.authorId === authorId && result?.language === language ? result.arts : undefined;

    return <main className="page gallery-page my-arts">
        <Navigation currentLabel={t.title} backTo="/profile" />
        <div className="gallery-page__container">
            <header className="gallery-page__header">
                <h1>{t.title}</h1>
                <Link className="gallery-page__create my-arts__create" to="/arts/new">{t.add}</Link>
            </header>
            {arts === undefined ? <p className="my-arts__message" role="status">{commonTranslations[language].loading}</p>
                : arts === null ? <div className="my-arts__message" role="alert">
                    <p>{t.error}</p>
                    <button className="my-arts__retry" type="button" onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }}>{t.retry}</button>
                </div>
                : !arts.length ? <p className="my-arts__message">{t.empty}</p>
                : <ul className="art-list">
                    {arts.map((art) => {
                        const review = parseArtModeration(art.moderate);
                        const status = art.status === ART_STATUS.ARCHIVED || review?.moderate === true
                            ? art.status : review?.moderator_id != null || review?.moderated_at ? 'rejected' : 'pending';
                        const type = [art.publication_display?.type, art.publication_display?.category]
                            .filter((name, index, names) => name && names.indexOf(name) === index).join(' / ');
                        const price = formatArtPrice(art, language, 0);

                        return <li className="art-list__item" key={art.id}>
                            <article className="my-arts__card">
                                <ArtImage className="my-arts__image" src={art.image_path} alt={art.title} isAdult={art.is_adult} href={`/arts/${art.id}`} />
                                <div className="my-arts__body">
                                    <span className="my-arts__status" data-status={status}>{t.status[status]}</span>
                                    <h2>{art.title}</h2>
                                    {type && <p className="my-arts__type">{type}</p>}
                                    {price && <p className="my-arts__price">{price}</p>}
                                    <Link className="my-arts__edit" to={`/arts/my/edit/${art.id}`} aria-label={`${t.edit} · ${art.title}`}>{t.edit}</Link>
                                </div>
                            </article>
                        </li>;
                    })}
                </ul>}
        </div>
    </main>;
};

export default MyArtsPage;
