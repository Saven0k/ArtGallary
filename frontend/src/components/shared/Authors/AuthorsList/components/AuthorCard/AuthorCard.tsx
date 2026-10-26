
import "./AuthorCard.scss";
import ArrowIcon from "../../icons/arrow.svg";
import { Link } from "react-router-dom";
import { authorsTranslations } from "../../lang";
import { useLanguage } from "../../../../../../hooks/useLanguage";
import type { AuthorProfileResponse } from "../../../../../../api/authors/main.api";
import type {Art} from "../../../../../../api/arts/main.api";
import ArtImage from '../../../../../ui/ArtImage/ArtImage';

export interface AuthorCardProps {
    author: AuthorProfileResponse;
    arts: Art[];
}

const AuthorCard = (data: AuthorCardProps) => {
    const { language } = useLanguage();
    const t = authorsTranslations[language].authorCard;

    return (
        <article className="author-card">
            <div className="author-card__body">
                <img
                    src={data.author.authorProfile.avatar_path || "/default-avatar.png"}
                    alt={data.author.name}
                    className="author-card__avatar"
                />
                <div className="author-card__info">
                    <h2 className="author-card__name">{data.author.surname} {data.author.name}</h2>
                    <p className="author-card__city">{data.author.city?.name ?? data.author.city?.name_ru}</p>
                    <Link
                        to={`/authors/${data.author.id}`}
                        className="author-card__link"
                    >
                        {t.viewWorks}
                        <img
                            src={ArrowIcon}
                            alt=""
                            className="author-card__link-icon"
                        />
                    </Link>
                </div>
            </div>
            {data.arts.length > 0 ? (
                <ul className="author-card__arts">
                    {data?.arts?.map((art) => (
                        <li key={art.id} className="author-card__art">
                            <ArtImage
                                src={art.image_path}
                                alt={art.title}
                                className="author-card__art-image"
                                isAdult={art.is_adult}
                                href={`/arts/${art.id}`}
                            />
                        </li>
                    ))}
                </ul>
            ) : (
                <span className="author-card__empty">{t.empty}</span>
            )}
        </article>
    );
};

export default AuthorCard;
