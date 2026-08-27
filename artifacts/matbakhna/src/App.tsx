import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CakeSlice,
  ChefHat,
  Clock3,
  Coffee,
  Flame,
  Heart,
  Home as HomeIcon,
  Salad,
  Search,
  Share2,
  Sparkles,
  Soup,
  Utensils,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import {
  Link,
  Route,
  Switch,
  useLocation,
  useParams,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();

type Recipe = {
  id: string;
  title: string;
  description: string;
  category: string;
  categoryLabel: string;
  time: string;
  servings: string;
  difficulty: string;
  image: string;
  tag?: string;
  ingredients: { name: string; amount: string }[];
  steps: string[];
};

type Category = { label: string; icon: LucideIcon };

const recipes: Recipe[] = [
  {
    id: 'shakshuka',
    title: 'شكشوكة الصباح',
    description: 'طماطم ناضجة وبيض، في طبق واحد يملأ البيت برائحة تحبها.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '25 دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    tag: 'اختيارنا اليوم',
    image: 'https://images.pexels.com/photos/566566/pexels-photo-566566.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'بيض كبير', amount: '٤ حبات' },
      { name: 'طماطم ناضجة', amount: '٤ حبات' },
      { name: 'فلفل رومي أخضر', amount: 'حبة واحدة' },
      { name: 'بصل أبيض صغير', amount: 'حبة واحدة' },
      { name: 'زيت زيتون', amount: 'ملعقتان كبيرتان' },
      { name: 'كمون وفلفل أسود', amount: 'حسب الرغبة' },
    ],
    steps: [
      'سخّني زيت الزيتون في مقلاة واسعة، ثم أضيفي البصل والفلفل وقلّبي حتى يطريا.',
      'أضيفي الطماطم المبشورة والكمون والملح، واتركي الصلصة على نار هادئة ١٠ دقائق حتى تتماسك.',
      'اصنعي أربع فجوات صغيرة في الصلصة، واكسري بيضة في كل فجوة.',
      'غطّي المقلاة واتركيها ٥–٧ دقائق. قدّميها دافئة مع خبز محمّص.',
    ],
  },
  {
    id: 'kabsa',
    title: 'كبسة الدجاج البيتية',
    description: 'نسخة مضبوطة من الطبق الذي يجمع العائلة حول السفرة.',
    category: 'غداء',
    categoryLabel: 'غداء',
    time: 'ساعة و١٠ دقائق',
    servings: '٤ أشخاص',
    difficulty: 'متوسط',
    tag: 'محبوب العائلة',
    image: 'https://images.pexels.com/photos/1117862/pexels-photo-1117862.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'دجاجة مقطعة', amount: '١.٢ كغ' },
      { name: 'أرز بسمتي', amount: 'كوبان' },
      { name: 'بصل مفروم', amount: 'حبتان' },
      { name: 'طماطم مفرومة', amount: 'حبتان' },
      { name: 'بهارات كبسة', amount: 'ملعقة كبيرة' },
      { name: 'مرق دجاج', amount: '٤ أكواب' },
    ],
    steps: [
      'حمّري قطع الدجاج في قدر واسع مع قليل من الزيت حتى تكتسب لوناً ذهبياً، ثم ارفعيها جانباً.',
      'في القدر نفسه، قلّبي البصل ثم أضيفي الطماطم والبهارات واتركيها حتى تذوب.',
      'أعيدي الدجاج وأضيفي المرق. غطّي القدر واتركيه ٣٠ دقيقة على نار هادئة.',
      'أضيفي الأرز المغسول، ثم اطهيه مغطى حتى يتشرّب المرق وينضج. اتركيه يرتاح ١٠ دقائق قبل التقديم.',
    ],
  },
  {
    id: 'pasta',
    title: 'مكرونة الطماطم المحمّصة',
    description: 'عشاء سريع بطعم عميق؛ سرّه في تحمير الطماطم قليلاً.',
    category: 'عشاء',
    categoryLabel: 'عشاء',
    time: '٣٠ دقيقة',
    servings: '٣ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1279330/pexels-photo-1279330.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'مكرونة بينّي', amount: '٣٠٠ غ' },
      { name: 'طماطم كرزية', amount: 'كوبان' },
      { name: 'ثوم مهروس', amount: '٣ فصوص' },
      { name: 'زيت زيتون', amount: '٣ ملاعق كبيرة' },
      { name: 'ريحان طازج', amount: 'حفنة صغيرة' },
      { name: 'جبن بارميزان', amount: 'للتقديم' },
    ],
    steps: [
      'اسلقي المكرونة في ماء مملح حتى تصبح متماسكة، واحتفظي بنصف كوب من ماء السلق.',
      'حمّري الطماطم والثوم في زيت الزيتون حتى تتشقق الطماطم وتفوح رائحتها.',
      'أضيفي المكرونة وماء السلق إلى المقلاة وحرّكي حتى تتغطى بالصلصة.',
      'أنهي الطبق بالريحان والبارميزان وقدّميه فوراً.',
    ],
  },
  {
    id: 'lentil-soup',
    title: 'شوربة العدس الذهبية',
    description: 'دفء ناعم في ملعقة؛ وصفة بسيطة لأيام الشتاء وكل الأيام.',
    category: 'شوربات',
    categoryLabel: 'شوربات',
    time: '٤٠ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'عدس أحمر مغسول', amount: 'كوب ونصف' },
      { name: 'جزر مقطع', amount: 'حبتان' },
      { name: 'بصل مفروم', amount: 'حبة' },
      { name: 'مرق خضار', amount: '٥ أكواب' },
      { name: 'كمون وكركم', amount: 'نصف ملعقة' },
      { name: 'عصير ليمون', amount: 'ملعقة كبيرة' },
    ],
    steps: [
      'شوّحي البصل والجزر في قليل من الزيت حتى يلين البصل.',
      'أضيفي العدس والمرق والبهارات، واتركي المزيج يغلي ثم خففي النار.',
      'اطهي الشوربة ٢٥ دقيقة حتى ينضج العدس، ثم اخلطيها حتى تصبح ناعمة.',
      'أضيفي الليمون وقدّميها مع رشة كمون وخبز دافئ.',
    ],
  },
  {
    id: 'maamoul',
    title: 'معمول التمر الهش',
    description: 'حبات صغيرة معطرة بالهيل، تنجح مع أول محاولة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٥٠ دقيقة',
    servings: '٢٠ حبة',
    difficulty: 'متوسط',
    image: 'https://images.pexels.com/photos/230325/pexels-photo-230325.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'سميد ناعم', amount: 'كوبان' },
      { name: 'زبدة مذابة', amount: '١٥٠ غ' },
      { name: 'معجون تمر', amount: '٣٠٠ غ' },
      { name: 'سكر ناعم', amount: 'ربع كوب' },
      { name: 'ماء زهر', amount: 'ملعقة صغيرة' },
      { name: 'هيل مطحون', amount: 'نصف ملعقة' },
    ],
    steps: [
      'اخلطي السميد مع الزبدة وافركيهما جيداً، ثم اتركي الخليط يرتاح ساعة.',
      'أضيفي السكر وماء الزهر والقليل من الماء حتى تتشكل عجينة لينة.',
      'شكّلي كرات من العجين واحشيها بمعجون التمر ثم أغلقيها وزيّنيها.',
      'اخبزيها على حرارة ١٨٠ درجة حتى تحمرّ الحواف، ثم اتركيها تبرد قبل التقديم.',
    ],
  },
  {
    id: 'salad',
    title: 'سلطة الحبوب والرمان',
    description: 'ألوان مقرمشة وصوص ليمون يوقظ كل لقمة.',
    category: 'صحي',
    categoryLabel: 'صحي',
    time: '٢٠ دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1059905/pexels-photo-1059905.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'برغل ناعم', amount: 'كوب' },
      { name: 'رمان حب', amount: 'نصف كوب' },
      { name: 'خيار وطماطم', amount: 'كوبان' },
      { name: 'بقدونس ونعناع', amount: 'حفنة' },
      { name: 'عصير ليمون', amount: '٣ ملاعق' },
      { name: 'زيت زيتون', amount: 'ملعقتان' },
    ],
    steps: [
      'انقعي البرغل في ماء دافئ ١٥ دقيقة، ثم صفيه واعصريه برفق.',
      'اخلطي الخضار والأعشاب والرمان في وعاء واسع.',
      'أضيفي البرغل واخلطي مكونات الصوص في كوب منفصل.',
      'اسكبي الصوص فوق السلطة وقدّميها مباشرة لتحافظ على قرمشتها.',
    ],
  },
  {
    id: 'crab-salad',
    title: 'سلطة الكابوريا الكريمية',
    description: 'سلطة باردة وخفيفة بخيوط الكابوريا والخيار والذرة، بلمسة ليمون منعشة.',
    category: 'صحي',
    categoryLabel: 'صحي',
    time: '٢٠ دقيقة',
    servings: '٣ أشخاص',
    difficulty: 'سهل',
    tag: 'وصفة جديدة',
    image: 'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'أصابع الكابوريا', amount: '٢٥٠ غ' },
      { name: 'خيار', amount: 'حبة واحدة' },
      { name: 'ذرة حلوة مصفاة', amount: 'نصف كوب' },
      { name: 'مايونيز', amount: '٣–٤ ملاعق كبيرة' },
      { name: 'صلصة الصويا', amount: 'نصف ملعقة صغيرة، اختياري' },
      { name: 'عصير ليمون', amount: 'ملعقة صغيرة' },
      { name: 'ملح وفلفل أسود', amount: 'رشة خفيفة' },
      { name: 'سمسم محمص أو رقائق شيبس حار', amount: 'للتزيين، اختياري' },
    ],
    steps: [
      'فتّتي أصابع الكابوريا بيدك إلى خيوط رفيعة، ثم قطّعي الخيار إلى شرائح طولية رقيقة.',
      'في طبق صغير، اخلطي المايونيز مع عصير الليمون وصلصة الصويا والملح والفلفل حتى يتجانس الصوص.',
      'ضعي الكابوريا والخيار والذرة في وعاء كبير، ثم أضيفي الصوص وقلّبي بلطف حتى تتغلف المكونات.',
      'برّدي السلطة في الثلاجة ١٥ دقيقة قبل التقديم، ثم زيّنيها بالسمسم المحمص أو رقائق الشيبس الحار.',
    ],
  },
];

