
import type { Art } from "../../../../api/arts/main.api";
import "./ArtCard.scss";
import LikeIcon from "./icons/like.svg";
import CartIcon from "./icons/cart.svg";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../../../hooks/useLanguage";
import { artCardTranslations } from "./lang";
import ArtImage from '../../../ui/ArtImage/ArtImage';
import { useNotification } from "../../../../hooks/useNotification";
import { useLikes } from "../../../../hooks/useLikes";
import { useCart } from "../../../../hooks/useCart";
import { formatArtPrice } from '../../../../utils/art-price';

export interface ArtCardProps {
    art_id: number;
    art: Art;
    compact?: boolean;
}

const ArtCard = ({ art_id, art, compact = false }: ArtCardProps) => {
    const { language } = useLanguage();
    const t = artCardTranslations[language];

    const { isArtLiked, toggleLikeArt, loading } = useLikes();
    const { isInCart, addToCart } = useCart();
    const { showNotification } = useNotification();
    const isLiked = isArtLiked(art_id);
    const inCart = isInCart(art_id);
    const display = art.publication_display;
    const fields = display?.fields ?? [];
    const materials = ['support', 'support_structure', 'support_base', 'material'].flatMap((key) => {
        const field = fields.find((item) => item.key === key);
        return field?.summaryValues ?? field?.values ?? [];
    });
    const techniqueField = fields.find(({ key }) => key === 'technique');
    const technique = (techniqueField?.summaryValues ?? techniqueField?.values)?.join(', ');
    const { width, height, depth, weight } = art.publication_details?.dimensions ?? {};
    const size = [width, height, depth]
        .filter((value): value is number => value != null)
        .map((value) => value.toLocaleString(language)).join(' × ');
    const specs = [
        materials.join(', ') || technique || art.specifications?.trim() || display?.category || display?.type,
        size && `${size} ${t.cm}`,
        weight != null && `${weight.toLocaleString(language)} ${t.kg}`,
    ].filter(Boolean).join(' · ');
    const [busy, setBusy] = useState(false);
    const [likesCount, setLikesCount] = useState(art.likes ?? 0);
    const previousLiked = useRef(isLiked);
    const wasLoading = useRef(loading);
    useEffect(() => {
        if (!loading && !wasLoading.current && previousLiked.current !== isLiked) {
            setLikesCount((count) => Math.max(0, count + (isLiked ? 1 : -1)));
        }
        previousLiked.current = isLiked;
        wasLoading.current = loading;
    }, [isLiked, loading]);
    const handleLike = async () => {
        if (busy || loading) return;
        setBusy(true);
        if (!await toggleLikeArt(art_id)) showNotification(t.likeError, 'error');
        setBusy(false);
    };
    const handleAddToCart = async () => {
        if (busy || loading || inCart) return;
        setBusy(true);
        if (!await addToCart(art_id)) showNotification(t.cartError, 'error');
        setBusy(false);
    };

    return (
        <article className={`art-card${compact ? ' art-card--compact' : ''}`}>
            <div className="art-card__image-wrapper">
                <ArtImage
                    src={art.image_path}
                    alt={art.title}
                    className="art-card__image"
                    isAdult={art.is_adult}
                    href={`/arts/${art_id}`}
                />
            </div>

            <div className="art-card__content">
                <div className="art-card__top">
                    {!compact && <span className="art-card__price" title={art.display_price?.rate_date ? `${formatArtPrice({ ...art, display_price: undefined }, language)} · ${art.display_price.rate_date}` : undefined}>
                        {formatArtPrice(art, language) ?? t.priceOnRequest}
                    </span>}
                    <span className="art-card__title">{art.title}</span>
                    <span className="art-card__author">
                        {art.author?.user?.surname} {art.author?.user?.name}
                    </span>
                    {(!compact || specs) && <span className="art-card__materials" title={specs || undefined}>{specs || t.noSpecs}</span>}
                </div>

                <div className="art-card__actions">
                    <button
                        className={`art-card__like-btn ${isLiked ? 'art-card__like-btn--active' : ''}`}
                        onClick={handleLike}
                        disabled={busy || loading}
                        aria-label={t.like}
                    >
                        <img src={LikeIcon} alt={t.like} className="art-card__icon" />
                        {likesCount > 0 && (
                            <span className="art-card__likes-count">{likesCount}</span>
                        )}
                    </button>

                    <button
                        className={`art-card__cart-btn ${inCart ? 'art-card__cart-btn--active' : ''}`}
                        onClick={handleAddToCart}
                        disabled={busy || loading || inCart}
                        aria-label={t.addToCart}
                    >
                        <img src={CartIcon} alt={t.addToCart} className="art-card__icon" />
                        {inCart && <span className="art-card__cart-check">✓</span>}
                    </button>
                </div>
            </div>
        </article>
    );
};

export default ArtCard;
