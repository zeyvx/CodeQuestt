"""Catalog seed data: 40 Robot Skins, 32 Achievements, Daily & Weekly Quests."""

ROBOT_SKINS = [
    # Common (8)
    ("neon-rookie", "Neon Rookie", "Базовый учебный корпус с бирюзовым визором.", "Starter training chassis with cyan visor.", "Boshlang'ich o'quv korpusi.", "common", 0, 1, "#2A3457", "#18203B", "#22D3EE", "bar", "standard", "Выдаётся при регистрации", 1),
    ("copper-byte", "Copper Byte", "Надёжная медная броня для первых алгоритмических трасс.", "Durable copper plating for early algorithm tracks.", "Dastlabki trassalar uchun mis zirh.", "common", 90, 2, "#B45309", "#451A03", "#FBBF24", "dual", "standard", "Покупка в магазине · Уровень 2", 0),
    ("forest-scout", "Forest Scout", "Лёгкий разведчик, адаптированный к узлам Logic Forest.", "Light scout chassis tuned for Logic Forest nodes.", "Logic Forest tugunlariga moslashgan razvedkachi.", "common", 120, 2, "#15803D", "#052E16", "#36D399", "visor", "agile", "Покупка в магазине · Уровень 2", 0),
    ("cloud-pixel", "Cloud Pixel", "Модульный белый корпус с небесной телеметрией.", "Modular cloud-white frame with sky telemetry.", "Modulli oq korpus.", "common", 150, 3, "#CBD5E1", "#334155", "#38BDF8", "grid", "box", "Покупка в магазине · Уровень 3", 0),
    ("arctic-shell", "Arctic Shell", "Крио-оболочка со сверхнизким тепловыделением.", "Cryo-insulated shell built for low-heat computing.", "Past haroratli kriyo qobiq.", "common", 180, 3, "#E2E8F0", "#1E293B", "#67E8F9", "bar", "standard", "Покупка в магазине · Уровень 3", 0),
    ("sunset-runner", "Sunset Runner", "Скоростной корпус с тёплым градиентом заката.", "High-cadence runner frame in warm dusk tones.", "Tezkor yuguruvchi korpusi.", "common", 210, 4, "#EA580C", "#431407", "#FDE047", "slit", "agile", "Покупка в магазине · Уровень 4", 0),
    ("mono-bot", "Mono Bot", "Минималистичный монохромный дрон для чистого кода.", "Minimalist monochrome drone for clean syntax.", "Minimalistik monoxrom dron.", "common", 240, 4, "#475569", "#0F172A", "#F4F6FF", "mono", "box", "Покупка в магазине · Уровень 4", 0),
    ("circuit-lime", "Circuit Lime", "Печатная плата с контрастными лаймовыми дорожками.", "Exposed PCB armor with high-contrast lime traces.", "Laym rangli sxema izlari.", "common", 270, 5, "#1E293B", "#0B1120", "#84CC16", "grid", "standard", "Покупка в магазине · Уровень 5", 0),

    # Rare (10)
    ("deep-ocean", "Deep Ocean", "Глубоководный корпус для архипелагов массивов.", "Abyssal frame engineered for Array Archipelago.", "Chuqur suv osti korpusi.", "rare", 320, 6, "#0369A1", "#082F49", "#22D3EE", "visor", "heavy", "Покупка в магазине · Уровень 6", 0),
    ("crimson-pulse", "Crimson Pulse", "Агрессивная боевая рама с алым реактором.", "Tactical crimson frame with high-output core.", "Qizil reaktorli jangovar korpus.", "rare", 350, 6, "#BE123C", "#4C0519", "#FB7185", "slit", "agile", "Покупка в магазине · Уровень 6", 0),
    ("solar-drift", "Solar Drift", "Солнечные панели питают продолжительные циклы repeat и during.", "Solar collectors sustain long repeat and during loop runs.", "Quyosh panelli korpus.", "rare", 380, 7, "#D97706", "#292524", "#FDE047", "dual", "aero", "Покупка в магазине · Уровень 7", 0),
    ("ghost-protocol", "Ghost Protocol", "Стелс-покрытие для скрытых тестовых сценариев.", "Stealth plating for covert test-case traversal.", "Yashirin rejim qoplamasi.", "rare", 410, 7, "#334155", "#090D16", "#94A3B8", "slit", "agile", "Покупка в магазине · Уровень 7", 0),
    ("digital-camo", "Digital Camo", "Пиксельный камуфляж полигона отладки.", "Digital pixel camouflage for debug sectors.", "Raqamli kamuflyaj korpusi.", "rare", 440, 8, "#3F6212", "#1A2E05", "#A3E635", "grid", "heavy", "Покупка в магазине · Уровень 8", 0),
    ("frost-circuit", "Frost Circuit", "Кристаллические шины данных ледяного кластера.", "Crystalline data buses from the frost cluster.", "Muz kristalli ma'lumot shinalari.", "rare", 460, 8, "#0EA5E9", "#0C4A6E", "#BAE6FD", "visor", "standard", "Покупка в магазине · Уровень 8", 0),
    ("amber-core", "Amber Core", "Янтарный стабилизатор для точных вычислений.", "Amber stabilizer core for precision arithmetic.", "Aniq hisoblashlar uchun qahrabo yadro.", "rare", 490, 9, "#B45309", "#1C1917", "#FBBF24", "mono", "heavy", "Покупка в магазине · Уровень 9", 0),
    ("synthwave", "Synthwave", "Ретро-футуризм неоновых магистралей Syntax City.", "Retro-futuristic frame from Syntax City highways.", "Syntax City neon magistral korpusi.", "rare", 520, 10, "#7E22CE", "#1E1B4B", "#F472B6", "bar", "aero", "Покупка в магазине · Уровень 10", 0),
    ("quantum-blue", "Quantum Blue", "Квантово-индиговый корпус с двойной оптикой.", "Quantum-indigo chassis with dual optical array.", "Kvant-indigo ikki optikali korpus.", "rare", 540, 11, "#4338CA", "#1E1B4B", "#22D3EE", "dual", "standard", "Покупка в магазине · Уровень 11", 0),
    ("void-walker", "Void Walker", "Лёгкий корпус странника глубинных узлов.", "Lightweight frame built for deep sector traversal.", "Chuqur sektorlar sayyohi.", "rare", 560, 12, "#1E1B4B", "#09090B", "#A855F7", "slit", "agile", "Покупка в магазине · Уровень 12", 0),

    # Epic (8)
    ("aurora-bot", "Aurora Bot", "Переливающийся корпус северного спектра данных.", "Shimmering chassis tuned to northern data spectra.", "Shimoliy nur spektridagi korpus.", "epic", 680, 13, "#0D9488", "#111827", "#5EEAD4", "visor", "aero", "Покупка в магазине · Уровень 13", 0),
    ("toxic-neon", "Toxic Neon", "Кислотно-зелёный контур высокой пропускной способности.", "High-throughput circuit in acid-emerald contrast.", "Yuqori o'tkazuvchanlikdagi yashil kontur.", "epic", 720, 14, "#16A34A", "#052E16", "#BEF264", "grid", "agile", "Покупка в магазине · Уровень 14", 0),
    ("plasma-knight", "Plasma Knight", "Тяжёлый рыцарский панцирь энергетических шлюзов.", "Heavy armored frame for energy gate gauntlets.", "Plazma ritsar zirhi.", "epic", 780, 15, "#4F46E5", "#1E1B4B", "#38BDF8", "visor", "heavy", "Покупка в магазине · Уровень 15", 0),
    ("cyber-samurai", "Cyber Samurai", "Точный самурайский силуэт с клинковым визором.", "Precision samurai silhouette with blade visor.", "Kiber-samuray silueti.", "epic", 840, 16, "#991B1B", "#18181B", "#F87171", "slit", "samurai", "Покупка в магазине · Уровень 16", 0),
    ("holo-phantom", "Holo Phantom", "Полупрозрачный голографический проектор трасс.", "Holographic trace projector with phase optics.", "Golografik iz proyektor korpusi.", "epic", 900, 17, "#6D28D9", "#0F172A", "#22D3EE", "dual", "aero", "Покупка в магазине · Уровень 17", 0),
    ("starforge", "Starforge", "Выкован в звёздной кузнице Function Forge.", "Tempered in the orbital reactors of Function Forge.", "Yulduz temirchixonasida toblangan.", "epic", 960, 18, "#C2410C", "#1E1B4B", "#FBBF24", "bar", "heavy", "Покупка в магазине · Уровень 18", 0),
    ("nebula-king", "Nebula King", "Коронованный корпус звёздной туманности.", "Crowned chassis infused with nebula luminescence.", "Tumanlik qiroli korpusi.", "epic", 1020, 20, "#7E22CE", "#170B2B", "#E879F9", "crown", "heavy", "Покупка в магазине · Уровень 20", 0),
    ("chrono-bot", "Chrono Bot", "Синхронизатор времени и рекурсивных вызовов.", "Temporal synchronizer for precision step timing.", "Vaqt va rekursiya sinxronizatori.", "epic", 1100, 22, "#0284C7", "#0F172A", "#FACC15", "mono", "aero", "Покупка в магазине · Уровень 22", 0),

    # Legendary (6)
    ("singularity", "Singularity", "Гравитационное ядро горизонта событий алгоритмов.", "Event-horizon core for elite algorithmic minds.", "Algoritmik singulyarlik yadrosi.", "legendary", 1300, 24, "#312E81", "#030712", "#A855F7", "mono", "singularity", "Покупка в магазине · Уровень 24", 0),
    ("solar-emperor", "Solar Emperor", "Имперская золотая броня высших циклов.", "Imperial gold-forged armor of master loops.", "Oltin imperator zirhi.", "legendary", 1450, 26, "#B45309", "#1C1917", "#FDE047", "crown", "heavy", "Покупка в магазине · Уровень 26", 0),
    ("dark-matter", "Dark Matter", "Сверхплотный тёмный корпус с фиолетовой короной.", "Ultra-dense dark frame with violet core discharge.", "Qorong'i materiya korpusi.", "legendary", 1600, 28, "#1E1B4B", "#020617", "#C084FC", "slit", "singularity", "Покупка в магазине · Уровень 28", 0),
    ("galaxy-guardian", "Galaxy Guardian", "Защитник цифровой вселенной CODEQUEST.", "Sentinel of the ten digital worlds of CODEQUEST.", "CODEQUEST koinot qo'riqchisi.", "legendary", 1750, 31, "#2563EB", "#090D1F", "#36D399", "visor", "samurai", "Покупка в магазине · Уровень 31", 0),
    ("titan-core", "Titan Core", "Монументальный титан ядра Nexus.", "Monumental titan frame engineered for Nexus Core.", "Nexus Core titan korpusi.", "legendary", 1950, 34, "#334155", "#090D16", "#22D3EE", "grid", "heavy", "Покупка в магазине · Уровень 34", 0),
    ("infinity-engine", "Infinity Engine", "Вершина инженерной мысли с бесконечным контуром.", "Apex chassis bearing the infinite loop seal.", "Cheksizlik dvigateli korpusi.", "legendary", 2200, 38, "#4F46E5", "#080B16", "#F472B6", "crown", "singularity", "Покупка в магазине · Уровень 38", 0),

    # Special (8)
    ("sakura-circuit", "Sakura Circuit", "Весенняя серия с лепестковыми теплоотводами.", "Seasonal chassis with cherry-blossom heat fins.", "Bahorgi sakura sxema seriyasi.", "special", 460, 5, "#BE185D", "#1F1226", "#F9A8D4", "visor", "aero", "Специальная коллекция", 0),
    ("desert-mirage", "Desert Mirage", "Песчаный дрон с бирюзовой оптикой оазиса.", "Sandstone chassis with oasis-cyan optics.", "Sahro sarobi droni.", "special", 500, 6, "#CA8A04", "#292014", "#22D3EE", "slit", "agile", "Специальная коллекция", 0),
    ("oceanic-explorer", "Oceanic Explorer", "Исследователь морских кабелей и узлов.", "Deep-sea cable surveyor with sonar visor.", "Okean tadqiqotchisi.", "special", 560, 7, "#0F766E", "#042F2E", "#38BDF8", "mono", "standard", "Специальная коллекция", 0),
    ("lunar-festival", "Lunar Festival", "Праздничная серия лунного узла.", "Ceremonial lunar relay chassis.", "Oy festivali seriyasi.", "special", 660, 10, "#DC2626", "#270A0A", "#FBBF24", "crown", "samurai", "Специальная коллекция", 0),
    ("pixel-retro", "Pixel Retro", "Дань эпохе 8-битных терминалов.", "Tribute to classic 8-bit programmable terminals.", "8-bit retro terminallar uslubi.", "special", 420, 4, "#6D28D9", "#1E1B4B", "#36D399", "grid", "box", "Специальная коллекция", 0),
    ("golden-syntax", "Golden Syntax", "Идеальная полировка для безошибочных решений.", "Mirror-gold finish for zero-error architects.", "Xatosiz kod uchun oltin sirt.", "special", 1150, 18, "#D97706", "#1F1607", "#FEF08A", "bar", "standard", "Специальная коллекция", 0),
    ("glitch-specter", "Glitch Specter", "Корпус, укротивший аномалии Debug Depths.", "Chassis forged from tamed Debug Depths anomalies.", "Debug Depths anomaliyalarini yenggan korpus.", "special", 1050, 16, "#0F172A", "#020617", "#F43F5E", "grid", "agile", "Специальная коллекция", 0),
    ("aurora-crown", "Aurora Crown", "Коронная серия мастеров всех 10 миров.", "Royal aurora edition for masters of all 10 worlds.", "Barcha 10 dunyo ustalari toji.", "special", 1600, 24, "#059669", "#06201B", "#A855F7", "crown", "samurai", "Специальная коллекция", 0),
]