const categories: Category[] = [
  { label: 'الكل', icon: Utensils },
  { label: 'فطور', icon: Coffee },
  { label: 'غداء', icon: Soup },
  { label: 'عشاء', icon: Flame },
  { label: 'شوربات', icon: Soup },
  { label: 'حلويات', icon: CakeSlice },
  { label: 'صحي', icon: Salad },
];

function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('matbakhna-favorites') || '[]') as string[];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem('matbakhna-favorites', JSON.stringify(favorites));
  }, [favorites]);
  const toggleFavorite = (id: string) => {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  return { favorites, toggleFavorite };
}

function Header({ onSearch, onFavorites }: { onSearch?: () => void; onFavorites?: () => void }) {
  const [location, setLocation] = useLocation();
  return (
    <header className="mk-header mk-shell">
      <Link href="/" className="mk-brand" data-testid="link-brand-home" aria-label="العودة إلى مطبخنا">
        <span className="mk-brand-mark"><ChefHat size={23} strokeWidth={2.2} /></span>
        <span className="mk-brand-copy">
          <span className="mk-brand-name">مطبخنا</span>
          <span className="mk-brand-caption">وصفات من القلب</span>
        </span>
      </Link>
      <nav className="mk-nav" aria-label="التنقل الرئيسي">
        <Link href="/" className={`mk-nav-link ${location === '/' ? 'active' : ''}`} data-testid="link-home">الرئيسية</Link>
        <button className="mk-nav-link" onClick={onFavorites} data-testid="button-header-favorites">وصفاتي المحفوظة</button>
      </nav>
      <div className="mk-header-actions">
        <button className="mk-icon-btn" onClick={onSearch} data-testid="button-header-search" aria-label="البحث عن وصفة" title="ابحثي عن وصفة">
          <Search size={18} />
        </button>
        <button className="mk-kitchen-link" onClick={() => setLocation('/')} data-testid="button-header-kitchen">
          <Bookmark size={16} />
          <span>دفتري</span>
        </button>
      </div>
    </header>
  );
}

