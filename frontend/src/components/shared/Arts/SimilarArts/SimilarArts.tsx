import { useEffect, useRef, useState } from "react";
import { getSimilarArts, type Art } from "../../../../api/arts/main.api";
import ArtCard from "../ArtCard/ArtCard";
import "./SimilarArts.scss";
import { useLanguage } from '../../../../hooks/useLanguage';
import { commonTranslations } from '../../../../lang';
import { artsListTranslations } from '../ArtsList/lang';
import { artDetailTranslations } from '../ArtDetail/lang';
import next from '../ArtDetail/icons/next.svg';

interface SimilarArtsProps {
    artId: number;
    limit?: number;
}

const SimilarArts = ({ artId, limit = 20 }: SimilarArtsProps) => {
    const { language } = useLanguage();
    const [arts, setArts] = useState<Art[]>([]);
    const [loading, setLoading] = useState(true);
    const list = useRef<HTMLUListElement>(null);
    const [bounds, setBounds] = useState({ previous: false, next: false });
    const updateBounds = () => {
        const element = list.current;
        if (element) setBounds({
            previous: element.scrollLeft > 1,
            next: element.scrollLeft + element.clientWidth < element.scrollWidth - 1,
        });
    };

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        getSimilarArts(artId, limit, language).then((data) => {
            if (!cancelled) {
                setArts(data || []);
                setLoading(false);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [artId, limit, language]);

    useEffect(() => {
        if (loading || !list.current) return;
        const observer = new ResizeObserver(updateBounds);
        observer.observe(list.current);
        return () => observer.disconnect();
    }, [arts, loading]);

    if (loading) return <div className="similar-arts__loading">{commonTranslations[language].loading}</div>;
    if (!arts.length) return null;
    const copy = artDetailTranslations[language];
    const scroll = (direction: number) => {
        const element = list.current;
        if (!element) return;
        const width = element.firstElementChild?.getBoundingClientRect().width ?? element.clientWidth;
        const gap = parseFloat(window.getComputedStyle(element).columnGap) || 0;
        element.scrollBy({ left: direction * (width + gap), behavior: 'smooth' });
    };

    return (
        <section className="similar-arts">
            <h2 className="similar-arts__title">{artsListTranslations[language].similar}</h2>
            <ul className="similar-arts__list" ref={list} onScroll={updateBounds}>
                {arts.map((art) => (
                    <li key={art.id} className="similar-arts__item">
                        <ArtCard art_id={art.id} art={art} compact />
                    </li>
                ))}
            </ul>
            {bounds.previous && <button className="similar-arts__arrow similar-arts__arrow--back" type="button" aria-label={copy.previous} onClick={() => scroll(-1)}><img src={next} alt="" /></button>}
            {bounds.next && <button className="similar-arts__arrow" type="button" aria-label={copy.next} onClick={() => scroll(1)}><img src={next} alt="" /></button>}
        </section>
    );
};

export default SimilarArts;
