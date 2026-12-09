type TagLabels = { ru: string; en: string; ch: string };

const pools = {
  nature: 'Свет/Light/光线;Тень/Shadow/阴影;Сезон/Season/季节;Воздух/Air/空气;Палитра/Palette/色调;Вода/Water/水;Зелень/Greenery/绿意;Растительность/Vegetation/植被;Утро/Morning/清晨;Закат/Sunset/日落;Спокойствие/Calm/宁静;Движение/Motion/运动;Фактура/Texture/质感;Детали/Details/细节;Цветовой переход/Color gradient/色彩渐变;Силуэт/Silhouette/剪影;Контраст/Contrast/对比;Настроение/Mood/氛围;Композиция/Composition/构图;На пленэре/En plein air/户外写生',
  people: 'Жест/Gesture/手势;Свет/Light/光线;Мимика/Expression/表情;Внимание/Attention/专注;Образ/Figure/形象;Характер/Personality/个性;Контур/Outline/轮廓;Пропорции/Proportion/比例;Цвет/Color/色彩;Этюд/Study/习作;Тени/Shadows/阴影;Пластика/Movement/形体表现;Детали/Details/细节;Настроение/Mood/氛围;Линия/Line/线条;Наблюдение/Observation/观察;Композиция/Composition/构图;Присутствие/Presence/存在感;Динамика/Dynamics/动感;Контраст/Contrast/对比',
  place: 'Пространство/Space/空间;Свет/Light/光线;Детали/Details/细节;Современность/Modern life/现代生活;Перспектива/Perspective/透视;Наблюдение/Observation/观察;Движение/Motion/运动;Композиция/Composition/构图;Настроение/Atmosphere/氛围;Мгновение/Moment/瞬间;Жизнь/Life/生活;Прогулка/Walk/漫步;Место/Place/地点;День/Daylight/白天;Вечер/Evening/傍晚;Цветовой акцент/Color accent/色彩强调;Окна/Windows/窗户;Глубина/Depth/纵深;Тени/Shadows/阴影;Стиль/Style/风格',
  objects: 'Композиция/Composition/构图;Фактура/Texture/质感;Стол/Table/桌子;Свет/Light/光线;Тени/Shadows/阴影;Стекло/Glass/玻璃;Керамика/Ceramics/陶瓷;Поверхность/Surface/表面;Материалы/Materials/材料;Цвет/Color/色彩;Форма/Shape/形状;Органика/Organic forms/有机形态;Светотень/Chiaroscuro/明暗对照;Детали/Details/细节;Контраст/Contrast/对比;Интерьер/Interior/室内;Отражение/Reflection/倒影;Складки/Folds/褶皱;Равновесие/Balance/平衡;Наблюдение/Observation/观察',
  form: 'Композиция/Composition/构图;Линии/Lines/线条;Фактура/Texture/质感;Контраст/Contrast/对比;Цветовой акцент/Color accent/色彩强调;Объём/Volume/体积;Пространство/Space/空间;Динамика/Dynamics/动感;Слой/Layer/层次;Равновесие/Balance/平衡;Материалы/Materials/材料;Структура/Structure/结构;Детали/Details/细节;Свет/Light/光线;Переход/Transition/过渡;Пропорции/Proportions/比例;Минимализм/Minimalism/极简主义;Палитра/Palette/色调;Тон/Tone/色调层次;Поверхность/Surface/表面',
  story: 'Сюжет/Narrative/叙事;Персонажи/Characters/人物;Истоки/Origins/起源;Мотив/Motif/母题;Культура/Culture/文化;Жест/Gesture/手势;Драматизм/Drama/戏剧性;Традиция/Tradition/传统;Образность/Imagery/意象;Память/Memory/记忆;Время/Time/时间;Знаки/Signs/符号;Композиция/Composition/构图;Одежда/Clothing/服装;Детали/Details/细节;Место действия/Setting/故事背景;Интерпретация/Interpretation/诠释;Наследие/Heritage/文化遗产;Человеческая фигура/Human figure/人体形象;Атмосфера/Atmosphere/氛围',
  illustration: 'Иллюстрация/Illustration/插画;Линия/Line/线条;Силуэт/Silhouette/剪影;Эскиз/Sketch/草图;Стилизация/Stylization/风格化;Движение/Motion/运动;Цвет/Color/色彩;Контур/Outline/轮廓;Образ/Design/形象;Выразительность/Expressiveness/表现力;Сцена/Scene/场景;История/Story/故事;Детали/Details/细节;Композиция/Composition/构图;Образность/Imagery/意象;Контраст/Contrast/对比;Мимика/Facial expression/表情;Эмоции/Emotions/情绪;Настроение/Mood/氛围;Дизайн персонажа/Character design/角色设计',
};