function RecipeCard({ recipe, isFavorite, onFavorite, onOpen }: {
  recipe: Recipe; isFavorite: boolean; onFavorite: (id: string) => void; onOpen: (id: string) => void;
}) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(recipe.id); }
  };
  return (
    <article className="mk-card mk-animate" data-testid={`card-recipe-${recipe.id}`} onClick={() => onOpen(recipe.id)} onKeyDown={handleKeyDown} role="button" tabIndex={0}>
      <div className="mk-card-image-wrap">
        <img className="mk-card-image" src={recipe.image} alt={recipe.title} data-testid={`img-recipe-${recipe.id}`} />
        {recipe.tag && <span className="mk-card-tag" data-testid={`badge-recipe-${recipe.id}`}>{recipe.tag}</span>}
        <button
          className={`mk-favorite ${isFavorite ? 'is-favorite' : ''}`}
          onClick={(event) => { event.stopPropagation(); onFavorite(recipe.id); }}
          aria-label={isFavorite ? `إزالة ${recipe.title} من المحفوظات` : `حفظ ${recipe.title}`}
          data-testid={`button-favorite-${recipe.id}`}
        >
          <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="mk-card-body">
        <div className="mk-card-meta">
          <span className="mk-meta-item"><Clock3 size={14} /> {recipe.time}</span>
          <span className="mk-meta-item"><UsersRound size={14} /> {recipe.servings}</span>
        </div>
        <h3 data-testid={`text-recipe-title-${recipe.id}`}>{recipe.title}</h3>
        <p className="mk-card-description">{recipe.description}</p>
      </div>
    </article>
  );
}

