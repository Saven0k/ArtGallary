import { useContext, useEffect, useState } from 'react';
import { AgeContext } from '../../context/contexts';
import { Link, useParams } from 'react-router-dom';
import { getArtById, incrementView, type Art } from '../../api/arts/main.api';
import SimilarArts from '../../components/shared/Arts/SimilarArts/SimilarArts';
import ArtCard from '../../components/shared/Arts/ArtCard/ArtCard';
import Navigation from '../../components/layout/Navigation/Navigation';
import NotFoundPage from '../NotFoundPage';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import './ArtsPages.scss';

const ArtPage = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const { canViewAdult } = useContext(AgeContext);
    const { language } = useLanguage();
    const [art, setArt] = useState<Art | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        setLoading(true);
        const artId = Number(id);
        if (!Number.isSafeInteger(artId) || artId <= 0) { setArt(null); setLoading(false); return; }
        getArtById(artId, language).then((result) => {
            if (active) { setArt(result); setLoading(false); }
        });
        return () => { active = false; };
    }, [id, language]);
    useEffect(() => {
        if (art && (!art.is_adult || canViewAdult)) void incrementView(art.id);
    }, [art, canViewAdult]);
    if (loading) return <main className="page">…</main>;
    if (!art) return <NotFoundPage />;
    const owner = user && (user.role === 'admin' || art.author_id === user.id || art.author?.user_id === user.id);
    return <main className="page artwork-page"><Navigation /><div className="artwork-page__container"><h1>{art.title}</h1><div className="artwork-page__feature"><ArtCard art={art} art_id={art.id} /></div><p className="artwork-page__description">{art.description}</p>
        <div className="artwork-page__links">
            {art.author_id && <Link to={`/authors/${art.author_id}`}>{art.author?.user?.surname} {art.author?.user?.name}</Link>}
            {owner && <Link to={`/arts/my/edit/${art.id}`}>{language === 'ru' ? 'Редактировать' : language === 'zh' ? '编辑' : 'Edit'}</Link>}
        </div>
        <SimilarArts artId={art.id} />
        </div>
    </main>;
};
export default ArtPage;
