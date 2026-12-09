import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ART_CURRENCIES, createArt, getPublicationCatalog, type CurrencyType } from '../../../../api/arts/main.api';
import type { CatalogLabel, Dimension, PublicationCatalog, PublicationDetails, PublicationSelection } from '../../../../api/arts/publication.types';
import { getAllStyles, type Style } from '../../../../api/styles/main.api';
import { getAuthors, type AuthorProfileResponse } from '../../../../api/authors/main.api';
import { useAuth } from '../../../../hooks/useAuth';
import { useLanguage } from '../../../../hooks/useLanguage';
import { LocationSelect } from '../../../layout/LocationSelect/LocationSelect';
import { artFormTranslations } from '../lang';
import { PublicationOptions, PublicationPicker } from './PublicationOptions';
import { GenreOptions, GenreSuggestions } from './GenreOptions';
import { publicationTranslations } from './lang';
import cameraIcon from './icons/camera.svg';
import tipIcon from './icons/tip.svg';
import removeIcon from './icons/remove.svg';
import './CreateArtForm.scss';

const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const imageLimit = 10 * 1024 * 1024;
const currencyByLanguage = { ru: 'RUB', en: 'USD', zh: 'CNY' } as const;
const currencySymbol = { RUB: '₽', USD: '$', CNY: '¥' } as const;