function Home() {
  const [location, setLocation] = useLocation();
  const { favorites, toggleFavorite } = useFavorites();
  const [category, setCategory] = useState('الكل');
  const [searchTerm, setSearchTerm] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [toast, setToast] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 420);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    setShowFavorites(location.includes('favorites=1'));
  }, [location]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredRecipes = useMemo(() => {
    const query = submittedQuery.trim().toLowerCase();
    return recipes.filter((recipe) => {
      const matchesCategory = category === 'الكل' || recipe.category === category;
      const matchesQuery = !query || `${recipe.title} ${recipe.description} ${recipe.categoryLabel}`.toLowerCase().includes(query);
      const matchesFavorites = !showFavorites || favorites.includes(recipe.id);
      return matchesCategory && matchesQuery && matchesFavorites;
    });
  }, [category, favorites, showFavorites, submittedQuery]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedQuery(searchTerm);
    document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const favoriteRecipe = (id: string) => {
    const wasFavorite = favorites.includes(id);
    toggleFavorite(id);
    setToast(wasFavorite ? 'أُزيلت الوصفة من دفترك' : 'حُفظت الوصفة في دفترك');
  };
  const openRecipe = (id: string) => setLocation(`/recipe/${id}`);
  const focusSearch = () => document.getElementById('recipe-search')?.focus();

  return (
    <div className="mk-app">
      <Header onSearch={focusSearch} onFavorites={() => { setShowFavorites(true); setLocation('/?favorites=1'); }} />
      <main className="mk-shell">
        <section className="mk-hero">
          <div className="mk-animate">
            <div className="mk-kicker"><span className="mk-kicker-line" /> وصفات مجرّبة، بطابع بيتنا</div>
            <h1>طبخة اليوم؟<br /><em>خلّينا نطبخها</em> معاً.</h1>
            <p className="mk-hero-copy">وصفات واضحة ولذيذة، بمكونات تعرفينها وخطوات تمشي معك من أول تقطيع حتى آخر لقمة.</p>
            <form className="mk-search" onSubmit={submitSearch} role="search">
              <Search size={19} />
              <input id="recipe-search" type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="ابحثي عن وصفة، مكوّن، أو مزاج..." aria-label="ابحثي عن وصفة" data-testid="input-recipe-search" />
              <button type="submit" data-testid="button-submit-search">بحث</button>
            </form>
          </div>
          <div className="mk-hero-visual mk-animate mk-delay-2">
            <img className="mk-hero-photo" src="https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1200" alt="طبق منزلي شهي على سفرة دافئة" data-testid="img-hero-food" />
            <div className="mk-visual-note" data-testid="card-todays-pick">
              <small>اختيار اليوم</small>
              <strong>كبسة الدجاج البيتية</strong>
            </div>
            <Sparkles className="mk-visual-doodle" size={34} />
          </div>
        </section>

        <section className="mk-section" id="discover">
          <div className="mk-section-head">
            <div>
              <h2 className="mk-section-title">{showFavorites ? 'وصفاتك المحفوظة' : 'ماذا نشتهي اليوم؟'}</h2>
              <p className="mk-section-subtitle">{showFavorites ? 'كل ما أحببته، في مكان واحد.' : 'اختاري المود، والباقي علينا.'}</p>
            </div>
            <button className="mk-text-link" onClick={() => { setShowFavorites(false); setCategory('الكل'); setSubmittedQuery(''); setSearchTerm(''); setLocation('/'); }} data-testid="button-show-all-recipes">
              كل الوصفات <ArrowLeft size={15} />
            </button>
          </div>
          <div className="mk-categories" aria-label="تصنيف الوصفات">
            {categories.map(({ label, icon: Icon }) => (
              <button key={label} className={`mk-category ${category === label && !showFavorites ? 'selected' : ''}`} onClick={() => { setCategory(label); setShowFavorites(false); setLocation('/'); }} data-testid={`button-category-${label}`}>
                <Icon size={17} /> {label}
              </button>
            ))}
            <button className={`mk-category ${showFavorites ? 'selected' : ''}`} onClick={() => { setShowFavorites(true); setLocation('/?favorites=1'); }} data-testid="button-category-favorites">
              <Heart size={17} fill={showFavorites ? 'currentColor' : 'none'} /> المحفوظة
            </button>
          </div>
          {isLoading ? (
            <div className="mk-recipe-grid" aria-label="جار تحميل الوصفات" data-testid="status-loading-recipes">
              {[1, 2, 3].map((item) => <div key={item}><div className="mk-skeleton" style={{ aspectRatio: '1.28 / 1' }} /><div className="mk-skeleton" style={{ height: 17, width: '65%', marginTop: 15 }} /><div className="mk-skeleton" style={{ height: 12, width: '90%', marginTop: 9 }} /></div>)}
            </div>
          ) : filteredRecipes.length > 0 ? (
            <div className="mk-recipe-grid" data-testid="grid-recipes">
              {filteredRecipes.map((recipe, index) => <div key={recipe.id} className={`mk-delay-${Math.min(index + 1, 3)}`}><RecipeCard recipe={recipe} isFavorite={favorites.includes(recipe.id)} onFavorite={favoriteRecipe} onOpen={openRecipe} /></div>)}
            </div>
          ) : (
            <div className="mk-empty" data-testid="status-empty-recipes">
              <Search className="mk-empty-icon" size={30} />
              <h3>{showFavorites ? 'دفترك ما زال ينتظر أول وصفة' : 'لم نعثر على هذه الوصفة'}</h3>
              <p>{showFavorites ? 'اضغطي على القلب بجانب أي وصفة لتجديها هنا لاحقاً.' : 'جرّبي كلمة أخرى أو اختاري تصنيفاً مختلفاً.'}</p>
              <button className="mk-secondary-btn" onClick={() => { setSearchTerm(''); setSubmittedQuery(''); setCategory('الكل'); setShowFavorites(false); setLocation('/'); }} data-testid="button-reset-recipes">عرض كل الوصفات</button>
            </div>
          )}
        </section>

        <section className="mk-feature-band mk-animate mk-delay-2" aria-label="نصيحة مطبخ">
          <div>
            <h2>السرّ ليس في السرعة.</h2>
            <p>خذي وقتك في أول خمس دقائق، وستشكرك النكهة في آخر الطبق.</p>
          </div>
          <button className="mk-feature-action" onClick={() => { setCategory('عشاء'); setShowFavorites(false); setLocation('/'); document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' }); }} data-testid="button-discover-dinner">اكتشفي وصفات العشاء</button>
        </section>
        <footer className="mk-footer">
          <span>مطبخنا — وصفات تشبه البيت.</span>
          <span>نطبخها بحب، ونشاركها معك.</span>
        </footer>
      </main>
      {toast && <div className="mk-toast" role="status" data-testid="status-favorite-toast">{toast}</div>}
    </div>
  );
}

function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { favorites, toggleFavorite } = useFavorites();
  const [toast, setToast] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const recipe = recipes.find((item) => item.id === id);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 300);
    return () => window.clearTimeout(timer);
  }, [id]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  if (isLoading) {
    return <div className="mk-app"><Header onSearch={() => setLocation('/')} /><main className="mk-shell mk-detail"><div className="mk-skeleton" style={{ height: 20, width: 130, marginBottom: 30 }} /><div className="mk-detail-layout"><div className="mk-skeleton" style={{ aspectRatio: '.98 / 1' }} /><div><div className="mk-skeleton" style={{ height: 65, width: '80%', margin: '80px 0 18px' }} /><div className="mk-skeleton" style={{ height: 80, width: '100%' }} /></div></div></main></div>;
  }
  if (!recipe) return <NotFound />;
  const isFavorite = favorites.includes(recipe.id);
  const saveRecipe = () => {
    toggleFavorite(recipe.id);
    setToast(isFavorite ? 'أُزيلت الوصفة من دفترك' : 'حُفظت الوصفة في دفترك');
  };
  const shareRecipe = async () => {
    if (navigator.share) {
      await navigator.share({ title: recipe.title, text: recipe.description, url: window.location.href });
    } else {
      await navigator.clipboard?.writeText(window.location.href);
      setToast('نُسخ رابط الوصفة للمشاركة');
    }
  };
  return (
    <div className="mk-app">
      <Header onSearch={() => setLocation('/')} onFavorites={() => setLocation('/?favorites=1')} />
      <main className="mk-shell mk-detail">
        <Link href="/" className="mk-back" data-testid="link-back-home"><ArrowRight size={17} /> العودة إلى الوصفات</Link>
        <div className="mk-detail-layout">
          <div className="mk-animate">
            <img className="mk-detail-image" src={recipe.image} alt={recipe.title} data-testid={`img-detail-${recipe.id}`} />
          </div>
          <div className="mk-detail-info mk-animate mk-delay-1">
            <div className="mk-kicker"><span className="mk-kicker-line" /> {recipe.categoryLabel}</div>
            <h1 data-testid={`text-detail-title-${recipe.id}`}>{recipe.title}</h1>
            <p className="mk-detail-intro" data-testid="text-detail-description">{recipe.description}</p>
            <div className="mk-detail-actions">
              <button className="mk-primary-btn" onClick={saveRecipe} data-testid="button-detail-favorite">
                <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} /> {isFavorite ? 'محفوظة في دفتري' : 'احفظيها لوقت لاحق'}
              </button>
              <button className="mk-secondary-btn" onClick={shareRecipe} data-testid="button-share-recipe"><Share2 size={17} /> مشاركة</button>
            </div>
            <div className="mk-info-strip" data-testid="status-recipe-info">
              <div className="mk-info-item"><Clock3 size={19} /><span><small>الوقت</small><strong>{recipe.time}</strong></span></div>
              <div className="mk-info-item"><UsersRound size={19} /><span><small>يكفي</small><strong>{recipe.servings}</strong></span></div>
              <div className="mk-info-item"><ChefHat size={19} /><span><small>المستوى</small><strong>{recipe.difficulty}</strong></span></div>
            </div>
          </div>
        </div>
        <div className="mk-detail-layout" style={{ marginTop: 4 }}>
          <section className="mk-ingredients">
            <h2 className="mk-detail-section-title">المقادير</h2>
            <ul className="mk-ingredient-list" data-testid="list-ingredients">
              {recipe.ingredients.map((ingredient) => <li className="mk-ingredient" key={ingredient.name}><span>{ingredient.name}</span><span>{ingredient.amount}</span></li>)}
            </ul>
          </section>
          <section className="mk-steps">
            <h2 className="mk-detail-section-title">الطريقة</h2>
            <div data-testid="list-steps">
              {recipe.steps.map((step, index) => <div className="mk-step" key={step}><span className="mk-step-number">{index + 1}</span><p>{step}</p></div>)}
            </div>
          </section>
        </div>
        <div style={{ marginTop: 36 }}>
          <button className="mk-secondary-btn" onClick={() => setLocation('/')} data-testid="button-detail-home"><HomeIcon size={17} /> تصفّح وصفات أخرى</button>
        </div>
      </main>
      {toast && <div className="mk-toast" role="status" data-testid="status-detail-toast">{toast}</div>}
    </div>
  );
}

function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="mk-app">
      <Header onSearch={() => setLocation('/')} />
      <main className="mk-shell mk-empty" style={{ marginTop: 80, maxWidth: 600 }}>
        <ChefHat className="mk-empty-icon" size={38} />
        <h3>هذه الصفحة ليست على النار الآن</h3>
        <p>ربما تغيّر رابط الوصفة. لنعد إلى المطبخ ونختار شيئاً شهياً.</p>
        <button className="mk-primary-btn" onClick={() => setLocation('/')} data-testid="button-not-found-home">العودة إلى الرئيسية</button>
      </main>
    </div>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/recipe/:id" component={RecipeDetail} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
