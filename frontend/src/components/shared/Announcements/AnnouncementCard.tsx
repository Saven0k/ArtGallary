import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
    AnnouncementError,
    announcementText,
    isAnnouncementUrl,
    respondToAnnouncement,
    type Announcement,
} from '../../../api/announcements/main.api';
import type { Language } from '../../../context/LanguageContext';
import { announcementTranslations } from './lang';
import './Announcements.scss';

interface Props {
    announcement: Announcement;
    language: Language;
    onClose?: (answered?: boolean) => void;
    preview?: boolean;
}

const AnnouncementCard = ({ announcement, language, onClose, preview = false }: Props) => {
    const t = announcementTranslations[language];
    const p = announcement.payload;
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<'saveError' | 'expired' | 'alreadyAnswered' | null>(null);
    const [expired, setExpired] = useState(false);
    const request = useRef<AbortController | null>(null);
    useEffect(() => {
        const timer = setInterval(() => setExpired(Date.now() >= new Date(announcement.expiresAt).getTime()), 1000);
        return () => {
            clearInterval(timer);
            request.current?.abort();
        };
    }, [announcement.expiresAt]);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (preview || busy || sent || expired) return;
        const values = Object.fromEntries(
            p.fields.map((field) => {
                const value = answers[field.id]?.trim() ?? '';
                return [field.id, value === '' ? null : field.type === 'number' ? Number(value) : value];
            }),
        );
        const controller = new AbortController();
        request.current = controller;
        setBusy(true);
        setError(null);
        try {
            await respondToAnnouncement(announcement.id, 'submitted', values, controller.signal);
            if (!controller.signal.aborted) setSent(true);
        } catch (cause) {
            if (!controller.signal.aborted)
                setError(
                    cause instanceof AnnouncementError && cause.status === 410
                        ? 'expired'
                        : cause instanceof AnnouncementError && cause.status === 409
                          ? 'alreadyAnswered'
                          : 'saveError',
                );
        } finally {
            if (!controller.signal.aborted) setBusy(false);
        }
    };

    const action = isAnnouncementUrl(p.actionUrl) && !expired && !sent;
    const caption = announcementText(p.buttonLabel, language) || t.more;
    return (
        <div className={`announcement-card announcement-card--${announcement.kind}`}>
            <div className="announcement-card__eyebrow">{t.eyebrow}</div>
            <span className="announcement-card__kind">{t.kinds[announcement.kind]}</span>
            {p.imageUrl && (
                <img className="announcement-card__image" src={p.imageUrl} alt={announcementText(p.title, language)} />
            )}
            <h2 id={preview ? undefined : 'announcement-title'}>{announcementText(p.title, language)}</h2>
            {announcementText(p.body, language) && (
                <p className="announcement-card__body">{announcementText(p.body, language)}</p>
            )}
            {sent ? (
                <div className="announcement-card__success" role="status">
                    <CheckCircle2 size={36} aria-hidden="true" />
                    <p>{t.success}</p>
                </div>
            ) : (
                p.fields.length > 0 && (
                    <form onSubmit={(event) => void submit(event)}>
                        <fieldset disabled={busy || expired || (!!error && error !== 'saveError')}>
                            <legend className="announcement-card__hint">{t.requiredHint}</legend>
                            {p.fields.map((field) => {
                                const label = announcementText(field.label, language);
                                const id = `${preview ? 'preview-' : ''}${field.id}`;
                                const common = {
                                    id,
                                    name: field.id,
                                    required: field.required,
                                    value: answers[field.id] ?? '',
                                    onChange: (
                                        event: React.ChangeEvent<
                                            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
                                        >,
                                    ) => setAnswers((previous) => ({ ...previous, [field.id]: event.target.value })),
                                };
                                return field.type === 'radio' ? (
                                    <fieldset className="announcement-card__choices" key={field.id}>
                                        <legend>
                                            {label}
                                            {field.required && <span aria-hidden="true"> *</span>}
                                        </legend>
                                        {field.options.map((option) => (
                                            <label key={option.value}>
                                                <input
                                                    type="radio"
                                                    name={id}
                                                    value={option.value}
                                                    checked={answers[field.id] === option.value}
                                                    required={field.required}
                                                    onChange={() =>
                                                        setAnswers((previous) => ({
                                                            ...previous,
                                                            [field.id]: option.value,
                                                        }))
                                                    }
                                                />
                                                <span>{announcementText(option.label, language)}</span>
                                            </label>
                                        ))}
                                    </fieldset>
                                ) : (
                                    <label className="announcement-card__field" htmlFor={id} key={field.id}>
                                        <span>
                                            {label}
                                            {field.required && <span aria-hidden="true"> *</span>}
                                        </span>
                                        {field.type === 'textarea' ? (
                                            <textarea {...common} rows={4} maxLength={2000} />
                                        ) : field.type === 'select' ? (
                                            <select {...common}>
                                                <option value="">{t.select}</option>
                                                {field.options.map((option) => (
                                                    <option key={option.value} value={option.value}>
                                                        {announcementText(option.label, language)}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                {...common}
                                                type={field.type}
                                                {...(field.type === 'number'
                                                    ? { step: 'any', min: -1e12, max: 1e12 }
                                                    : { maxLength: field.type === 'email' ? 254 : 2000 })}
                                            />
                                        )}
                                    </label>
                                );
                            })}
                        </fieldset>
                        {(error || expired) && (
                            <p className="announcement-card__error" role="alert">
                                {t[expired ? 'expired' : error!]}
                            </p>
                        )}
                        <button
                            className="announcement-button"
                            disabled={preview || busy || expired || (!!error && error !== 'saveError')}
                            type="submit"
                        >
                            {busy ? t.sending : t.submit}
                        </button>
                    </form>
                )
            )}
            {action &&
                (p.actionUrl.startsWith('/') ? (
                    <Link
                        className="announcement-button"
                        to={p.actionUrl}
                        onClick={preview ? (event) => event.preventDefault() : () => onClose?.()}
                    >
                        {caption}
                        <ArrowUpRight size={18} aria-hidden="true" />
                    </Link>
                ) : (
                    <a
                        className="announcement-button"
                        href={p.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={preview ? (event) => event.preventDefault() : () => onClose?.()}
                    >
                        {caption}
                        <ArrowUpRight size={18} aria-hidden="true" />
                    </a>
                ))}
            {!preview && (
                <button
                    className="announcement-button announcement-button--subtle"
                    type="button"
                    disabled={busy}
                    onClick={() => onClose?.(sent || expired || error === 'alreadyAnswered' || error === 'expired')}
                >
                    {sent || !p.fields.length ? t.done : t.skip}
                </button>
            )}
            <p className="announcement-card__hint">{t.optional}</p>
        </div>
    );
};

export default AnnouncementCard;
