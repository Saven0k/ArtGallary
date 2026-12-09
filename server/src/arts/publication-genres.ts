import { BadRequestException } from '@nestjs/common';
import { genreTags } from './genre-tags';

type Labels = Record<'ru' | 'en' | 'ch', string>;
type GenreOption = { id: string; label: Labels; tags: Labels[]; copyright?: true };
export type GenreGroup = { id: string; label: Labels; artTypes: string[]; options: GenreOption[]; legacyTitles: string[] };
export type GalleryGenre = { id: string; label: Labels };

const all = ['painting', 'graphic-art', 'mosaic-and-stained-glass', 'sculpture'];
const twoDimensional = all.slice(0, 2);
const labels = (ru: string, en: string, ch: string): Labels => ({ ru, en, ch });

function option(id: string, label: Labels, copyright = false): GenreOption {
  return { id, label, tags: genreTags(id), ...(copyright && { copyright: true }) };
}

function group(id: string, label: Labels, artTypes = all): GenreGroup {
  return { id, label, artTypes, options: [option(id, label)], legacyTitles: [label.ru] };
}

export const publicationGenres: GenreGroup[] = [
  {
    id: 'portrait',
    label: labels('Портрет / Автопортрет', 'Portrait / Self-portrait', '肖像 / 自画像'),
    artTypes: all,
    options: [
      option('portrait', labels('Портрет', 'Portrait', '肖像')),
      option('self-portrait', labels('Автопортрет', 'Self-portrait', '自画像')),
    ],
    legacyTitles: ['Портрет', 'Автопортрет', 'Портретная', 'Портрет / Автопортрет'],
  },
  {
    id: 'landscape',
    label: labels('Пейзаж', 'Landscape', '风景'),
    artTypes: all,
    options: [
      option('landscape', labels('Пейзаж', 'Landscape', '风景')),
      option('cityscape', labels('Городской пейзаж', 'Cityscape', '城市风景')),
      option('rural-landscape', labels('Сельский пейзаж', 'Rural landscape', '乡村风景')),
    ],
    legacyTitles: ['Пейзаж', 'Пейзажная', 'Городской пейзаж', 'Сельский пейзаж'],
  },
  group('still-life', labels('Натюрморт', 'Still life', '静物')),
  group('abstract', labels('Абстрактный жанр', 'Abstract', '抽象艺术')),
  group('marine', labels('Маринистика', 'Marine art', '海洋艺术')),
  group('nude', labels('Обнажённая натура (Ню)', 'Nude', '人体艺术')),
  {
    id: 'everyday-life',
    label: labels('Бытовой жанр / Жанровая сцена', 'Everyday life / Genre scene', '生活题材 / 风俗场景'),
    artTypes: all,
    options: [
      option('everyday-life', labels('Бытовой жанр', 'Everyday life', '生活题材')),
      option('genre-scene', labels('Жанровая сцена', 'Genre scene', '风俗场景')),
    ],
    legacyTitles: ['Бытовой жанр', 'Жанровая сцена', 'Бытовой жанр / Жанровая сцена'],
  },
  group('animal', labels('Анималистика (Животные)', 'Animal art', '动物艺术')),
  group('floral', labels('Флористический жанр (Цветы и растения)', 'Floral and botanical art', '花卉与植物艺术')),
  {
    id: 'religious',
    label: labels('Религиозный жанр / Иконопись', 'Religious art / Icon painting', '宗教艺术 / 圣像画'),
    artTypes: all,
    options: [
      option('religious', labels('Религиозный жанр', 'Religious art', '宗教艺术')),
      option('icon-painting', labels('Иконопись', 'Icon painting', '圣像画')),
    ],
    legacyTitles: ['Религиозный жанр', 'Иконопись', 'Религиозный жанр / Иконопись'],
  },
  group('allegory', labels('Аллегория', 'Allegory', '寓意画')),
  {
    id: 'mythological',
    label: labels('Мифологический / Сказочно-былинный', 'Mythological / Folklore and epics', '神话 / 民间传说与史诗'),
    artTypes: all,
    options: [
      option('mythological', labels('Мифологический', 'Mythological', '神话')),
      option('folklore', labels('Сказочно-былинный', 'Folklore and epics', '民间传说与史诗')),
    ],
    legacyTitles: ['Мифологический', 'Сказочно-былинный', 'Мифологический / Сказочно-былинный'],
  },
  group('historical', labels('Исторический жанр', 'Historical art', '历史题材')),
  group('battle', labels('Батальный жанр', 'Battle art', '战争题材'), all.slice(0, 3)),
  {
    ...group('fan-art', labels('Фан-арт', 'Fan art', '同人艺术')),
    options: [option('fan-art', labels('Фан-арт*', 'Fan art*', '同人艺术*'), true)],
  },
  {
    ...group('game-art', labels('Game Art', 'Game art', '游戏美术')),
    options: [option('game-art', labels('Game Art*', 'Game art*', '游戏美术*'), true)],
  },
  group('science-art', labels('Science Art', 'Science art', '科学艺术'), [...twoDimensional, 'sculpture']),
  group('caricature', labels('Карикатура', 'Caricature', '讽刺漫画'), twoDimensional),
  group('original', labels('Авторский жанр', 'Original genre', '原创题材')),
  group('ornament', labels('Орнамент', 'Ornament', '装饰纹样'), all.slice(2)),
];

export const galleryGenres: GalleryGenre[] = publicationGenres.map(({ id, label }) => ({
  id,
  label: id === 'portrait' ? publicationGenres[0].options[0].label : label,
}));

export function getPublicationGenre(id: unknown, artTypeId: string): GenreOption {
  for (const group of publicationGenres) {
    if (!group.artTypes.includes(artTypeId)) continue;
    const option = group.options.find((item) => item.id === id);
    if (option) return option;
  }
  throw new BadRequestException('Genre is unavailable for this art type');
}