ACHIEVEMENTS = [
    ("first-steps", "First Steps", "First Steps", "Birinchi qadamlar", "Пройдите свою самую первую миссию в CODEQUEST.", "footprints", "common", "missions_completed", 1, 10, 2),
    ("hello-world", "Hello World", "Hello World", "Salom Dunyo", "Завершите мир Boot Protocol.", "terminal", "common", "world_completed", 1, 50, 20),
    ("syntax-citizen", "Syntax Citizen", "Syntax Citizen", "Sintaksis fuqarosi", "Завершите мир Syntax City.", "code-2", "common", "world_completed", 2, 60, 25),
    ("logic-warden", "Logic Warden", "Logic Warden", "Mantiq qo'riqchisi", "Завершите мир Logic Forest.", "git-branch", "rare", "world_completed", 3, 75, 30),
    ("loop-master", "Loop Master", "Loop Master", "Tsikl ustasi", "Завершите мир Loop Station.", "repeat", "rare", "world_completed", 4, 90, 40),
    ("function-architect", "Function Architect", "Function Architect", "Funksiya me'mori", "Завершите мир Function Forge.", "box", "rare", "world_completed", 5, 110, 50),
    ("array-navigator", "Array Navigator", "Array Navigator", "Massiv navigatori", "Завершите мир Array Archipelago.", "layers", "epic", "world_completed", 6, 130, 60),
    ("data-keeper", "Data Keeper", "Data Keeper", "Ma'lumot saqlovchi", "Завершите мир Data Vault.", "database", "epic", "world_completed", 7, 150, 70),
    ("bug-hunter", "Bug Hunter", "Bug Hunter", "Xato ovchisi", "Завершите мир Debug Depths.", "bug", "epic", "world_completed", 8, 170, 80),
    ("peak-strategist", "Peak Strategist", "Peak Strategist", "Cho'qqi strategi", "Завершите мир Algorithm Peaks.", "mountain", "legendary", "world_completed", 9, 200, 100),
    ("galaxy-traveler", "Galaxy Traveler", "Galaxy Traveler", "Galaktika sayyohi", "Завершите все 10 миров CODEQUEST.", "sparkles", "legendary", "worlds_completed_count", 10, 400, 200),
    ("perfect-run", "Perfect Run", "Perfect Run", "Mukammal yurish", "Пройдите миссию на 3 звезды с первой попытки.", "star", "common", "perfect_runs", 1, 15, 3),
    ("precision-engineer", "Precision Engineer", "Precision Engineer", "Aniq muhandis", "Наберите 10 идеальных прохождений.", "crosshair", "rare", "perfect_runs", 10, 90, 40),
    ("speed-runner", "Speed Runner", "Speed Runner", "Tezkor dasturchi", "Пройдите 25 миссий без подсказок.", "zap", "epic", "no_hint_wins", 25, 120, 60),
    ("world-explorer", "World Explorer", "World Explorer", "Dunyo tadqiqotchisi", "Откройте 5 игровых миров.", "compass", "rare", "worlds_unlocked_count", 5, 80, 35),
    ("mission-10", "Deca Coder", "Deca Coder", "O'nta missiya", "Пройдите 10 миссий.", "check-circle-2", "common", "missions_completed", 10, 45, 18),
    ("mission-30", "Sector Specialist", "Sector Specialist", "Sektor mutaxassisi", "Пройдите 30 миссий.", "shield", "rare", "missions_completed", 30, 100, 45),
    ("mission-60", "Core Veteran", "Core Veteran", "Yadro faxriysi", "Пройдите 60 миссий.", "cpu", "epic", "missions_completed", 60, 180, 85),
    ("mission-110", "Absolute Completionist", "Absolute Completionist", "To'liq g'alaba", "Пройдите все 110 миссий.", "trophy", "legendary", "missions_completed", 110, 500, 300),
    ("star-30", "Star Seeker", "Star Seeker", "Yulduz izlovchi", "Соберите 30 звёзд за миссии.", "stars", "common", "total_stars", 30, 50, 20),
    ("star-150", "Constellation", "Constellation", "Yulduz turkumi", "Соберите 150 звёзд за миссии.", "sun", "epic", "total_stars", 150, 160, 75),
    ("collector-3", "Hangar Start", "Hangar Start", "Angar boshlanishi", "Соберите 3 скина роботов.", "bot", "common", "skins_owned", 3, 30, 12),
    ("collector-10", "Collector", "Collector", "Kolleksioner", "Соберите 10 скинов роботов.", "gem", "epic", "skins_owned", 10, 120, 55),
    ("collector-25", "Armory Baron", "Armory Baron", "Arsenal baroni", "Соберите 25 скинов роботов.", "crown", "legendary", "skins_owned", 25, 250, 140),
    ("shop-expert", "Shop Expert", "Shop Expert", "Do'kon bilimdoni", "Совершите 5 покупок в магазине.", "shopping-bag", "rare", "shop_purchases", 5, 65, 30),
    ("customizer", "Personal Touch", "Personal Touch", "Shaxsiy uslub", "Настройте свечение и аксессуар своего робота.", "sliders", "common", "customized_robot", 1, 25, 10),
    ("daily-explorer", "Daily Explorer", "Daily Explorer", "Kundalik kashfiyotchi", "Выполните 3 ежедневных задания.", "calendar-check", "rare", "quests_claimed", 3, 65, 30),
    ("quest-veteran", "Quest Veteran", "Quest Veteran", "Topshiriq faxriysi", "Выполните 10 заданий.", "flame", "epic", "quests_claimed", 10, 150, 75),
    ("streak-3", "Steady Pulse", "Steady Pulse", "Barqaror ritm", "Поддерживайте серию практики 3 дня.", "activity", "common", "streak_days", 3, 40, 18),
    ("level-10", "Rising Coder", "Rising Coder", "Yuksalayotgan koder", "Достигните 10 уровня игрока.", "trending-up", "rare", "player_level", 10, 75, 35),
    ("level-25", "Cyber Specialist", "Cyber Specialist", "Kiber mutaxassis", "Достигните 25 уровня игрока.", "award", "epic", "player_level", 25, 180, 90),
    ("master-coder", "Master Coder", "Master Coder", "Usta dasturchi", "Достигните 45 уровня игрока (ранг Master).", "medal", "legendary", "player_level", 45, 350, 180),
]

