import { useState } from 'react';
import type { CatalogLabel, PublicationGenreGroup } from '../../../../api/arts/publication.types';
import { useLanguage } from '../../../../hooks/useLanguage';
import { publicationTranslations } from './lang';

export function GenreOptions({ groups, caption }: { groups: PublicationGenreGroup[]; caption: (label: CatalogLabel) => string }) {
    return <>{groups.map(({ id, label, options }) => options.length === 1
        ? <option value={options[0].id} key={id}>{caption(options[0].label)}</option>
        : <optgroup label={caption(label)} key={id}>
            {options.map((option) => <option value={option.id} key={option.id}>{caption(option.label)}</option>)}
        </optgroup>)}</>;
}

export function GenreSuggestions({ tags, selected, onAdd }: { tags: CatalogLabel[]; selected: string[]; onAdd: (tag: string) => void }) {
    const [expanded, setExpanded] = useState(false);
    const { language } = useLanguage();
    const copy = publicationTranslations[language];
    const locale = language === 'zh' ? 'ch' : language;
    return <fieldset className="publication__suggestions">
        <legend>{copy.suggestedTags}</legend>
        <div className="publication__chips">
            {tags.slice(0, expanded ? tags.length : 5).map((tag) => {
                const name = tag[locale];
                const added = selected.some((item) => item.toLowerCase() === name.toLowerCase());
                return <button key={tag.ru} type="button" className="publication__chip" aria-pressed={added}
                    disabled={added || selected.length >= 20} onClick={() => onAdd(name)}>{name}</button>;
            })}
            {tags.length > 5 && <button className="publication__link" type="button" aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}>{expanded ? copy.fewerTags : copy.moreTags}</button>}
        </div>
    </fieldset>;
}
