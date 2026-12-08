import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getArtById, type Art } from '../../api/arts/main.api';
import ArtForm from '../../components/shared/ArtForm/ArtForm';
import CreateArtForm from '../../components/shared/ArtForm/CreateArtForm/CreateArtForm';
import Navigation from '../../components/layout/Navigation/Navigation';
import NotFoundPage from '../NotFoundPage';
import { useAuth } from '../../hooks/useAuth';

const ArtEditPage = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const [art, setArt] = useState<Art | null>(null);
    const [loading, setLoading] = useState(!!id);
    useEffect(() => {
        if (!id) return;
        let active = true;
        getArtById(Number(id), 'ru', true).then((result) => { if (active) { setArt(result); setLoading(false); } });
        return () => { active = false; };
    }, [id]);
    if (loading) return <main className="page">…</main>;
    if (id && (!art || (user?.role !== 'admin' && art.author_id !== user?.id && art.author?.user_id !== user?.id))) return <NotFoundPage />;
    if (!id) return <main className="publication-page"><CreateArtForm /></main>;
    return <main className="page"><Navigation /><ArtForm key={id} art={art ?? undefined} /></main>;
};
export default ArtEditPage;
