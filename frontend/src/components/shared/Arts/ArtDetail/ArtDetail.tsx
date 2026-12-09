import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ART_STATUS, incrementArtShares, type Art } from '../../../../api/arts/main.api';
import { useCart } from '../../../../hooks/useCart';
import { useLanguage } from '../../../../hooks/useLanguage';
import { useLikes } from '../../../../hooks/useLikes';
import { useNotification } from '../../../../hooks/useNotification';
import { formatArtPrice } from '../../../../utils/art-price';
import ArtImage from '../../../ui/ArtImage/ArtImage';
import { artCardTranslations } from '../ArtCard/lang';
import SimilarArts from '../SimilarArts/SimilarArts';
import chevron from './icons/chevron.svg';
import expand from './icons/expand.svg';
import like from './icons/like.svg';
import share from './icons/share.svg';
import { artDetailTranslations } from './lang';
import './ArtDetail.scss';

const ArtDetail = ({ art, canEdit, canSeeImage }: { art: Art; canEdit: boolean; canSeeImage: boolean }) => {
    const { language } = useLanguage();
    const copy = artDetailTranslations[language];
    const cardCopy = artCardTranslations[language];
    const { showNotification } = useNotification();
    const { isArtLiked, toggleLikeArt, loading } = useLikes();
    const { isInCart, addToCart } = useCart();
    const [busy, setBusy] = useState<'like' | 'cart'>();
    const [expanded, setExpanded] = useState(false);
    const [overflow, setOverflow] = useState(false);
    const [failedAvatar, setFailedAvatar] = useState<string>();
    const description = useRef<HTMLParagraphElement>(null);
    const imageDialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const paragraph = description.current;
        if (!paragraph) return;
        const measure = () => {
            const lineHeight = parseFloat(window.getComputedStyle(paragraph).lineHeight);
            setOverflow(paragraph.scrollHeight > lineHeight * 3 + 1);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(paragraph);
        measure();
        return () => observer.disconnect();
    }, [art.description]);

    const details = art.publication_details;
    const display = art.publication_display;
    const fields = display?.fields ?? [];
    const size = [details?.dimensions.width, details?.dimensions.height, details?.dimensions.depth]
        .filter((value): value is number => value != null)
        .map((value) => value.toLocaleString(language)).join(' × ');
    const weight = details?.dimensions.weight;
    const material = fields.filter(({ key }) => key === 'support' || key === 'material')
        .sort((left, right) => left.key === right.key ? 0 : left.key === 'support' ? -1 : 1)
        .flatMap(({ values, summaryValues }) => summaryValues ?? values).join(', ');
    const genre = display?.genre ?? art.genre?.title;
    const location = art.city?.name || art.city?.name_ru || art.city?.name_en
        || art.country?.name || art.country?.name_ru || art.country?.name_en;
    const type = [display?.type, display?.category !== display?.type ? display?.category : undefined].filter(Boolean).join(' / ');
    const author = art.author?.user;
    const authorName = author && [author.surname, author.name].filter(Boolean).join(' ');
    const avatar = art.author?.avatar_path || author?.avatar_path;
    const liked = isArtLiked(art.id);
    const inCart = isInCart(art.id);
    const purchasable = art.status === ART_STATUS.ON_SALE && (art.cost ?? 0) > 0
        && typeof art.moderate !== 'string' && art.moderate?.moderate === true;
    const flat = details?.artTypeId === 'painting' || details?.artTypeId === 'graphic-art';
    const hasProperties = Boolean(type || fields.length || weight != null || genre || art.style?.name);

    async function runAction(action: 'like' | 'cart') {
        if (busy) return;
        setBusy(action);
        try {
            const success = await (action === 'like' ? toggleLikeArt(art.id) : addToCart(art.id));
            if (success) return;
            showNotification(action === 'like' ? cardCopy.likeError : cardCopy.cartError, 'error');
        } finally {
            setBusy(undefined);
        }
    }

    async function shareArtwork() {
        const url = new URL(`/arts/${art.id}`, window.location.origin).href;
        try {
            if (navigator.share) await navigator.share({ title: art.title, url });
            else {
                await navigator.clipboard.writeText(url);
                showNotification(copy.copied, 'success');
            }
            void incrementArtShares(art.id);
        } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError')) showNotification(copy.shareError, 'error');
        }
    }

    return <>
        <div className="art-detail">
            <section className={`art-detail__hero${flat ? ' art-detail__hero--flat' : ''}`} aria-labelledby="artwork-title">
                <div className="art-detail__media">
                    {canSeeImage && art.image_path && <div className="art-detail__thumb" aria-hidden="true">
                        <ArtImage src={art.image_path} alt="" isAdult={art.is_adult} />
                    </div>}
                    <figure className="art-detail__figure">
                        <div className="art-detail__picture">
                            <ArtImage className="art-detail__image" src={art.image_path} alt={art.title} isAdult={art.is_adult} loading="eager" />
                            {canSeeImage && art.image_path && <button className="art-detail__expand" type="button" aria-label={copy.zoom}
                                onClick={() => imageDialog.current?.showModal()}><img src={expand} alt="" /></button>}
                        </div>
                        {!!art.tags?.length && <ul className="art-detail__tags" aria-label={copy.tags}>
                            {art.tags.map((tag) => <li key={tag.id}>#{tag.name}</li>)}
                        </ul>}
                    </figure>
                </div>
                <div className="art-detail__summary">
                    <div className="art-detail__heading">
                        <h1 id="artwork-title">{art.title}</h1>
                        <button className="art-detail__share" type="button" aria-label={copy.share} onClick={shareArtwork}><img src={share} alt="" /></button>
                    </div>
                    <div className="art-detail__facts">
                        {details?.year && <p>{copy.year.replace('{year}', String(details.year))}</p>}
                        {location && <p>{location}</p>}
                        {(material || art.specifications || size) && <p className="art-detail__specs">
                            {(material || art.specifications) && <span>{material || art.specifications}</span>}
                            {size && <span>{size} {copy.cm}</span>}
                        </p>}
                    </div>
                    <p className="art-detail__price">{formatArtPrice(art, language, 0) ?? cardCopy.priceOnRequest}</p>
                    {art.status !== ART_STATUS.ON_SALE && <p className="art-detail__status">{copy.status[art.status]}</p>}
                    {canEdit && <Link className="art-detail__edit" to={`/arts/my/edit/${art.id}`}>{copy.edit}</Link>}
                    <div className="art-detail__actions">
                        <button className={`art-detail__like${liked ? ' art-detail__like--active' : ''}`} type="button" aria-label={cardCopy.like}
                            aria-pressed={liked} disabled={loading || Boolean(busy)} onClick={() => void runAction('like')}><img src={like} alt="" /></button>
                        {purchasable && (inCart
                            ? <Link className="art-detail__cart" to="/profile?section=cart">{copy.inCart}</Link>
                            : <button className="art-detail__cart" type="button" disabled={loading || Boolean(busy)} onClick={() => void runAction('cart')}>{cardCopy.addToCart}</button>)}
                    </div>
                </div>
            </section>
            <div className="art-detail__lower">
                {authorName && art.author_id && <aside className="art-detail__author">
                    {avatar && avatar !== failedAvatar
                        ? <img src={avatar} alt="" loading="lazy" onError={() => setFailedAvatar(avatar)} />
                        : <span aria-hidden="true">{author?.name?.[0]}{author?.surname?.[0]}</span>}
                    <div>
                        <p>{authorName}</p>
                        <small>{copy.artist}</small>
                        <Link to={`/authors/${art.author_id}`}>{copy.profile}</Link>
                    </div>
                </aside>}
                <div className="art-detail__text">
                    {art.description && <section aria-labelledby="artwork-description">
                        <h2 id="artwork-description">{copy.description}</h2>
                        <p id="artwork-description-text" ref={description}
                            className={!expanded && overflow ? 'art-detail__description art-detail__description--clipped' : 'art-detail__description'}>{art.description}</p>
                        {overflow && <button className="art-detail__more" type="button" aria-controls="artwork-description-text"
                            aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                            {expanded ? copy.collapse : copy.readMore}<img src={chevron} alt="" />
                        </button>}
                    </section>}
                    {hasProperties && <details className="art-detail__properties">
                        <summary>{copy.properties}<img src={chevron} alt="" /></summary>
                        <dl>
                            {type && <div><dt>{copy.type}</dt><dd>{type}</dd></div>}
                            {fields.map((field) => <div key={field.key}><dt>{field.label}</dt><dd>{field.values.join(', ')}</dd></div>)}
                            {weight != null && <div><dt>{copy.weight}</dt><dd>{weight.toLocaleString(language)} {copy.kg}</dd></div>}
                            {genre && <div><dt>{copy.genre}</dt><dd>{genre}</dd></div>}
                            {art.style?.name && <div><dt>{copy.style}</dt><dd>{art.style.name}</dd></div>}
                        </dl>
                    </details>}
                </div>
            </div>
        </div>
        <SimilarArts artId={art.id} />
        {canSeeImage && art.image_path && <dialog className="art-detail__dialog" ref={imageDialog} aria-label={art.title}
            onClick={(event) => { if (event.target === event.currentTarget) imageDialog.current?.close(); }}>
            <button type="button" aria-label={copy.close} autoFocus onClick={() => imageDialog.current?.close()}>×</button>
            <ArtImage src={art.image_path} alt={art.title} isAdult={art.is_adult} loading="eager" />
        </dialog>}
    </>;
};

export default ArtDetail;