const CreateArtForm = () => {
    const { user } = useAuth();
    const { language } = useLanguage();
    const navigate = useNavigate();
    const t = publicationTranslations[language];
    const caption = (label: CatalogLabel) => label[language === 'zh' ? 'ch' : language];
    const [catalog, setCatalog] = useState<PublicationCatalog>();
    const [catalogError, setCatalogError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [genreKey, setGenreKey] = useState('');
    const [styles, setStyles] = useState<Style[]>([]);
    const [authors, setAuthors] = useState<AuthorProfileResponse[]>([]);
    const [kind, setKind] = useState('');
    const [fields, setFields] = useState<Record<string, PublicationSelection[]>>({});
    const [countryId, setCountryId] = useState<number>();
    const [cityId, setCityId] = useState<number>();
    const [currency, setCurrency] = useState<CurrencyType>(currencyByLanguage[language]);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [authorId, setAuthorId] = useState('');
    const [image, setImage] = useState<File>();
    const [imageURL, setImageURL] = useState('');
    const [imageError, setImageError] = useState<'photoRequired' | 'photoError'>();
    const [tag, setTag] = useState('');
    const [tags, setTags] = useState<string[]>([]);
    const [tagLimit, setTagLimit] = useState(false);
    const [busy, setBusy] = useState(false);
    const submitting = useRef(false);
    const [error, setError] = useState<'required' | 'kindRequired' | 'saveError'>();
    const errorRef = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        const request = new AbortController();
        getPublicationCatalog(request.signal).then(setCatalog).catch(() => {
            if (!request.signal.aborted) setCatalogError(true);
        });
        return () => request.abort();
    }, [attempt]);

    useEffect(() => {
        let current = true;
        getAllStyles().then((nextStyles) => {
            if (current) setStyles(nextStyles);
        });
        if (user?.role === 'admin') getAuthors(1, 100, language).then((result) => {
            if (current) setAuthors(result?.data ?? []);
        });
        return () => { current = false; };
    }, [language, user?.role]);

    useEffect(() => {
        if (!image) return;
        const url = URL.createObjectURL(image);
        setImageURL(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);

    useEffect(() => {
        if (error || imageError) errorRef.current?.focus();
    }, [error, imageError]);

    const type = catalog?.artTypes.find((branch) => branch.id === kind || branch.categories?.some((category) => category.id === kind));
    const category = type?.categories?.find((branch) => branch.id === kind);
    const genreGroups = (catalog?.genres ?? []).filter((group) => group.artTypes.includes(type?.id ?? ''));
    const selectedGenre = genreGroups.flatMap((group) => group.options).find((genre) => genre.id === genreKey);
    const visibleFields = category
        ? [...(type?.fields ?? []).filter((field) => field.inheritToCategories), ...(category.fields ?? [])]
        : type?.fields ?? [];
    const kindLabel = type
        ? category && caption(category.label) !== caption(type.label)
            ? caption(type.label) + ' / ' + caption(category.label)
            : caption(type.label)
        : t.chooseKind;
    const canPublish = Boolean(type && title.trim() && description.trim() && image && !imageError
        && (user?.role !== 'admin' || authorId));

    function chooseImage(file?: File) {
        if (!file) return;
        if (!imageTypes.includes(file.type) || file.size === 0 || file.size > imageLimit) {
            setImageError('photoError');
            return;
        }
        setImageError(undefined);
        setImage(file);
    }

    function addTag(input: string) {
        const next = input.trim();
        if (!next || tags.some((item) => item.toLowerCase() === next.toLowerCase())) return true;
        if (tags.length >= 20) { setTagLimit(true); return false; }
        setTags([...tags, next]);
        return true;
    }

    async function publish(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!user || submitting.current || !catalog) return;
        setError(undefined);
        if (!type) { setError('kindRequired'); return; }
        if (!image || imageError) { if (!image) setImageError('photoRequired'); return; }
        const form = new FormData(event.currentTarget);
        const value = (key: string) => String(form.get(key) ?? '').trim();
        if (!value('title') || !value('description')) { setError('required'); return; }
        const dimensions: Partial<Record<Dimension, number>> = {};
        for (const key of type.dimensions) if (value(key)) dimensions[key] = Number(value(key));
        const nextTags = tag.trim() && !tags.some((item) => item.toLowerCase() === tag.trim().toLowerCase())
            ? [...tags, tag.trim()] : tags;
        if (nextTags.length > 20) { setTagLimit(true); return; }
        const details: PublicationDetails = {
            version: catalog.schemaVersion,
            artTypeId: type.id,
            ...(category && { categoryId: category.id }),
            ...(selectedGenre && { genreKey: selectedGenre.id }),
            fields,
            dimensions,
            ...(value('year') && { year: Number(value('year')) }),
            rentalOptIn: form.has('rental'),
        };
        submitting.current = true;
        setBusy(true);
        try {
            const result = await createArt({
                title: value('title'), description: value('description'),
                date_published: new Date().toISOString(),
                cost: value('cost') ? Number(value('cost')) : null,
                currency: value('cost') ? currency : null,
                style_id: Number(value('style')) || null,
                country_id: countryId ?? null, city_id: cityId ?? null,
                author_id: user.role === 'admin' ? Number(value('author')) : user.id,
                image_path: image, is_adult: form.has('adult'), tags: nextTags, publication_details: details,
            });
            if (!result) { setError('saveError'); return; }
            navigate(`/arts/${result.id}`);
        } finally {
            submitting.current = false;
            setBusy(false);
        }
    }

    return <form className="publication" onSubmit={publish} aria-busy={busy}>
        <h1>{t.title}</h1>
        {(error || imageError) && <p className="publication__error-text publication__alert" ref={errorRef} tabIndex={-1} role="alert">
            {t[error ?? imageError!]}
        </p>}
        <div className="publication__top">
            <section className="publication__photo" aria-label={t.photo} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                event.preventDefault();
                if (!submitting.current) chooseImage(event.dataTransfer.files[0]);
            }}>
                <label className="publication__upload">
                    <input type="file" accept={imageTypes.join(',')} aria-label={t.photo} disabled={busy}
                        onChange={(event) => { chooseImage(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
                    {imageURL
                        ? <img className="publication__photo-preview" src={imageURL} alt={image?.name} />
                        : <span className="publication__upload-copy"><img src={cameraIcon} alt="" /><span><strong>{t.photo}</strong><small>{t.photoHint}</small></span></span>}
                </label>
                <details className="publication__tip">
                    <summary><img src={tipIcon} alt="" />{t.tip}</summary>
                    <p>{t.tipText}</p>
                </details>
            </section>
            <div className="publication__information">
                <section className="publication__panel publication__basics">
                    <h2>{t.information}</h2>
                    {user?.role === 'admin' && <label>{t.author}<select name="author" className="publication__select" value={authorId}
                        onChange={(event) => setAuthorId(event.target.value)} required>
                        <option value="">{t.choose}</option>
                        {authors.map((author) => <option key={author.id} value={author.id}>{author.surname} {author.name}</option>)}
                    </select></label>}
                    <label>{t.name}<input name="title" placeholder={t.namePlaceholder} required maxLength={255}
                        value={title} onChange={(event) => setTitle(event.target.value)} /></label>
                    <label>{t.description}<textarea name="description" placeholder={t.descriptionPlaceholder} required
                        value={description} onChange={(event) => setDescription(event.target.value)} /></label>
                </section>
                <section className="publication__panel publication__location">
                    <h2>{t.location}</h2>
                    <LocationSelect countryValue={countryId} onCountryChange={(_, __, ___, id) => setCountryId(id)}
                        onCountryClear={() => setCountryId(undefined)} onCityChange={(id) => setCityId(id ?? undefined)} />
                    <p className="publication__hint">{t.locationHint}</p>
                </section>
            </div>
        </div>
        <section className="publication__panel publication__settings">
            <h2>{t.parameters}</h2>
            {catalogError ? <p role="alert">{t.loadError} <button type="button" className="publication__link" onClick={() => {
                setCatalogError(false); setAttempt((value) => value + 1);
            }}>{t.retry}</button></p> : !catalog ? <p role="status">{t.loading}</p> : <div className="publication__parameters">
                <PublicationPicker label={t.kind} display={kindLabel} caption={caption} choose={t.use} placeholder={!type}
                    options={catalog.artTypes.map((branch) => ({ ...branch, children: branch.categories }))}
                    onSelect={(option) => {
                        if (kind !== option.id) {
                            const nextType = catalog.artTypes.find((branch) => branch.id === option.id
                                || branch.categories?.some((child) => child.id === option.id));
                            if (!catalog.genres?.some((group) => group.artTypes.includes(nextType?.id ?? '')
                                && group.options.some((genre) => genre.id === genreKey))) setGenreKey('');
                            setKind(option.id);
                            setFields({});
                        }
                        setError(undefined);
                        return true;
                    }} />
                <label>{t.genre}<select className="publication__select" aria-label={t.genre}
                    aria-describedby={selectedGenre?.copyright ? 'publication-genre-copyright' : undefined} disabled={!type} value={selectedGenre?.id ?? ''}
                    onChange={(event) => setGenreKey(event.target.value)}>
                    <option value="">{t.chooseGenre}</option>
                    <GenreOptions groups={genreGroups} caption={caption} />
                </select>{selectedGenre?.copyright && <small id="publication-genre-copyright" className="publication__hint">{t.genreCopyright}</small>}</label>
                <label>{t.style}<select name="style" className="publication__select" defaultValue="">
                    <option value="">{t.chooseStyle}</option>
                    {styles.map((style) => <option key={style.id} value={style.id}>{style.name}</option>)}
                </select></label>
                {visibleFields.map((field) => <PublicationOptions key={kind + '-' + field.key} field={field} catalog={catalog}
                    selected={fields[field.key] ?? []} caption={caption} copy={t}
                    onChange={(value) => setFields((current) => ({ ...current, [field.key]: value }))} />)}
                {type && <>
                    <fieldset key={kind} className="publication__dimensions">
                        <legend>{t.size}</legend>
                        <div>
                            {type.dimensions.map((key, index) => <Fragment key={key}>
                                {index > 0 && <span className="publication__times" aria-hidden="true">×</span>}
                                <label className="publication__measure">
                                    <span className="publication__sr-only">{t[key]} ({key === 'weight' ? t.kg : t.cm})</span>
                                    <input name={key} type="number" step="any" min={0.01} max={1_000_000} placeholder={t[key]} />
                                </label>
                            </Fragment>)}
                        </div>
                        <p className="publication__hint">{type.dimensions.includes('weight') ? t.sculptureSizeHint : t.sizeHint}</p>
                    </fieldset>
                    <div className="publication__price">
                        <label htmlFor="publication-cost">{t.cost}</label>
                        <div className="publication__price-control">
                            <input id="publication-cost" name="cost" type="number" min={0} step="0.01" placeholder={t.costPlaceholder} />
                            <select aria-label={t.currency} value={currency} onChange={(event) => setCurrency(event.target.value as CurrencyType)}>
                                {ART_CURRENCIES.map((code) => <option key={code} value={code} aria-label={artFormTranslations[language].currencies[code]}>
                                    {currencySymbol[code]}
                                </option>)}
                            </select>
                        </div>
                    </div>
                    <label>{t.year}<input name="year" type="number" min={1} max={9999} step={1} placeholder={t.yearPlaceholder} /></label>
                </>}
            </div>}
        </section>
        <div className="publication__bottom">
            <section className="publication__panel publication__keywords">
                <h2>{t.tags}</h2>
                <p className="publication__hint">{t.tagsHint}</p>
                <div className="publication__tags">
                    <input aria-label={t.tags} placeholder={t.tagPlaceholder} value={tag} maxLength={50} onChange={(event) => setTag(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                            event.preventDefault();
                            if (addTag(tag)) setTag('');
                        }} />
                    {tags.map((item) => <button key={item} type="button" className="publication__chip" aria-label={t.remove + ' ' + item}
                        onClick={() => { setTags(tags.filter((value) => value !== item)); setTagLimit(false); }}>
                        {item}<img src={removeIcon} alt="" />
                    </button>)}
                </div>
                {selectedGenre && <GenreSuggestions key={selectedGenre.id} tags={selectedGenre.tags} selected={tags} onAdd={addTag} />}
                {tagLimit && <p className="publication__error-text" role="alert">{t.tagsLimit}</p>}
            </section>
            <div className="publication__actions">
                <label className="publication__check"><input name="adult" type="checkbox" />{t.adult}</label>
                <label className="publication__check"><input name="rental" type="checkbox" />{t.rental}</label>
                <button className="publication__submit" type="submit" disabled={!canPublish || busy}>{busy ? t.publishing : t.publish}</button>
            </div>
        </div>
    </form>;
};

export default CreateArtForm;
