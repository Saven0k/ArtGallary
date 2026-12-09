export type CatalogLabel = Record<'ru' | 'en' | 'ch', string>;
export type Dimension = 'width' | 'height' | 'depth' | 'weight';

export interface CatalogOption {
    id: string;
    label: CatalogLabel;
    selectable?: boolean;
    selectionKey?: string;
    childSelect?: string;
    children?: CatalogOption[];
    attributeOptions?: CatalogOption[];
    footnoteId?: string;
    isNone?: boolean;
}

export interface CatalogField {
    key: string;
    label: CatalogLabel;
    options: CatalogOption[];
    multiple?: boolean;
    maxSelected?: number;
    inheritToCategories?: boolean;
}

interface CatalogBranch {
    id: string;
    label: CatalogLabel;
    fields?: CatalogField[];
}

export interface CatalogArtType extends CatalogBranch {
    categories?: CatalogBranch[];
    dimensions: Dimension[];
}

export interface PublicationCatalog {
    schemaVersion: number;
    maxMultiple: number;
    artTypes: CatalogArtType[];
    childSelectors: Record<string, { label: CatalogLabel }>;
    footnotes: Record<string, { symbol: string; text: CatalogLabel }>;
    genres: PublicationGenreGroup[];
}

export interface GalleryGenre {
    id: string;
    label: CatalogLabel;
}

export interface PublicationGenre extends GalleryGenre {
    tags: CatalogLabel[];
    copyright?: boolean;
}

export interface PublicationGenreGroup extends GalleryGenre {
    artTypes: string[];
    options: PublicationGenre[];
}

export interface PublicationSelection {
    optionId: string;
    formatId?: string;
    attributeId?: string;
}

export interface PublicationDetails {
    version: number;
    artTypeId: string;
    categoryId?: string;
    genreKey?: string;
    fields: Record<string, PublicationSelection[]>;
    dimensions: Partial<Record<Dimension, number>>;
    year?: number;
    rentalOptIn: boolean;
}

export interface PublicationDisplay {
    type: string;
    category?: string;
    genre?: string;
    fields: { key: string; label: string; values: string[]; summaryValues?: string[] }[];
}