const genres: Record<string, [keyof typeof pools, string]> = {
  'portrait': ['people', 'Лицо/Face/面容;Взгляд/Gaze/目光;Характер/Character/性格;Модель/Sitter/模特;Сходство/Likeness/相似性'],
  'self-portrait': ['people', 'Самопознание/Self-discovery/自我探索;Зеркало/Mirror/镜子;Художник/Artist/艺术家;Идентичность/Identity/身份认同;Отражение/Reflection/倒影'],
  'landscape': ['nature', 'Природа/Nature/自然;Горизонт/Horizon/地平线;Небо/Sky/天空;Горы/Mountains/山峦;Река/River/河流'],
  'cityscape': ['place', 'Архитектура/Architecture/建筑;Улица/Street/街道;Город/City/城市;Здания/Buildings/楼宇;Огни города/City lights/城市灯火'],
  'rural-landscape': ['nature', 'Деревня/Village/村庄;Поля/Fields/田野;Сельский дом/Country house/乡间小屋;Просёлок/Country lane/乡间小路;Сенокос/Haymaking/割草'],
  'still-life': ['objects', 'Предметы/Objects/物品;Фрукты/Fruit/水果;Посуда/Tableware/餐具;Ваза/Vase/花瓶;Драпировка/Drapery/织物'],
  'abstract': ['form', 'Форма/Form/形态;Цвет/Color/色彩;Геометрия/Geometry/几何;Ритм/Rhythm/节奏;Экспрессия/Expression/表现力'],
  'marine': ['nature', 'Море/Sea/大海;Волны/Waves/波浪;Берег/Coast/海岸;Морской ветер/Sea breeze/海风;Корабли/Ships/船只'],
  'nude': ['people', 'Фигура/Figure/人物形体;Анатомия/Anatomy/解剖;Пластика тела/Body movement/肢体动态;Поза/Pose/姿态;Пропорции/Proportions/比例'],
  'everyday-life': ['place', 'Повседневность/Everyday life/日常生活;Дом/Home/家;Семья/Family/家庭;Традиции/Traditions/传统;Быт/Routine/日常习惯'],
  'genre-scene': ['place', 'Сюжет/Story/故事;Сцена/Scene/场景;Персонажи/Characters/人物;Встреча/Encounter/相遇;Разговор/Conversation/交谈'],
  'animal': ['nature', 'Животные/Animals/动物;Дикая природа/Wildlife/野生动物;Птицы/Birds/鸟类;Домашние животные/Pets/宠物;Шерсть/Fur/皮毛'],
  'floral': ['nature', 'Цветы/Flowers/花卉;Растения/Plants/植物;Природа/Nature/自然;Ботаника/Botany/植物学;Букет/Bouquet/花束'],
  'religious': ['story', 'Вера/Faith/信仰;Священный сюжет/Sacred story/神圣故事;Храм/Temple/寺庙;Молитва/Prayer/祈祷;Духовность/Spirituality/灵性'],
  'icon-painting': ['story', 'Икона/Icon/圣像;Лик/Sacred visage/神圣面容;Позолота/Gilding/镀金;Нимб/Halo/光环;Темпера/Tempera/蛋彩画'],
  'allegory': ['story', 'Символ/Symbol/象征;Метафора/Metaphor/隐喻;Подтекст/Subtext/潜台词;Персонификация/Personification/拟人;Иносказание/Allegorical language/寓言表达'],
  'mythological': ['story', 'Миф/Myth/神话;Божества/Deities/神祇;Герои/Heroes/英雄;Легенда/Legend/传说;Мифическое существо/Mythical creature/神话生物'],
  'folklore': ['story', 'Сказка/Fairy tale/童话;Былина/Bylina/俄罗斯英雄史诗;Фольклор/Folklore/民间传说;Волшебство/Magic/魔法;Народный герой/Folk hero/民间英雄'],
  'historical': ['story', 'История/History/历史;Эпоха/Era/时代;Костюм/Costume/服饰;Реконструкция/Reconstruction/历史重现;Память/Memory/记忆'],
  'battle': ['story', 'Сражение/Battle/战役;Военная история/Military history/军事史;Солдаты/Soldiers/士兵;Подвиг/Act of heroism/英雄事迹;Противостояние/Conflict/对抗'],
  'fan-art': ['illustration', 'Фэндом/Fandom/粉丝圈;Персонаж/Character/角色;Оммаж/Homage/致敬;Вселенная/Universe/虚构世界;Переосмысление/Reinterpretation/再诠释'],
  'game-art': ['illustration', 'Концепт-арт/Concept art/概念艺术;Игровой мир/Game world/游戏世界;Игровой персонаж/Game character/游戏角色;Окружение/Environment/环境设计;Реквизит/Props/道具'],
  'science-art': ['form', 'Наука/Science/科学;Эксперимент/Experiment/实验;Технологии/Technology/技术;Исследование/Research/研究;Модель/Model/模型'],
  'caricature': ['illustration', 'Сатира/Satire/讽刺;Юмор/Humor/幽默;Преувеличение/Exaggeration/夸张;Шарж/Caricature portrait/夸张肖像;Ирония/Irony/反讽'],
  'original': ['form', 'Концепция/Concept/构想;Авторский стиль/Personal style/个人风格;Поиск/Exploration/探索;Интерпретация/Interpretation/诠释;Эксперимент/Experiment/实验'],
  'ornament': ['form', 'Узор/Pattern/图案;Повторение/Repetition/重复;Декор/Decoration/装饰;Симметрия/Symmetry/对称;Мотив/Motif/母题'],
};

export function genreTags(genre: string): TagLabels[] {
  const [pool, featured] = genres[genre];
  const tags = (featured + ';' + pools[pool]).split(';').map((item) => {
    const [ru, en, ch] = item.split('/');
    return { ru, en, ch };
  });
  const unique: TagLabels[] = [];
  for (const tag of tags) {
    if (!unique.some((item) => item.ru === tag.ru || item.en === tag.en || item.ch === tag.ch)) unique.push(tag);
  }
  return unique.slice(0, 20);
}
