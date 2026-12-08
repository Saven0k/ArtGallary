import { useContext, useEffect, useState } from 'react';
import { AgeContext } from '../../context/contexts';
import { useParams } from 'react-router-dom';
import { getArtById, incrementView, type Art } from '../../api/arts/main.api';
import ArtDetail from '../../components/shared/Arts/ArtDetail/ArtDetail';
import Navigation from '../../components/layout/Navigation/Navigation';
import NotFoundPage from '../NotFoundPage';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { commonTranslations } from '../../lang';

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
    const viewableArtId = art && (!art.is_adult || canViewAdult) ? art.id : null;
    useEffect(() => {
        if (viewableArtId) void incrementView(viewableArtId);
    }, [viewableArtId]);
    if (loading) return <main className="page" role="status">{commonTranslations[language].loading}</main>;
    if (!art) return <NotFoundPage />;
    const owner = user && (user.role === 'admin' || art.author_id === user.id || art.author?.user_id === user.id);
    return <main className="artwork-page">
        <Navigation currentLabel={art.title} backTo="/arts" />
        <ArtDetail key={art.id} art={art} canEdit={Boolean(owner)} canSeeImage={Boolean(viewableArtId)} />
    </main>;
};
export default ArtPage;
