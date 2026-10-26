import { useEffect, useState, type FormEvent } from 'react';
import { Eye, MessageSquare, Plus, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../../../../hooks/useLanguage';
import {
    AnnouncementError,
    announcementText,
    createAnnouncement,
    getAnnouncement,
    getAnnouncementResponses,
    getAnnouncements,
    isAnnouncementUrl,
    setAnnouncementActive,
    type Announcement,
    type AnnouncementField,
    type AnnouncementFieldType,
    type AnnouncementKind,
    type AnnouncementPage,
    type AnnouncementPayload,
    type AnnouncementReceipt,
    type AnnouncementSummary,
    type AnnouncementText,
} from '../../../../../api/announcements/main.api';
import type { Language } from '../../../../../context/LanguageContext';
import SectionHeader from '../../SectionHeader/SectionHeader';
import AnnouncementCard from '../../../Announcements/AnnouncementCard';
import { announcementTranslations } from '../../../Announcements/lang';
import './AnnouncementsSection.scss';

const emptyText = (): AnnouncementText => ({ ru: '', en: '', zh: '' });
const emptyPayload = (): AnnouncementPayload => ({
    title: emptyText(),
    body: emptyText(),
    buttonLabel: emptyText(),
    imageUrl: '',
    actionUrl: '',
    fields: [],
});
const id = (prefix: string) => `${prefix}_${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}`;
const newOption = () => ({ value: id('option'), label: emptyText() });
const newField = (type: AnnouncementFieldType = 'text'): AnnouncementField => ({
    id: id('field'),
    type,
    required: false,
    label: emptyText(),
    options: type === 'radio' || type === 'select' ? [newOption(), newOption()] : [],
});

const AnnouncementsSection = () => {
    const { language } = useLanguage();
    const t = announcementTranslations[language];
    const [kind, setKind] = useState<AnnouncementKind>('notice');
    const [locale, setLocale] = useState<Language>('ru');
    const [ttlHours, setTtlHours] = useState(168);
    const [payload, setPayload] = useState(emptyPayload);
    const [image, setImage] = useState<File>();
    const [imagePreview, setImagePreview] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<'invalid' | 'imageError' | 'saveError' | null>(null);
    const [notice, setNotice] = useState(false);
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [list, setList] = useState<AnnouncementPage<AnnouncementSummary> | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [responsePage, setResponsePage] = useState(1);
    const [detail, setDetail] = useState<Announcement | null>(null);
    const [responses, setResponses] = useState<AnnouncementPage<AnnouncementReceipt> | null>(null);
    const [responsesError, setResponsesError] = useState(false);
    const interactive = kind === 'form' || kind === 'poll';
    const visiblePayload = {
        ...payload,
        fields: interactive ? payload.fields : [],
        imageUrl: imagePreview || payload.imageUrl,
    };

    useEffect(() => {
        if (!image) {
            setImagePreview('');
            return;
        }
        const url = URL.createObjectURL(image);
        setImagePreview(url);
        return () => URL.revokeObjectURL(url);
    }, [image]);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setLoadError(false);
        void getAnnouncements(page, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setList(result);
            })
            .catch(() => {
                if (!controller.signal.aborted) setLoadError(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [page, attempt]);

    useEffect(() => {
        if (selectedId === null) return;
        const controller = new AbortController();
        setResponses(null);
        setDetail(null);
        setResponsesError(false);
        void Promise.all([
            getAnnouncement(selectedId, controller.signal),
            getAnnouncementResponses(selectedId, responsePage, controller.signal),
        ])
            .then(([item, result]) => {
                if (!controller.signal.aborted) {
                    setDetail(item);
                    setResponses(result);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setResponsesError(true);
            });
        return () => controller.abort();
    }, [selectedId, responsePage, attempt]);

    const changeField = (fieldId: string, changes: Partial<AnnouncementField>) =>
        setPayload((previous) => ({
            ...previous,
            fields: previous.fields.map((field) => (field.id === fieldId ? { ...field, ...changes } : field)),
        }));
    const changeText = (key: 'title' | 'body' | 'buttonLabel', value: string) =>
        setPayload((previous) => ({ ...previous, [key]: { ...previous[key], [locale]: value } }));
    const publish = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (busy) return;
        const fields = interactive
            ? payload.fields.map((field) => ({
                  ...field,
                  options: field.type === 'radio' || field.type === 'select' ? field.options : [],
              }))
            : [];
        if (
            !payload.title.ru.trim() ||
            !Number.isInteger(ttlHours) ||
            ttlHours < 1 ||
            ttlHours > 8760 ||
            (payload.actionUrl && !isAnnouncementUrl(payload.actionUrl)) ||
            (payload.imageUrl && !image && !isAnnouncementUrl(payload.imageUrl)) ||
            (kind === 'banner' && !image && !payload.imageUrl) ||
            (interactive && !fields.length) ||
            fields.some(
                (field) =>
                    !field.label.ru.trim() ||
                    ((field.type === 'select' || field.type === 'radio') &&
                        (field.options.length < 2 || field.options.some((option) => !option.label.ru.trim()))),
            )
        ) {
            setError('invalid');
            setLocale('ru');
            return;
        }
        setBusy(true);
        setError(null);
        setNotice(false);
        try {
            await createAnnouncement(
                kind,
                ttlHours,
                { ...payload, imageUrl: image ? '' : payload.imageUrl, fields },
                image,
            );
            setNotice(true);
            setPayload(emptyPayload());
            setImage(undefined);
            setKind('notice');
            setPage(1);
            setAttempt((value) => value + 1);
        } catch (cause) {
            setError(cause instanceof AnnouncementError && cause.status === 400 ? 'invalid' : 'saveError');
        } finally {
            setBusy(false);
        }
    };
    const toggle = async (item: AnnouncementSummary) => {
        setBusy(true);
        setError(null);
        try {
            await setAnnouncementActive(item.id, !item.active);
            setAttempt((value) => value + 1);
        } catch {
            setError('saveError');
        } finally {
            setBusy(false);
        }
    };
    const pager = (result: AnnouncementPage<unknown>, move: (next: number) => void) =>
        result.total > result.limit && (
            <nav className="announcements-admin__pagination" aria-label={t.pagination}>
                <button
                    className="announcement-button announcement-button--subtle"
                    type="button"
                    disabled={result.page <= 1 || busy}
                    onClick={() => move(result.page - 1)}
                >
                    {t.prev}
                </button>
                <span>
                    {t.pageOf
                        .replace('{page}', String(result.page))
                        .replace('{total}', String(Math.ceil(result.total / result.limit)))}
                </span>
                <button
                    className="announcement-button announcement-button--subtle"
                    type="button"
                    disabled={result.page * result.limit >= result.total || busy}
                    onClick={() => move(result.page + 1)}
                >
                    {t.next}
                </button>
            </nav>
        );

    return (
        <div className="announcements-admin">
            <SectionHeader title={t.adminTitle} subtitle={t.adminDescription} />
            <div className="announcements-admin__editor">
                <form className="announcements-admin__form" onSubmit={(event) => void publish(event)}>
                    <h3>{t.create}</h3>
                    <fieldset disabled={busy}>
                        <div className="announcements-admin__two">
                            <label>
                                {t.kind}
                                <select
                                    value={kind}
                                    onChange={(event) => {
                                        const next = event.target.value as AnnouncementKind;
                                        setKind(next);
                                        if ((next === 'poll' || next === 'form') && !payload.fields.length)
                                            setPayload((previous) => ({
                                                ...previous,
                                                fields: [newField(next === 'poll' ? 'radio' : 'text')],
                                            }));
                                    }}
                                >
                                    {Object.entries(t.kinds).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                {t.lifetime}
                                <input
                                    type="number"
                                    min={1}
                                    max={8760}
                                    required
                                    value={ttlHours}
                                    onChange={(event) => setTtlHours(Number(event.target.value))}
                                />
                            </label>
                        </div>
                        <p className="announcements-admin__hint">{t.lifetimeHelp}</p>
                        <div className="announcements-admin__language" role="group" aria-label={t.contentLanguage}>
                            {(['ru', 'en', 'zh'] as const).map((code) => (
                                <button
                                    key={code}
                                    type="button"
                                    aria-pressed={locale === code}
                                    onClick={() => setLocale(code)}
                                >
                                    {code === 'zh' ? 'CH' : code.toUpperCase()}
                                </button>
                            ))}
                        </div>
                        <p className="announcements-admin__hint">{t.translationHelp}</p>
                        <label>
                            {t.title}
                            <input
                                value={payload.title[locale]}
                                maxLength={160}
                                onChange={(event) => changeText('title', event.target.value)}
                            />
                        </label>
                        <label>
                            {t.body}
                            <textarea
                                rows={4}
                                value={payload.body[locale]}
                                maxLength={4000}
                                onChange={(event) => changeText('body', event.target.value)}
                            />
                        </label>
                        <label>
                            {t.image}
                            <input
                                key={image?.name ?? 'no-image'}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (
                                        file &&
                                        (file.size > 1024 * 1024 ||
                                            !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type))
                                    ) {
                                        setError('imageError');
                                        event.target.value = '';
                                        return;
                                    }
                                    setImage(file);
                                    setError(null);
                                }}
                            />
                            <small>{t.imageHelp}</small>
                        </label>
                        {image && (
                            <button
                                className="announcements-admin__small"
                                type="button"
                                onClick={() => setImage(undefined)}
                            >
                                <X size={16} aria-hidden="true" />
                                {t.removeImage}
                            </button>
                        )}
                        <label>
                            {t.imageUrl}
                            <input
                                inputMode="url"
                                value={payload.imageUrl}
                                disabled={!!image}
                                maxLength={2000}
                                onChange={(event) =>
                                    setPayload((previous) => ({ ...previous, imageUrl: event.target.value }))
                                }
                            />
                        </label>
                        <label>
                            {t.actionUrl}
                            <input
                                inputMode="url"
                                value={payload.actionUrl}
                                maxLength={2000}
                                onChange={(event) =>
                                    setPayload((previous) => ({ ...previous, actionUrl: event.target.value }))
                                }
                            />
                            <small>{t.urlHelp}</small>
                        </label>
                        {payload.actionUrl && (
                            <label>
                                {t.buttonLabel}
                                <input
                                    value={payload.buttonLabel[locale]}
                                    maxLength={160}
                                    onChange={(event) => changeText('buttonLabel', event.target.value)}
                                />
                            </label>
                        )}
                        {interactive && (
                            <div className="announcements-admin__fields">
                                <h4>{t.fields}</h4>
                                {payload.fields.map((field, index) => (
                                    <div className="announcements-admin__field-editor" key={field.id}>
                                        <div className="announcements-admin__field-top">
                                            <span>{String(index + 1).padStart(2, '0')}</span>
                                            <button
                                                className="announcements-admin__icon"
                                                type="button"
                                                aria-label={t.removeField}
                                                onClick={() =>
                                                    setPayload((previous) => ({
                                                        ...previous,
                                                        fields: previous.fields.filter((item) => item.id !== field.id),
                                                    }))
                                                }
                                            >
                                                <Trash2 size={17} aria-hidden="true" />
                                            </button>
                                        </div>
                                        <label>
                                            {t.fieldLabel}
                                            <input
                                                value={field.label[locale]}
                                                maxLength={160}
                                                onChange={(event) =>
                                                    changeField(field.id, {
                                                        label: { ...field.label, [locale]: event.target.value },
                                                    })
                                                }
                                            />
                                        </label>
                                        <label>
                                            {t.fieldType}
                                            <select
                                                value={field.type}
                                                onChange={(event) => {
                                                    const type = event.target.value as AnnouncementFieldType;
                                                    changeField(field.id, {
                                                        type,
                                                        ...((type === 'radio' || type === 'select') &&
                                                        !field.options.length
                                                            ? { options: [newOption(), newOption()] }
                                                            : {}),
                                                    });
                                                }}
                                            >
                                                {Object.entries(t.fieldTypes).map(([value, label]) => (
                                                    <option key={value} value={value}>
                                                        {label}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>
                                        <label className="announcements-admin__check">
                                            <input
                                                type="checkbox"
                                                checked={field.required}
                                                onChange={(event) =>
                                                    changeField(field.id, { required: event.target.checked })
                                                }
                                            />
                                            {t.required}
                                        </label>
                                        {(field.type === 'radio' || field.type === 'select') && (
                                            <div className="announcements-admin__options">
                                                <h5>{t.options}</h5>
                                                {field.options.map((option) => (
                                                    <div key={option.value}>
                                                        <label>
                                                            {t.optionLabel}
                                                            <input
                                                                maxLength={160}
                                                                value={option.label[locale]}
                                                                onChange={(event) =>
                                                                    changeField(field.id, {
                                                                        options: field.options.map((item) =>
                                                                            item.value === option.value
                                                                                ? {
                                                                                      ...item,
                                                                                      label: {
                                                                                          ...item.label,
                                                                                          [locale]: event.target.value,
                                                                                      },
                                                                                  }
                                                                                : item,
                                                                        ),
                                                                    })
                                                                }
                                                            />
                                                        </label>
                                                        <button
                                                            className="announcements-admin__icon"
                                                            type="button"
                                                            aria-label={t.removeOption}
                                                            onClick={() =>
                                                                changeField(field.id, {
                                                                    options: field.options.filter(
                                                                        (item) => item.value !== option.value,
                                                                    ),
                                                                })
                                                            }
                                                        >
                                                            <X size={16} aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                ))}
                                                <button
                                                    className="announcements-admin__small"
                                                    disabled={field.options.length >= 10}
                                                    type="button"
                                                    onClick={() =>
                                                        changeField(field.id, {
                                                            options: [...field.options, newOption()],
                                                        })
                                                    }
                                                >
                                                    <Plus size={16} aria-hidden="true" />
                                                    {t.addOption}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <button
                                    className="announcement-button announcement-button--subtle"
                                    type="button"
                                    disabled={payload.fields.length >= 10}
                                    onClick={() =>
                                        setPayload((previous) => ({
                                            ...previous,
                                            fields: [...previous.fields, newField()],
                                        }))
                                    }
                                >
                                    <Plus size={16} aria-hidden="true" />
                                    {t.addField}
                                </button>
                            </div>
                        )}
                        {error && (
                            <p className="announcements-admin__error" role="alert">
                                {t[error]}
                            </p>
                        )}
                        {notice && (
                            <p className="announcements-admin__notice" role="status">
                                {t.created}
                            </p>
                        )}
                        <button className="announcement-button" type="submit">
                            {busy ? t.publishing : t.publish}
                        </button>
                    </fieldset>
                </form>
                <aside className="announcements-admin__preview">
                    <h3>
                        <Eye size={18} aria-hidden="true" />
                        {t.preview}
                    </h3>
                    <p className="announcements-admin__hint">{t.previewHelp}</p>
                    <AnnouncementCard
                        preview
                        language={locale}
                        announcement={{
                            id: 0,
                            kind,
                            payload: visiblePayload,
                            expiresAt: new Date(Date.now() + 3600000).toISOString(),
                        }}
                    />
                </aside>
            </div>

            <h3 className="announcements-admin__section-title">{t.listTitle}</h3>
            {loading ? (
                <p role="status">{t.loading}</p>
            ) : loadError ? (
                <div role="alert">
                    <p>{t.loadError}</p>
                    <button
                        className="announcement-button announcement-button--subtle"
                        onClick={() => setAttempt((value) => value + 1)}
                    >
                        {t.retry}
                    </button>
                </div>
            ) : !list?.items.length ? (
                <p className="announcements-admin__empty">{t.empty}</p>
            ) : (
                <div className="announcements-admin__list">
                    {list.items.map((item) => (
                        <article className="announcements-admin__publication" key={item.id}>
                            <div className="announcements-admin__publication-top">
                                <span>{t.kinds[item.kind]}</span>
                                <span className={item.active ? 'is-active' : ''}>
                                    {item.active ? t.active : t.paused}
                                </span>
                            </div>
                            <h4>{announcementText(item.title, language)}</h4>
                            <p className="announcements-admin__hint">
                                {t.expires}: {new Date(item.expiresAt).toLocaleString(language)}
                            </p>
                            <dl>
                                {(['viewed', 'submitted', 'dismissed'] as const).map((key) => (
                                    <div key={key}>
                                        <dt>{t[key]}</dt>
                                        <dd>{item[key]}</dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="announcements-admin__actions">
                                <button
                                    type="button"
                                    className="announcement-button announcement-button--subtle"
                                    disabled={busy}
                                    onClick={() => void toggle(item)}
                                >
                                    {item.active ? t.pause : t.resume}
                                </button>
                                <button
                                    type="button"
                                    className="announcement-button"
                                    onClick={() => {
                                        setSelectedId(item.id);
                                        setResponsePage(1);
                                        setAttempt((value) => value + 1);
                                    }}
                                >
                                    <MessageSquare size={16} aria-hidden="true" />
                                    {t.results}
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}
            {list && !loading && !loadError && pager(list, setPage)}

            {selectedId !== null && (
                <section className="announcements-admin__responses" aria-label={t.responsesTitle}>
                    <div className="announcements-admin__responses-heading">
                        <h3>{t.responsesTitle}</h3>
                        <button
                            type="button"
                            className="announcements-admin__icon"
                            aria-label={t.closeResults}
                            onClick={() => setSelectedId(null)}
                        >
                            <X size={20} aria-hidden="true" />
                        </button>
                    </div>
                    {responsesError ? (
                        <div role="alert">
                            <p>{t.loadError}</p>
                            <button
                                type="button"
                                className="announcement-button announcement-button--subtle"
                                onClick={() => setAttempt((value) => value + 1)}
                            >
                                {t.retry}
                            </button>
                        </div>
                    ) : !detail || !responses ? (
                        <p role="status">{t.loading}</p>
                    ) : (
                        <>
                            <h4>{announcementText(detail.payload.title, language)}</h4>
                            {!responses.items.length ? (
                                <p>{t.responsesEmpty}</p>
                            ) : (
                                responses.items.map((receipt) => (
                                    <article className="announcements-admin__response" key={receipt.id}>
                                        <header>
                                            <strong>
                                                {t.user} #{receipt.userId}
                                            </strong>
                                            <span>{t.statuses[receipt.status]}</span>
                                        </header>
                                        <p className="announcements-admin__hint">
                                            {t.received}: {new Date(receipt.createdAt).toLocaleString(language)}
                                        </p>
                                        {receipt.status === 'submitted' && (
                                            <dl>
                                                {detail.payload.fields.map((field) => {
                                                    const answer = receipt.payload.answers[field.id];
                                                    const option = field.options.find((item) => item.value === answer);
                                                    return (
                                                        <div key={field.id}>
                                                            <dt>{announcementText(field.label, language)}</dt>
                                                            <dd>
                                                                {answer === undefined || answer === null
                                                                    ? t.noAnswer
                                                                    : option
                                                                      ? announcementText(option.label, language)
                                                                      : String(answer)}
                                                            </dd>
                                                        </div>
                                                    );
                                                })}
                                            </dl>
                                        )}
                                    </article>
                                ))
                            )}
                            {pager(responses, setResponsePage)}
                        </>
                    )}
                </section>
            )}
        </div>
    );
};

export default AnnouncementsSection;
