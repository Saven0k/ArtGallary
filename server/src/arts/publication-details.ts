import { BadRequestException } from '@nestjs/common';
import catalog from './publication-catalog.json';
import { getPublicationGenre, publicationGenres, type GenreGroup } from './publication-genres';

type Labels = Record<'ru' | 'en' | 'ch', string>;
type Dimension = 'width' | 'height' | 'depth' | 'weight';
interface Option {
  id: string;
  label: Labels;
  selectable?: boolean;
  selectionKey?: string;
  childSelect?: string;
  children?: Option[];
  attributeOptions?: Option[];
  isNone?: boolean;
}
interface Field {
  key: string;
  label: Labels;
  options: Option[];
  multiple?: boolean;
  maxSelected?: number;
  inheritToCategories?: boolean;
}
interface Branch {
  id: string;
  label: Labels;
  fields?: Field[];
}
interface ArtType extends Branch {
  categories?: Branch[];
  dimensions: Dimension[];
}
export interface PublicationCatalog {
  schemaVersion: number;
  maxMultiple: number;
  artTypes: ArtType[];
  childSelectors: Record<string, { label: Labels }>;
  footnotes: Record<string, { symbol: string; text: Labels }>;
  genres: GenreGroup[];
}
interface Selection {
  optionId: string;
  formatId?: string;
  attributeId?: string;
}
export interface PublicationDetails {
  version: number;
  artTypeId: string;
  categoryId?: string;
  genreKey?: string;
  fields: Record<string, Selection[]>;
  dimensions: Partial<Record<Dimension, number>>;
  year?: number;
  rentalOptIn: boolean;
}

export interface PublicationDisplay {
  type: string;
  category?: string;
  genre?: string;
  fields: { key: string; label: string; values: string[]; summaryValues: string[] }[];
}

export const publicationCatalog: PublicationCatalog = {
  schemaVersion: catalog.schemaVersion,
  maxMultiple: 20,
  artTypes: catalog.artTypes.map((type) => ({
    ...type,
    dimensions: type.id === 'sculpture'
      ? ['width', 'height', 'depth', 'weight']
      : ['width', 'height'],
  })),
  childSelectors: catalog.childSelectors,
  footnotes: catalog.footnotes,
  genres: publicationGenres,
};

function invalid(): never {
  throw new BadRequestException('Invalid artwork publication details');
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function keys(value: Record<string, unknown>, allowed: readonly string[]) {
  if (Object.keys(value).some((key) => !allowed.includes(key))) invalid();
}

function optionById(options: Option[], id: unknown): Option | undefined {
  for (const option of options) {
    if (option.id === id) return option;
    if (option.childSelect !== 'format' && option.children?.length) {
      const child = optionById(option.children, id);
      if (child) return child;
    }
  }
}

function branchFields(type: ArtType, category?: Branch): Field[] {
  const fields = type.fields ?? [];
  return category
    ? [...fields.filter((field) => field.inheritToCategories), ...(category.fields ?? [])]
    : fields;
}

export function describePublication(
  details: PublicationDetails | null | undefined,
  language: string,
): PublicationDisplay | null {
  if (!details) return null;
  const type = publicationCatalog.artTypes.find((branch) => branch.id === details.artTypeId);
  if (!type) return null;
  const category = type.categories?.find((branch) => branch.id === details.categoryId);
  const lang = language === 'zh' || language === 'ch' ? 'ch' : language === 'en' ? 'en' : 'ru';
  const genre = publicationGenres.flatMap((group) => group.options).find((option) => option.id === details.genreKey);
  return {
    type: type.label[lang],
    ...(category && { category: category.label[lang] }),
    ...(genre && { genre: genre.label[lang].replace(/\*$/, '') }),
    fields: branchFields(type, category).flatMap((field) => {
      const options = (details.fields?.[field.key] ?? []).flatMap((selection) => {
        const option = optionById(field.options, selection.optionId);
        if (!option || option.isNone) return [];
        const format = option.childSelect === 'format'
          ? option.children?.find((item) => item.id === selection.formatId && !item.isNone)?.label[lang]
          : undefined;
        const attribute = option.attributeOptions?.find((item) => item.id === selection.attributeId)?.label[lang];
        return [{ name: option.label[lang], description: [option.label[lang], attribute, format].filter(Boolean).join(', ') }];
      });
      return options.length ? [{
        key: field.key,
        label: field.label[lang],
        values: options.map(({ description }) => description),
        summaryValues: options.map(({ name }) => name),
      }] : [];
    }),
  };
}

function readSelections(field: Field, value: unknown): Selection[] {
  const maximum = field.multiple ? publicationCatalog.maxMultiple : field.maxSelected ?? 1;
  if (!Array.isArray(value) || value.length > maximum) invalid();
  const seen = new Set<string>();
  return value.map((raw) => {
    const item = record(raw);
    keys(item, ['optionId', 'formatId', 'attributeId']);
    const option = optionById(field.options, item.optionId);
    if (!option || (option.children?.length && !option.selectable)) invalid();
    const key = option.selectionKey ?? option.id;
    if (seen.has(key) || (option.isNone && value.length !== 1)) invalid();
    seen.add(key);
    const selection: Selection = { optionId: option.id };
    if (item.formatId !== undefined) {
      const format = option.childSelect === 'format' && option.children?.find((o) => o.id === item.formatId);
      if (!format) invalid();
      selection.formatId = format.id;
    }
    if (item.attributeId !== undefined) {
      const attribute = option.attributeOptions?.find((o) => o.id === item.attributeId);
      if (!attribute) invalid();
      selection.attributeId = attribute.id;
    }
    return selection;
  });
}

export function parsePublicationDetails(raw?: string): PublicationDetails | null {
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || raw.length > 12000) invalid();
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    invalid();
  }
  const value = record(payload);
  keys(value, ['version', 'artTypeId', 'categoryId', 'genreKey', 'fields', 'dimensions', 'year', 'rentalOptIn']);
  if (value.version !== publicationCatalog.schemaVersion || typeof value.rentalOptIn !== 'boolean') invalid();
  const type = publicationCatalog.artTypes.find((branch) => branch.id === value.artTypeId);
  if (!type) invalid();
  const category = type.categories?.find((branch) => branch.id === value.categoryId);
  if (type.categories?.length ? !category : value.categoryId !== undefined) invalid();
  const genre = value.genreKey === undefined ? undefined : getPublicationGenre(value.genreKey, type.id);
  const fields = branchFields(type, category);
  const selections: PublicationDetails['fields'] = {};
  for (const [key, entries] of Object.entries(record(value.fields))) {
    const field = fields.find((candidate) => candidate.key === key);
    if (!field) invalid();
    selections[field.key] = readSelections(field, entries);
  }
  const dimensions = record(value.dimensions);
  keys(dimensions, type.dimensions);
  const size: PublicationDetails['dimensions'] = {};
  for (const key of type.dimensions) {
    const number = dimensions[key];
    if (number === undefined) continue;
    if (typeof number !== 'number' || !Number.isFinite(number) || number <= 0 || number > 1_000_000) invalid();
    size[key] = number;
  }
  const year = value.year;
  if (year !== undefined && (typeof year !== 'number' || !Number.isInteger(year) || year < 1 || year > 9999)) invalid();
  return {
    version: publicationCatalog.schemaVersion,
    artTypeId: type.id,
    ...(category && { categoryId: category.id }),
    ...(genre && { genreKey: genre.id }),
    fields: selections,
    dimensions: size,
    ...(typeof year === 'number' && { year }),
    rentalOptIn: value.rentalOptIn,
  };
}
