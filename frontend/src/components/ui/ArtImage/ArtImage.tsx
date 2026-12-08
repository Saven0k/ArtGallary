import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { AgeContext } from '../../../context/contexts';
import { useLanguage } from '../../../hooks/useLanguage';
import { ageVerificationModalTranslations } from '../AgeVerificationModal/lang';
import './ArtImage.scss';

interface ArtImageProps {
    src: string;
    alt: string;
    isAdult?: boolean;
    className?: string;
    href?: string;
    loading?: 'eager' | 'lazy';
}

const ArtImage = ({ src, alt, isAdult = false, className = '', href, loading = 'lazy' }: ArtImageProps) => {
    const { canViewAdult, isGuest, isLoading, requestVerification } = useContext(AgeContext);
    const { language } = useLanguage();
    const t = ageVerificationModalTranslations[language];
    const allowed = !isAdult || canViewAdult;
    const source = isAdult && isGuest && allowed ? `${src}${src.includes('?') ? '&' : '?'}age_confirmed=1` : src;
    const image = allowed ? <img src={source} alt={alt} loading={loading} /> : null;
    return <span className={`art-image ${className}`}>
        {allowed ? (href ? <Link className="art-image__link" to={href}>{image}</Link> : image) : (
            <span className="art-image__locked">
                <span className="art-image__age" aria-hidden="true">18+</span>
                {isLoading ? <span role="status">{t.loading}</span> : isGuest ? (
                    <button className="art-image__verify" type="button" onClick={requestVerification}>{t.verify}</button>
                ) : <span className="art-image__reason" title={t.restricted}>{t.restricted}</span>}
            </span>
        )}
        {isAdult && <span className="art-image__badge" title={t.warning} aria-label={`18+ ${t.warning}`}>18+</span>}
    </span>;
};

export default ArtImage;
