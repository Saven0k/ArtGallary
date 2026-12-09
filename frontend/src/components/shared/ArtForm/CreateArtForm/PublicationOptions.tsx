import { useEffect, useId, useRef, useState } from 'react';
import type { CatalogField, CatalogLabel, CatalogOption, PublicationCatalog, PublicationSelection } from '../../../../api/arts/publication.types';
import type { PublicationCopy } from './lang';
import removeIcon from './icons/remove.svg';

type Caption = (label: CatalogLabel) => string;

function choices(option: CatalogOption) {
    return option.childSelect === 'format' ? [] : option.children ?? [];
}

function findOption(options: CatalogOption[], id: string): CatalogOption | undefined {
    for (const option of options) {
        if (option.id === id) return option;
        const child = findOption(choices(option), id);
        if (child) return child;
    }
}

export function PublicationPicker({ label, display, options, caption, choose, onSelect, placeholder }: {
    label: string;
    display: string;
    options: CatalogOption[];
    caption: Caption;
    choose: string;
    onSelect: (option: CatalogOption) => boolean;
    placeholder?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const picker = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const id = useId();
    useEffect(() => {
        if (!open) return;
        const closeOutside = (event: PointerEvent) => {
            if (!picker.current?.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', closeOutside);
        return () => document.removeEventListener('pointerdown', closeOutside);
    }, [open]);
    const close = () => { setOpen(false); trigger.current?.focus(); };
    const select = (option: CatalogOption) => { if (onSelect(option)) close(); };
    const list = (items: CatalogOption[]) => <ul className="publication__choices">
        {items.map((item) => {
            const children = choices(item);
            return <li key={item.id}>
                {children.length ? <details>
                    <summary>{caption(item.label)}</summary>
                    {item.selectable && <button type="button" onClick={() => select(item)}>{choose} {caption(item.label)}</button>}
                    {list(children)}
                </details> : <button type="button" onClick={() => select(item)}>{caption(item.label)}</button>}
            </li>;
        })}
    </ul>;
    return <div ref={picker} className="publication__picker" onKeyDown={(event) => {
        if (open && event.key === 'Escape') { event.stopPropagation(); close(); }
    }}>
        <span id={id + '-label'}>{label}</span>
        <button type="button" className="publication__select" ref={trigger} aria-labelledby={id + '-label ' + id + '-value'}
            data-placeholder={placeholder || undefined}
            aria-expanded={open} aria-controls={open ? id + '-choices' : undefined} onClick={() => setOpen(!open)}>
            <span id={id + '-value'}>{display}</span>
        </button>
        {open && <div id={id + '-choices'} className="publication__menu">{list(options)}</div>}
    </div>;
}

export function PublicationOptions({ field, catalog, selected, onChange, caption, copy }: {
    field: CatalogField;
    catalog: PublicationCatalog;
    selected: PublicationSelection[];
    onChange: (selected: PublicationSelection[]) => void;
    caption: Caption;
    copy: PublicationCopy;
}) {
    const [notice, setNotice] = useState('');
    const id = useId();
    const entries = selected.flatMap((entry) => {
        const option = findOption(field.options, entry.optionId);
        return option ? [{ entry, option }] : [];
    });
    const key = (option: CatalogOption) => option.selectionKey ?? option.id;
    const pick = (option: CatalogOption) => {
        if (field.multiple && entries.some(({ option: other }) => key(other) === key(option))) {
            setNotice(copy.duplicate);
            return false;
        }
        if (field.multiple && entries.length >= catalog.maxMultiple && !option.isNone) {
            setNotice(copy.limit);
            return false;
        }
        const entry = { optionId: option.id };
        setNotice('');
        onChange(field.multiple && !option.isNone
            ? [...entries.filter(({ option: other }) => !other.isNone).map(({ entry: value }) => value), entry]
            : [entry]);
        return true;
    };
    const label = caption(field.label);
    const single = field.multiple ? undefined : entries[0];
    const formats = single?.option.childSelect === 'format' ? single.option.children : undefined;
    const attributes = single?.option.attributeOptions;
    const footnotes = [...new Set(entries.flatMap(({ option }) => option.footnoteId ?? []))];
    return <div className="publication__option-field">
        <PublicationPicker label={label} display={single ? caption(single.option.label) : entries.length ? copy.choose : copy.fieldPlaceholders[field.key] ?? copy.choose}
            placeholder={!single}
            options={field.options} caption={caption} choose={copy.use} onSelect={pick} />
        {notice && <p className="publication__error-text" role="alert">{notice}</p>}
        {field.multiple && entries.length > 0 && <div className="publication__chips">
            {entries.map(({ entry, option }) => <button key={entry.optionId} type="button" className="publication__chip"
                aria-label={copy.remove + ' ' + caption(option.label)} onClick={() => {
                    setNotice('');
                    onChange(selected.filter((item) => item.optionId !== entry.optionId));
                }}>{caption(option.label)}<img src={removeIcon} alt="" /></button>)}
        </div>}
        {single && <div className="publication__refinements">
            {formats && <label>{caption(catalog.childSelectors.format.label)}
                <select className="publication__select" value={single.entry.formatId ?? ''} onChange={(event) =>
                    onChange([{ ...single.entry, formatId: event.target.value || undefined,
                        attributeId: event.target.value ? single.entry.attributeId : undefined }])}>
                    <option value="">{copy.choose}</option>
                    {formats.map((item) => <option key={item.id} value={item.id}>{caption(item.label)}</option>)}
                </select>
            </label>}
            {attributes && (!formats?.length || single.entry.formatId) && <fieldset className="publication__attributes" aria-label={copy.preparation}>
                {attributes.map((option) => <label key={option.id}>
                    <input type="checkbox" name={id} checked={single.entry.attributeId === option.id}
                        onChange={(event) => onChange([{ ...single.entry, attributeId: event.target.checked ? option.id : undefined }])} />
                    {caption(option.label)}
                </label>)}
            </fieldset>}
            <button type="button" className="publication__link" onClick={() => onChange([])}>{copy.clear}</button>
        </div>}
        {footnotes.map((footnote) => {
            const note = catalog.footnotes[footnote];
            return note && <p className="publication__hint" key={footnote}>{note.symbol} {caption(note.text)}</p>;
        })}
    </div>;
}
