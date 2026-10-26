import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ageVerificationModalTranslations } from './lang';
import './AgeVerificationModal.scss';
import { useLanguage } from '../../../hooks/useLanguage';
import { ageInYears } from '../../../utils/age';

interface AgeVerificationModalProps {
    onClose: () => void;
    onConfirm: (birthDate: string) => void;
}

export const AgeVerificationModal = ({ onClose, onConfirm }: AgeVerificationModalProps) => {
    const { language } = useLanguage();
    const lang = ageVerificationModalTranslations[language];
    const [error, setError] = useState('');
    const dialog = useRef<HTMLDialogElement>(null);
    const id = useId();
    useEffect(() => {
        const element = dialog.current;
        const overflow = document.body.style.overflow;
        element?.showModal();
        document.body.style.overflow = 'hidden';
        return () => { element?.close(); document.body.style.overflow = overflow; };
    }, []);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const birthDate = new FormData(event.currentTarget).get('birthDate');
        const age = ageInYears(birthDate);
        if (typeof birthDate !== 'string' || age === null) { setError(lang.errors.emptyBirthDate); return; }
        onConfirm(birthDate);
        if (age < 18) setError(lang.errors.underAge);
    };

    return <dialog ref={dialog} className="age-modal" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
        onCancel={(event) => { event.preventDefault(); onClose(); }}
        onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <form className="age-modal__content" onSubmit={submit}>
            <span className="age-modal__icon" aria-hidden="true">18+</span>
            <h2 className="age-modal__title" id={`${id}-title`}>{lang.title}</h2>
            <p className="age-modal__description" id={`${id}-description`}>{lang.description}</p>
            <div className="age-modal__input-group">
                <label className="age-modal__label" htmlFor={`${id}-birth`}>{lang.label}</label>
                <input id={`${id}-birth`} name="birthDate" type="date" required className="age-modal__input"
                    aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
                    onChange={() => setError('')}
                    min="1900-01-01" max={new Date().toLocaleDateString('en-CA')} />
                {error && <span className="age-modal__error" id={`${id}-error`} role="alert">{error}</span>}
            </div>
            <div className="age-modal__buttons">
                <button type="button" className="age-modal__btn age-modal__btn--cancel" onClick={onClose}>{lang.buttons.cancel}</button>
                <button type="submit" className="age-modal__btn age-modal__btn--confirm">{lang.buttons.confirm}</button>
            </div>
        </form>
    </dialog>;
};
