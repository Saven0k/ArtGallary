import { translatedValue } from '../../../../utils/translations';

export type Language = 'ru' | 'en' | 'zh';

export const authorsTranslations = {
    ru: {
        page: {
            title: 'Авторы',
        },
        filter: {
            all: 'Все',
            title: 'Фильтр по профессиям'
        },
        authorCard: {
            viewWorks: 'Смотреть работы',
            empty: 'Тут пока ничего нет'
        },
        authorList: {
            loadError: 'Не удалось загрузить авторов',
            retry: 'Попробовать снова',
            loading: 'Загрузка...',
            empty: 'Пусто',
            showMore: 'Показать ещё'
        }
    },
    en: {
        page: {
            title: 'Authors',
        },
        filter: {
            all: 'All',
            title: 'Filter by professions'
        },
        authorCard: {
            viewWorks: 'View works',
            empty: 'Nothing here yet'
        },
        authorList: {
            loadError: 'Failed to load authors',
            retry: 'Try again',
            loading: 'Loading...',
            empty: 'Empty',
            showMore: 'Show more'
        }
    },
    zh: {
        page: {
            title: '作者',
        },
        filter: {
            all: '全部',
            title: '按职业筛选'
        },
        authorCard: {
            viewWorks: '查看作品',
            empty: '这里还没有内容'
        },
        authorList: {
            loadError: '无法加载作者',
            retry: '重试',
            loading: '加载中...',
            empty: '空',
            showMore: '显示更多'
        }
    }
};

export const getTranslation = (lang: Language, path: string): string => {
    return translatedValue(authorsTranslations[lang], path);
};

export const useAuthorsTranslation = (lang: Language) => {
    return {
        t: (path: string) => getTranslation(lang, path),
        translations: authorsTranslations[lang]
    };
};