QUESTS = [
    ("daily-3-levels", "daily", "Три шага вперёд", "Three Steps Forward", "Oldinga uch qadam", "Пройдите 3 миссии в любом мире.", "levels_completed", 3, 25, 10),
    ("daily-no-hint", "daily", "Чистый разум", "Pure Logic", "Toza mantiq", "Пройдите 2 миссии без использования подсказок.", "no_hint_win", 2, 20, 8),
    ("daily-collect", "daily", "Сборщик кристаллов", "Crystal Harvester", "Kristall yig'uvchi", "Соберите 5 кристаллов в миссиях.", "items_collected", 5, 15, 6),
    ("daily-loops", "daily", "Сила циклов", "Loop Power", "Tsikl kuchi", "Пройдите миссию, используя цикл repeat(), each или during.", "loop_used", 1, 20, 8),
    ("weekly-10-levels", "weekly", "Недельный марафон", "Weekly Marathon", "Haftalik marafon", "Пройдите 10 миссий за эту неделю.", "levels_completed", 10, 90, 35),
    ("weekly-boss", "weekly", "Покоритель ядра", "Boss Challenger", "Boss mag'lubi", "Победите хотя бы одного босса мира.", "bosses_defeated", 1, 75, 30),
    ("weekly-perfect", "weekly", "Безупречный цикл", "Flawless Execution", "Benuxson ijro", "Получите 3 звезды в 5 миссиях.", "perfect_runs", 5, 80, 32),
]
